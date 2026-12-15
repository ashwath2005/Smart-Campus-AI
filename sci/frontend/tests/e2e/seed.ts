import { test as seed, expect } from '@playwright/test';
import { ROLES } from './support/accounts';
import { apiAs, studentPasses, tokenFor, secondsLeft, OPEN_STATUSES, OUT_STATUSES } from './support/api';

/**
 * Brings the shared dev database to a known starting state before the suites run.
 * Uses only the app's own endpoints (no direct SQL, nothing deleted):
 *  - every role has a usable session,
 *  - the audit student is linked to the audit guardian,
 *  - the audit student has no open or "out" gate pass (one active pass is allowed per student).
 */
seed('sessions are valid for all 7 roles', async () => {
  for (const role of ROLES) {
    expect(secondsLeft(tokenFor(role)), `${role} token lifetime`).toBeGreaterThan(5 * 60);
    const api = await apiAs(role);
    const me = await api.get('auth/me');
    expect(me.status(), `${role} /auth/me`).toBe(200);
    expect((await me.json()).role ?? (await me.json()).user?.role).toBe(role);
    await api.dispose();
  }
});

seed('audit student is linked to the audit guardian', async () => {
  const guardian = await apiAs('guardian');
  const res = await guardian.get('guardian/ward-overview');
  expect(res.status(), 'guardian has a linked ward').toBe(200);
  await guardian.dispose();
});

seed('audit student has no active gate pass', async () => {
  const student = await apiAs('student');
  const security = await apiAs('security');

  for (const pass of await studentPasses(student)) {
    const status = (pass.status || '').toUpperCase();
    if (OPEN_STATUSES.includes(status)) {
      const res = await student.post(`gate-pass/${pass.id}/cancel`);
      expect(res.ok(), `cancel pass #${pass.id}`).toBeTruthy();
    } else if (OUT_STATUSES.includes(status)) {
      const res = await security.post('gate-pass/return', { data: { qr_token: pass.signedQrToken } });
      expect((await res.json()).valid, `return pass #${pass.id}`).toBe(true);
    }
  }

  const left = (await studentPasses(student)).filter((p) =>
    [...OPEN_STATUSES, ...OUT_STATUSES].includes((p.status || '').toUpperCase()),
  );
  expect(left, 'no active passes remain').toHaveLength(0);
  await student.dispose();
  await security.dispose();
});
