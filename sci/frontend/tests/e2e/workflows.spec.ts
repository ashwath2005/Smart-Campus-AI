import { test, expect, type APIRequestContext } from '@playwright/test';
import { STUDENT_NAME } from './support/accounts';
import { apiAs, studentPasses, type Pass } from './support/api';
import { pageAs, row, watchProblems, localDateTime, type Problem } from './support/ui';

/**
 * Suite A: cross-role workflows, driven through the real UI of each role and
 * verified against the backend after every hand-off. Nothing is mocked.
 */

async function passById(api: APIRequestContext, id: number): Promise<Pass> {
  const pass = (await studentPasses(api)).find((p) => p.id === id);
  if (!pass) throw new Error(`pass #${id} not visible to the student`);
  return pass;
}

test.describe.serial('A1 outpass chain: student → guardian → warden → security exit → security return → admin', () => {
  let studentApi: APIRequestContext;
  let passId = 0;
  let gateCode = '';
  const reason = `E2E outpass ${Date.now()}`;
  const problems: Problem[] = [];

  test.beforeAll(async () => {
    studentApi = await apiAs('student');
  });
  test.afterAll(async () => {
    await studentApi.dispose();
  });
  test.afterEach(() => {
    expect(problems, 'no console errors, failed requests or 5xx responses').toEqual([]);
  });

  test('student requests a 9-hour outpass and it waits for the guardian', async ({ browser }, testInfo) => {
    const { context, page } = await pageAs(browser, 'student', testInfo);
    problems.push(...watchProblems(page));
    await page.goto('/gate-pass');
    await page.getByRole('button', { name: 'Request Gate Pass' }).click();

    const dialog = page.getByRole('dialog');
    const leave = new Date(Date.now() + 60 * 60 * 1000);
    const back = new Date(leave.getTime() + 9 * 60 * 60 * 1000);
    await dialog.getByLabel('Destination').fill('Coimbatore Railway Station');
    await dialog.getByLabel('Reason').fill(reason);
    await dialog.getByLabel('Departure Time').fill(localDateTime(leave));
    await dialog.getByLabel('Expected Return').fill(localDateTime(back));
    await dialog.getByRole('button', { name: 'Submit Request' }).click();

    await expect(page.getByText('Gate pass request submitted!')).toBeVisible();
    await expect(row(page, reason)).toContainText('Awaiting Guardian');

    const created = (await studentPasses(studentApi)).find((p) => p.reason === reason);
    expect(created, 'pass stored in the database').toBeTruthy();
    passId = created!.id;
    expect(created!.status).toBe('PENDING_PARENT_OTP');
    await context.close();
  });

  test('guardian approves on the portal and the pass moves to the warden', async ({ browser }, testInfo) => {
    const { context, page } = await pageAs(browser, 'guardian', testInfo);
    problems.push(...watchProblems(page));
    await page.goto('/guardian-gate-pass');
    const r = row(page, `#${passId}`);
    await expect(r).toContainText('Awaiting Guardian');
    await r.getByRole('button', { name: 'Approve' }).click();
    await expect(row(page, `#${passId}`)).toContainText('Awaiting Warden');

    expect((await passById(studentApi, passId)).status).toBe('PENDING_WARDEN_APPROVAL');
    await context.close();
  });

  test('warden approves from the gate pass queue', async ({ browser }, testInfo) => {
    const { context, page } = await pageAs(browser, 'warden', testInfo);
    problems.push(...watchProblems(page));
    await page.goto('/warden/leaves');
    await expect(page.getByRole('tab', { name: 'Gate Passes' })).toHaveAttribute('aria-selected', 'true');
    const r = row(page, `#${passId}`);
    await expect(r).toContainText(STUDENT_NAME);
    await expect(r).toContainText('Consented');
    await r.getByRole('button', { name: 'Approve' }).click();
    await expect(row(page, `#${passId}`)).toHaveCount(0);

    expect((await passById(studentApi, passId)).status).toBe('APPROVED');
    await context.close();
  });

  test('student sees the approved pass with a QR code and a gate code', async ({ browser }, testInfo) => {
    const { context, page } = await pageAs(browser, 'student', testInfo);
    problems.push(...watchProblems(page));
    await page.goto('/gate-pass');
    await expect(page.getByText('Active Authorized Pass')).toBeVisible();
    await expect(page.getByText(`Pass #${passId}`)).toBeVisible();

    const qr = page.getByRole('img', { name: `Gate pass ${passId} QR code` });
    await expect(qr).toBeVisible();
    await expect.poll(() => qr.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

    const stored = await passById(studentApi, passId);
    gateCode = stored.gateCode!;
    expect(gateCode).toMatch(new RegExp(`^${passId}-[0-9A-F]{8}$`));
    await expect(page.getByText(gateCode)).toBeVisible();
    await context.close();
  });

  test('security denies a bare pass number, then records the exit with the gate code', async ({ browser }, testInfo) => {
    const { context, page } = await pageAs(browser, 'security', testInfo);
    problems.push(...watchProblems(page));
    await page.goto('/gate-security');
    const input = page.getByLabel('QR token or gate code');
    const status = page.getByRole('status').filter({ hasText: /ACCESS/ });

    await input.fill(String(passId));
    await page.getByRole('button', { name: 'Record Exit' }).click();
    await expect(status).toContainText('ACCESS DENIED');
    expect((await passById(studentApi, passId)).status).toBe('APPROVED');

    await input.fill(gateCode.toLowerCase());
    await page.getByRole('button', { name: 'Record Exit' }).click();
    await expect(status).toContainText('ACCESS GRANTED');
    await expect(page.getByText(/Students Currently Out/)).toBeVisible();
    await expect(page.getByRole('list', { name: 'Students currently out' }).getByRole('listitem').filter({ hasText: `#${passId}` })).toContainText(STUDENT_NAME);

    expect((await passById(studentApi, passId)).status).toBe('OUT');
    await context.close();
  });

  test('security records the return with the signed QR token', async ({ browser }, testInfo) => {
    // While the student is out, cancelling must not take them off overdue tracking.
    expect((await studentApi.post(`gate-pass/${passId}/cancel`)).ok()).toBeFalsy();
    expect((await passById(studentApi, passId)).status).toBe('OUT');

    const { context, page } = await pageAs(browser, 'security', testInfo);
    problems.push(...watchProblems(page));
    await page.goto('/gate-security');
    await page.getByRole('tab', { name: 'Return Scan' }).click();
    const signed = (await passById(studentApi, passId)).signedQrToken!;
    await page.getByLabel('QR token or gate code').fill(signed);
    await page.getByRole('button', { name: 'Record Return' }).click();
    await expect(page.getByRole('status').filter({ hasText: /ACCESS/ })).toContainText('ACCESS GRANTED');

    expect((await passById(studentApi, passId)).status).toBe('RETURNED');
    await context.close();
  });

  test('admin oversight lists the pass as returned', async ({ browser }, testInfo) => {
    const { context, page } = await pageAs(browser, 'admin', testInfo);
    problems.push(...watchProblems(page));
    await page.goto('/gate-pass-admin');
    await expect(row(page, `#${passId}`)).toContainText('Returned');
    await context.close();
  });
});

test.describe.serial('A2 attendance sync: faculty marks → student record', () => {
  test('faculty flips the audit student for today and the student sees the new status', async ({ browser }, testInfo) => {
    const { context, page } = await pageAs(browser, 'faculty', testInfo);
    const problems = watchProblems(page);
    const prefilled = page.waitForResponse((r) => r.url().includes('/attendance/class-status'));
    await page.goto('/faculty/attendance');

    const subject = page.getByLabel('Subject');
    await expect(subject).toBeEnabled();
    await expect.poll(() => subject.inputValue()).not.toBe('');
    const subjectName = await subject.inputValue();
    const date = await page.getByLabel('Date').inputValue();

    const cell = page.getByLabel(`Attendance for ${STUDENT_NAME}`).filter({ visible: true });
    await expect(cell).toBeVisible();
    // Wait for the pre-fill from what is already recorded, then flip it.
    await prefilled;
    const next = (await cell.inputValue()) === 'absent' ? 'present' : 'absent';
    await cell.selectOption(next);
    await page.getByRole('button', { name: 'Save Attendance' }).click();
    await expect(page.getByText(/Attendance saved for \d+ student/)).toBeVisible();
    expect(problems).toEqual([]);
    await context.close();

    const student = await apiAs('student');
    const history = await (await student.get('attendance/history')).json();
    const record = history.find((h: { subject: string; date: string }) => h.subject === subjectName && h.date.startsWith(date));
    expect(record, `attendance record for ${subjectName} on ${date}`).toBeTruthy();
    expect(record.status).toBe(next);
    await student.dispose();

    const s = await pageAs(browser, 'student', testInfo);
    await s.page.goto('/attendance');
    await expect(s.page.getByText(subjectName).first()).toBeVisible();
    await s.context.close();
  });
});

test.describe.serial('A3 internal marks sync: faculty enters marks → student sees them', () => {
  test('faculty saves CAT 1 marks and the student marks API returns them', async ({ browser }, testInfo) => {
    const { context, page } = await pageAs(browser, 'faculty', testInfo);
    const problems = watchProblems(page);
    await page.goto('/faculty/marks');

    const subject = page.getByLabel('Subject');
    await expect.poll(() => subject.inputValue()).not.toBe('');
    const subjectName = await subject.inputValue();
    await page.getByLabel('Assessment').selectOption({ label: 'CAT 1' });

    const input = page.getByLabel(`Marks for ${STUDENT_NAME}`).filter({ visible: true });
    await expect(input).toBeVisible();
    await input.fill('999');
    await expect(page.getByText(/1 out of range/)).toBeVisible();
    await page.getByRole('button', { name: 'Save Marks' }).click();
    await expect(page.getByText(/Marks must be between 0 and \d+/)).toBeVisible();

    const score = String(30 + (Date.now() % 20));
    await input.fill(score);
    await page.getByRole('button', { name: 'Save Marks' }).click();
    await expect(row(page, STUDENT_NAME).getByText('Saved', { exact: true }).first()).toBeVisible();
    expect(problems).toEqual([]);
    await context.close();

    const student = await apiAs('student');
    const body = JSON.stringify(await (await student.get('students/internal-marks')).json());
    expect(body).toContain(subjectName);
    expect(body).toContain(score);
    await student.dispose();
  });
});

test.describe('A4 fee clearance', () => {
  test.skip(true, 'Not implemented: the backend has no fee, dues or clearance module (no routes, models or UI).');
  test('accounts clears dues and the student can download a no-dues certificate', async () => {});
});
