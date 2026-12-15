import { test, expect } from '@playwright/test';
import { STUDENT_NAME } from './support/accounts';
import { apiAs } from './support/api';
import { pageAs } from './support/ui';

/**
 * Cases the shared database cannot be put into safely (a failed request, an overdue ward, a real
 * password change) are produced by altering single responses. Everything else is the real app.
 */

test('attendance cannot be saved until the recorded marks have loaded', async ({ browser }, testInfo) => {
  const { context, page } = await pageAs(browser, 'faculty', testInfo);
  await page.route('**/attendance/class-status**', (route) => route.fulfill({ status: 503, json: { detail: 'down' } }));
  await page.goto('/faculty/attendance');
  const save = page.getByRole('button', { name: 'Save Attendance' });

  await expect(page.getByText('Could not load the attendance already saved for this class')).toBeVisible();
  await expect(save).toBeDisabled();

  await page.unroute('**/attendance/class-status**');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByLabel(`Attendance for ${STUDENT_NAME}`).filter({ visible: true })).toBeVisible();
  await expect(save).toBeEnabled();
  await context.close();
});

test('guardian sees an overdue ward as outside campus', async ({ browser }, testInfo) => {
  const { context, page } = await pageAs(browser, 'guardian', testInfo);
  await page.route('**/guardian/ward-overview', async (route) => {
    const body = await (await route.fetch()).json();
    body.safety = { ...body.safety, status: 'OVERDUE', active_pass: { expected_return_time: '2026-12-15T18:00:00' } };
    await route.fulfill({ json: body });
  });
  await page.goto('/guardian-gate-pass');
  await expect(page.getByText(/is currently outside campus · overdue, was due back/)).toBeVisible();
  await context.close();
});

test('change password: a wrong current password is refused, a success signs the user out', async ({ browser }, testInfo) => {
  const { context, page } = await pageAs(browser, 'student', testInfo);
  await page.goto('/change-password');
  await page.getByLabel('Current Password').fill('not-the-password');
  await page.getByLabel('New Password', { exact: true }).fill('a-new-pass-123');
  await page.getByLabel('Confirm New Password').fill('a-new-pass-123');
  await page.getByRole('button', { name: 'Update Password' }).click();
  await expect(page.getByText('Current password is incorrect')).toBeVisible();
  await expect(page).toHaveURL(/change-password/);

  await page.route('**/auth/change-password', (route) => route.fulfill({ json: { message: 'ok' } }));
  // Keep the shared test session alive on the server.
  await page.route('**/auth/logout', (route) => route.fulfill({ json: { message: 'ok' } }));
  await page.getByRole('button', { name: 'Update Password' }).click();
  await expect(page).toHaveURL(/login/);
  await context.close();
});

test('gate and warden lists are filtered on the server', async () => {
  const security = await apiAs('security');
  const res = await security.get('gate-pass/all-passes?status=OUT&status=OVERDUE');
  expect(res.status()).toBe(200);
  for (const pass of await res.json()) expect(['OUT', 'OVERDUE']).toContain(pass.status);
  expect((await security.get('gate-pass/all-passes?status=RETURNED')).status()).toBe(422);
  await security.dispose();
});
