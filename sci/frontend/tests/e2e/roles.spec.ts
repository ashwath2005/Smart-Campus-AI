import { test, expect } from '@playwright/test';
import { ROLES, HOME, authFile, type Role } from './support/accounts';
import { watchProblems, localDateTime, settled } from './support/ui';

/**
 * Suite B: per-role specs. Every role lands on its home page, its navigation shows exactly the
 * destinations it should, and every destination renders without crashes, failed requests or
 * server errors. Role-specific checks follow; modules that do not exist yet are skipped with a reason.
 */

/** Navigation contract per role (src/constants/navigation.js). */
const NAV: Record<Role, string[]> = {
  student: [
    '/dashboard', '/attendance', '/timetable', '/assignments', '/internal-marks', '/gate-pass', '/ai-assistant',
    '/study-materials', '/academic-predictor', '/placements', '/campus-pulse', '/student/workflows', '/calendar', '/events',
  ],
  faculty: [
    '/faculty', '/faculty/attendance', '/timetable', '/assignments', '/leave-approvals', '/faculty/marks', '/ai-assistant',
    '/study-materials', '/campus-pulse', '/faculty-locator', '/events', '/forum',
  ],
  hod: [
    '/hod', '/admin/timetable-generator', '/faculty-locator', '/admin/core-hub', '/gate-pass-admin', '/leave-approvals',
    '/ai-assistant', '/campus-pulse', '/placements',
  ],
  admin: [
    '/admin', '/admin/core-hub', '/admin/timetable-generator', '/gate-pass-admin', '/leave-approvals', '/campus-pulse',
    '/ai-assistant', '/admin/data-import', '/placements', '/faculty-locator', '/events',
  ],
  warden: ['/warden/dashboard', '/warden/leaves', '/announcements', '/ai-assistant'],
  security: ['/gate-security', '/announcements'],
  guardian: ['/guardian-gate-pass', '/calendar'],
};

for (const role of ROLES) {
  test.describe(`B ${role}`, () => {
    test.use({ storageState: authFile(role) });

    test(`${role} lands on ${HOME[role]}`, async ({ page }) => {
      const problems = watchProblems(page);
      await page.goto('/');
      await expect(page).toHaveURL(new RegExp(`${HOME[role]}$`));
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await settled(page);
      expect(problems).toEqual([]);
    });

    test(`${role} navigation lists exactly its destinations`, async ({ page, isMobile }) => {
      await page.goto(HOME[role]);
      if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
      const nav = page.getByRole('navigation', { name: 'Primary Navigation' });
      await expect(nav).toBeVisible();
      // Secondary destinations sit in a collapsible group; open it so every link is rendered.
      const more = nav.locator('button[aria-expanded="false"]');
      if (await more.count()) await more.first().click();
      const hrefs = await nav.getByRole('link').evaluateAll((links) =>
        links.map((a) => new URL((a as HTMLAnchorElement).href).pathname),
      );
      expect([...new Set(hrefs)].sort()).toEqual([...NAV[role]].sort());
    });

    test(`${role} can reach Sign out from the sidebar`, async ({ page, isMobile }) => {
      await page.goto(HOME[role]);
      if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
      // trial: checks nothing covers the button, without ending the shared session.
      await page.locator('.shell-sidebar').getByRole('button', { name: 'Sign out' }).click({ trial: true });
    });

    for (const path of NAV[role]) {
      test(`${role} ${path} renders without errors`, async ({ page }) => {
        const problems = watchProblems(page);
        await page.goto(path);
        await expect(page, 'not redirected away').toHaveURL(new RegExp(`${path.replace(/\//g, '\\/')}$`));
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await settled(page);
        await expect(page.getByText('Unable to load data')).toHaveCount(0);
        await expect(page.getByText(/Something went wrong/i)).toHaveCount(0);
        expect(problems).toEqual([]);
      });
    }
  });
}

test.describe('B student specifics', () => {
  test.use({ storageState: authFile('student') });

  test('gate pass form rejects a return time before departure', async ({ page }) => {
    await page.goto('/gate-pass');
    await page.getByRole('button', { name: 'Request Gate Pass' }).click();
    const dialog = page.getByRole('dialog');
    const leave = new Date(Date.now() + 5 * 60 * 60 * 1000);
    await dialog.getByLabel('Destination').fill('Town');
    await dialog.getByLabel('Reason').fill('E2E validation check');
    await dialog.getByLabel('Departure Time').fill(localDateTime(leave));
    await dialog.getByLabel('Expected Return').fill(localDateTime(new Date(leave.getTime() - 60 * 60 * 1000)));
    const sent = page.waitForRequest((r) => r.url().includes('/gate-pass/request'), { timeout: 2_000 }).catch(() => null);
    await dialog.getByRole('button', { name: 'Submit Request' }).click();
    await expect(page.getByText('Expected return must be after departure time')).toBeVisible();
    expect(await sent, 'no request reaches the server').toBeNull();
  });

  test('gate pass form requires a destination', async ({ page }) => {
    await page.goto('/gate-pass');
    await page.getByRole('button', { name: 'Request Gate Pass' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Submit Request' }).click();
    await expect(page.getByText('Please enter a destination')).toBeVisible();
  });

  test.skip('grievance submission and tracking', () => {
    // Not implemented: no grievance/complaint module exists in the backend or UI.
  });
});

test.describe('B security specifics', () => {
  test.use({ storageState: authFile('security') });

  test('a forged gate code is denied', async ({ page }) => {
    await page.goto('/gate-security');
    await page.getByLabel('QR token or gate code').fill('1-DEADBEEF');
    await page.getByRole('button', { name: 'Record Exit' }).click();
    await expect(page.getByRole('status').filter({ hasText: /ACCESS/ })).toContainText('ACCESS DENIED');
  });

  test.skip('visitor log entry and checkout', () => {
    // Not implemented: no visitor management module exists.
  });
});

test.describe('B guardian specifics', () => {
  test.use({ storageState: authFile('guardian') });

  test('ward overview shows attendance and campus presence', async ({ page }) => {
    await page.goto('/guardian-gate-pass');
    await expect(page.getByText('Ward Attendance')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ward Gate Pass Requests' })).toBeVisible();
  });

  test.skip('guardian switches between multiple wards', () => {
    // Not implemented: a guardian is linked to a single student (students.guardian_id).
  });
});

test.describe('B warden specifics', () => {
  test.use({ storageState: authFile('warden') });

  test('leave requests tab filters by status', async ({ page }) => {
    await page.goto('/warden/leaves');
    await page.getByRole('tab', { name: 'Leave Requests' }).click();
    for (const name of ['All', 'Pending', 'Approved', 'Rejected']) {
      await page.getByRole('tab', { name, exact: true }).click();
      await expect(page.getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true');
    }
  });

  test.skip('hostel room allocation and mess management', () => {
    // Not implemented: no hostel room or mess models, routes or pages.
  });
});

test.describe('B admin specifics', () => {
  test.use({ storageState: authFile('admin') });

  test('data import accepts only Excel files and offers the template', async ({ page }) => {
    await page.goto('/admin/data-import');
    await expect(page.getByRole('button', { name: /template/i })).toBeVisible();
    await expect(page.locator('input[type="file"]')).toHaveAttribute('accept', /\.xlsx/);
  });

  test.skip('suspend and reactivate a user account', () => {
    // Not implemented: users have no suspended/active flag and no admin endpoint to toggle one.
  });
});
