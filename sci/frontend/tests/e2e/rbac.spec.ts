import { test, expect, type APIRequestContext } from '@playwright/test';
import { ROLES, HOME, authFile, type Role } from './support/accounts';
import { apiAs, studentPasses, type Pass } from './support/api';

/**
 * Suite C: 7×7 role-based access matrix plus IDOR checks.
 * C1 drives the real router: each role tries every other role's home page.
 * C2 calls the real API with each role's token (and anonymously) against one endpoint per role domain.
 * C3 tries privilege escalation and cross-user access on write paths.
 */

test.describe('C1 UI route guard matrix (7×7)', () => {
  for (const viewer of ROLES) {
    test.describe(`as ${viewer}`, () => {
      test.use({ storageState: authFile(viewer) });
      for (const target of ROLES) {
        const expected = viewer === target ? HOME[target] : HOME[viewer];
        test(`${viewer} → ${HOME[target]} ends on ${expected}`, async ({ page }) => {
          await page.goto(HOME[target]);
          await expect(page).toHaveURL(new RegExp(`${expected}$`));
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        });
      }
    });
  }

  test.describe('anonymous', () => {
    for (const target of ROLES) {
      test(`anonymous → ${HOME[target]} goes to /login`, async ({ page }) => {
        await page.goto(HOME[target]);
        await expect(page).toHaveURL(/\/login$/);
      });
    }
  });
});

/** One endpoint per role domain, with the roles that are meant to reach it. */
const DOMAIN_ENDPOINTS: { owner: Role; path: string; allowed: Role[] }[] = [
  { owner: 'student', path: 'placements/my-applications', allowed: ['student'] },
  { owner: 'faculty', path: 'faculty-locator/my-status', allowed: ['faculty'] },
  { owner: 'hod', path: 'admin/action-required', allowed: ['hod', 'admin'] },
  { owner: 'admin', path: 'admin/analytics', allowed: ['admin'] },
  { owner: 'warden', path: 'warden/stats', allowed: ['warden', 'admin'] },
  { owner: 'security', path: 'security/incidents', allowed: ['security', 'hod', 'admin'] },
  { owner: 'guardian', path: 'guardian/ward-overview', allowed: ['guardian', 'admin'] },
];

/** Sensitive reads outside the per-role domains. */
const SENSITIVE_READS: { path: string; allowed: Role[] }[] = [
  { path: 'gate-pass/audit-logs', allowed: ['admin'] },
  { path: 'admin/students', allowed: ['hod', 'admin'] },
  { path: 'admin/audit-logs', allowed: ['admin'] },
  { path: 'attendance/students', allowed: ['faculty', 'hod', 'admin'] },
  { path: `attendance/class-status?subject=Data%20Structures&date=${new Date().toISOString().slice(0, 10)}`, allowed: ['faculty', 'hod', 'admin'] },
  { path: 'core-hub/students', allowed: ['hod', 'admin'] },
];

test.describe('C2 API access matrix', () => {
  const clients = {} as Record<Role | 'anon', APIRequestContext>;
  test.beforeAll(async () => {
    for (const r of [...ROLES, 'anon'] as const) clients[r] = await apiAs(r);
  });
  test.afterAll(async () => {
    for (const c of Object.values(clients)) await c.dispose();
  });

  for (const { owner, path, allowed } of [...DOMAIN_ENDPOINTS, ...SENSITIVE_READS.map((s) => ({ owner: undefined, ...s }))]) {
    test(`GET /${path.split('?')[0]}${owner ? ` (${owner} domain)` : ''}`, async () => {
      // 401 = no session, 403 = role refused; any other status means the role got through
      // the guard (e.g. admin gets 404 on ward-overview because it has no linked ward).
      const verdict = (code: number) => (code === 401 ? 'unauthenticated' : code === 403 ? 'denied' : 'allowed');
      const actual: Record<string, string> = {};
      const expected: Record<string, string> = {};
      for (const r of [...ROLES, 'anon'] as const) {
        const res = await clients[r].get(path);
        expect(res.status(), `${r} GET /${path} must not error`).toBeLessThan(500);
        actual[r] = verdict(res.status());
        expected[r] = r === 'anon' ? 'unauthenticated' : allowed.includes(r) ? 'allowed' : 'denied';
      }
      expect(actual).toEqual(expected);
    });
  }
});

test.describe.serial('C3 escalation and IDOR', () => {
  let student: APIRequestContext;
  let admin: APIRequestContext;
  let ownClosed: Pass | undefined;
  let otherPassId: number | undefined;

  test.beforeAll(async () => {
    student = await apiAs('student');
    admin = await apiAs('admin');
    ownClosed = (await studentPasses(student)).find((p) => p.status === 'RETURNED');
    const me = await (await student.get('auth/me')).json();
    const myId = me.id ?? me.user?.id;
    const all = await (await admin.get('gate-pass/all-passes')).json();
    const other = (Array.isArray(all) ? all : all.passes ?? []).find(
      (p: { student_id?: number; student?: { id?: number } }) => (p.student_id ?? p.student?.id) !== myId,
    );
    otherPassId = other?.id;
  });
  test.afterAll(async () => {
    await student.dispose();
    await admin.dispose();
  });

  const statusOf = async (id: number) => (await admin.get('gate-pass/all-passes').then((r) => r.json())).find((p: Pass) => p.id === id)?.status;

  // Gate scans are for security and admin only.
  for (const role of ['student', 'faculty', 'hod', 'guardian', 'warden'] as const) {
    test(`${role} cannot record a gate exit or return`, async () => {
      test.skip(!ownClosed, 'needs a returned pass from suite A');
      const api = await apiAs(role);
      for (const path of ['gate-pass/exit', 'gate-pass/return']) {
        const res = await api.post(path, { data: { qr_token: ownClosed!.signedQrToken } });
        expect(res.status(), `${role} POST /${path}`).toBe(403);
      }
      await api.dispose();
    });
  }

  // Warden decisions are for warden, hod and admin only.
  for (const role of ['student', 'faculty', 'guardian', 'security'] as const) {
    test(`${role} cannot take the warden decision`, async () => {
      const api = await apiAs(role);
      const res = await api.post('gate-pass/warden-action', { data: { pass_id: ownClosed?.id ?? 1, action: 'approve' } });
      expect(res.status()).toBe(403);
      await api.dispose();
    });
  }

  test('student cannot write attendance, marks or import students', async () => {
    const today = new Date().toISOString().slice(0, 10);
    expect((await student.post('attendance/mark-bulk', { data: { subject: 'X', date: today, records: [] } })).status()).toBe(403);
    expect((await student.post('internal-marks/batch-save', {
      data: { subject_name: 'X', exam_type: 'cat1', semester: 1, max_marks: 50, entries: [] },
    })).status()).toBe(403);
    expect((await student.post('admin/students/import', { data: { filename: 'x.xlsx', students: [] } })).status()).toBe(403);
  });

  test('security and guardian cannot read a student pass QR (owner/admin only)', async () => {
    test.skip(!ownClosed, 'needs a pass from suite A');
    for (const role of ['security', 'guardian', 'warden'] as const) {
      const api = await apiAs(role);
      expect((await api.get(`gate-pass/${ownClosed!.id}/qr`)).status(), role).toBe(404);
      await api.dispose();
    }
    const own = await student.get(`gate-pass/${ownClosed!.id}/qr`);
    expect(own.status()).toBe(200);
    expect(own.headers()['content-type']).toBe('image/png');
  });

  test("student cannot read or cancel another student's pass", async () => {
    test.skip(!otherPassId, 'no pass belonging to another student in the database');
    const before = await statusOf(otherPassId!);
    expect((await student.get(`gate-pass/${otherPassId}/qr`)).status()).toBe(404);
    expect((await student.post(`gate-pass/${otherPassId}/cancel`)).ok()).toBeFalsy();
    expect(await statusOf(otherPassId!)).toBe(before);
  });

  test("guardian cannot decide a pass of a student who is not their ward", async () => {
    test.skip(!otherPassId, 'no pass belonging to another student in the database');
    const guardian = await apiAs('guardian');
    const before = await statusOf(otherPassId!);
    for (const decision of ['approve', 'reject']) {
      expect((await guardian.post(`guardian/gate-passes/${otherPassId}/${decision}`, { data: {} })).status()).toBe(403);
    }
    expect(await statusOf(otherPassId!)).toBe(before);
    await guardian.dispose();
  });

  test('guardian cannot reopen a pass that is already closed', async () => {
    test.skip(!ownClosed, 'needs a returned pass from suite A');
    const guardian = await apiAs('guardian');
    for (const decision of ['approve', 'reject']) {
      const res = await guardian.post(`guardian/gate-passes/${ownClosed!.id}/${decision}`, { data: {} });
      expect(res.status(), `${decision} on a RETURNED pass`).toBe(409);
    }
    expect(await statusOf(ownClosed!.id)).toBe('RETURNED');
    await guardian.dispose();
  });

  test('student cannot read another student risk profile', async () => {
    expect((await student.get('academic-risk/student/15')).status()).toBe(403);
  });
});
