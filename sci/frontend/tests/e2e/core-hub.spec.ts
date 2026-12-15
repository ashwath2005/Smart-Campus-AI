import { test, expect, type Page } from '@playwright/test';
import { apiAs } from './support/api';
import { pageAs, row } from './support/ui';

/** Adds and removes real records through the page. Names are unique and everything is removed again. */
const ID = Date.now().toString(36).toUpperCase().slice(-6);
const DEPT = { name: `E2E Department ${ID}`, code: `D${ID}` };
const RECORDS = {
  departments: DEPT.name,
  subjects: `E2E Subject ${ID}`,
  sections: `S${ID}`,
  classrooms: `R${ID}`,
};

test.afterAll(async () => {
  const api = await apiAs('admin');
  for (const tab of ['sections', 'subjects', 'classrooms', 'departments'] as const) {
    const rows = await (await api.get(`admin/${tab}`)).json();
    for (const r of rows) {
      if ((r.name ?? r.section_name ?? r.room_number) === RECORDS[tab]) await api.delete(`admin/${tab}/${r.id}`);
    }
  }
});

async function add(page: Page, tab: string, one: string, fields: Record<string, string>, pick: Record<string, string> = {}) {
  await page.getByRole('tab', { name: tab }).click();
  await page.getByRole('button', { name: `Add ${one}` }).click();
  const dialog = page.getByRole('dialog');
  for (const [label, value] of Object.entries(fields)) await dialog.getByLabel(label, { exact: true }).fill(value);
  for (const [label, option] of Object.entries(pick)) await dialog.getByLabel(label, { exact: true }).selectOption({ label: option });
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
}

async function find(page: Page, text: string) {
  // The list is paged and has no search, so walk to the page holding the record.
  await expect(page.locator('.ui-table--desktop tbody tr').first()).toBeVisible();
  const next = page.getByRole('button', { name: 'Next' });
  while (!(await row(page, text).isVisible()) && (await next.isVisible()) && (await next.isEnabled())) await next.click();
  await expect(row(page, text)).toBeVisible();
  return row(page, text);
}

async function remove(page: Page, tab: string, text: string) {
  await page.getByRole('tab', { name: tab }).click();
  await (await find(page, text)).getByRole('button', { name: /^Delete/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
}

test('admin adds and deletes a department, subject, section and classroom', async ({ browser }, testInfo) => {
  const { context, page } = await pageAs(browser, 'admin', testInfo);
  await page.goto('/admin/core-hub');
  const department = { Department: `${DEPT.name} (${DEPT.code})` };

  await add(page, 'Departments', 'department', { Name: DEPT.name, Code: DEPT.code });
  await find(page, DEPT.name);
  await add(page, 'Subjects', 'subject', { Name: RECORDS.subjects, Code: `C${ID}`, Semester: '3' }, { ...department, Type: 'Lab' });
  await find(page, RECORDS.subjects);
  await add(page, 'Sections', 'section', { 'Section Name': RECORDS.sections, Semester: '3' }, department);
  await expect(await find(page, RECORDS.sections)).toContainText(`${DEPT.code} · Semester 3`);
  await add(page, 'Classrooms', 'classroom', { 'Room Number': RECORDS.classrooms, Building: 'E2E Block', Floor: '2' }, { Type: 'Lab' });
  await find(page, RECORDS.classrooms);

  const api = await apiAs('admin');
  const subject = (await (await api.get('admin/subjects')).json()).find((s: { name: string }) => s.name === RECORDS.subjects);
  expect(subject).toMatchObject({ is_lab: true, semester: 3, weekly_hours: 4, department_code: DEPT.code });
  const room = (await (await api.get('admin/classrooms')).json()).find((c: { room_number: string }) => c.room_number === RECORDS.classrooms);
  expect(room).toMatchObject({ is_lab: true, floor: 2, capacity: 60 });

  // Cancelling keeps the record.
  await (await find(page, RECORDS.classrooms)).getByRole('button', { name: /^Delete/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await find(page, RECORDS.classrooms);

  // A department still in use is refused with a reason, not a server error.
  await remove(page, 'Departments', DEPT.name);
  await expect(page.getByText(/is still used by other records/)).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();

  for (const [tab, text] of [['Sections', RECORDS.sections], ['Subjects', RECORDS.subjects], ['Classrooms', RECORDS.classrooms], ['Departments', DEPT.name]]) {
    await remove(page, tab, text);
    await expect(page.getByText(`${text} deleted`)).toBeVisible();
  }
  for (const [tab, text] of Object.entries(RECORDS)) {
    expect(await (await api.get(`admin/${tab}`)).text()).not.toContain(text);
  }
  await context.close();
});

test('removing a student asks first and says the account is only marked inactive', async ({ browser }, testInfo) => {
  const { context, page } = await pageAs(browser, 'admin', testInfo);
  let deleted = 0;
  await page.route('**/admin/students*', (route) => route.fulfill({
    json: { students: [{ id: 987654, name: 'Sample Student', email: 'sample@example.com', custom_status: deleted ? 'Inactive' : 'Active' }] },
  }));
  await page.route('**/admin/students/987654', (route) => {
    deleted += 1;
    return route.fulfill({ json: { message: 'ok' } });
  });
  await page.goto('/admin/core-hub');
  await row(page, 'Sample Student').getByRole('button', { name: /^Mark inactive/ }).click();
  expect(deleted).toBe(0);
  await expect(page.getByRole('dialog')).toContainText('can still sign in');
  await page.getByRole('dialog').getByRole('button', { name: 'Mark inactive' }).click();
  await expect(row(page, 'Sample Student')).toContainText('Inactive');
  expect(deleted).toBe(1);
  await context.close();
});

test('a slow answer for the previous tab never fills the current one', async ({ browser }, testInfo) => {
  const { context, page } = await pageAs(browser, 'admin', testInfo);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/admin/students*', async (route) => {
    await held;
    await route.fulfill({ json: { students: [{ id: 1, name: 'Late Student', email: 'late@example.com' }] } });
  });
  await page.goto('/admin/core-hub');
  await page.getByRole('tab', { name: 'Departments' }).click();
  await expect(page.locator('.ui-table--desktop tbody tr').first()).toBeVisible();
  const answered = page.waitForResponse(/admin\/students/);
  release();
  await answered;
  await page.waitForTimeout(200);
  await expect(page.getByText('Late Student')).toHaveCount(0);
  await context.close();
});

test('a HOD only sees the actions the server allows', async ({ browser }, testInfo) => {
  const { context, page } = await pageAs(browser, 'hod', testInfo);
  await page.goto('/admin/core-hub');
  await page.getByRole('tab', { name: 'Subjects' }).click();
  await expect(page.getByRole('button', { name: 'Add subject' })).toBeVisible();
  await page.getByRole('tab', { name: 'Departments' }).click();
  await expect(page.locator('.ui-table--desktop tbody tr').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Add|Delete)/ })).toHaveCount(0);
  await context.close();
});
