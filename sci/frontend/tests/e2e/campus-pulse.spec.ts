import { test, expect } from '@playwright/test';
import { authFile } from './support/accounts';
import { apiAs } from './support/api';
import { settled, watchProblems } from './support/ui';

/** Campus Pulse: only mapped buildings, only measured numbers, in the 2D map and the 3D view. */
test.use({ storageState: authFile('admin') });

test('map, building list and API agree on the campus buildings', async ({ page }) => {
  const problems = watchProblems(page);
  const api = await apiAs('admin');
  const locations = await (await api.get('campus-pulse/locations')).json();
  const pulse = await (await api.get('campus-pulse/current')).json();
  await api.dispose();

  await page.goto('/campus-pulse');
  await settled(page);
  const map = page.getByRole('group', { name: 'Campus map, north up' });
  await expect(map.getByRole('button')).toHaveCount(locations.length);
  await expect(page.getByRole('heading', { name: `Buildings (${locations.length})` })).toBeVisible();
  await expect(page.getByText(`${pulse.rooms.occupied} / ${pulse.rooms.total}`)).toBeVisible();
  expect(problems).toEqual([]);
});

test('a building can be selected by keyboard, by list and cleared', async ({ page }) => {
  await page.goto('/campus-pulse');
  const onMap = page.getByRole('group', { name: 'Campus map, north up' }).getByRole('button', { name: /^Vankatram Library Center,/ });
  await onMap.focus();
  await page.keyboard.press('Enter');
  await expect(onMap).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Vankatram Library Center' })).toBeVisible();
  await expect(page.getByText('Not recorded')).toBeVisible();

  await page.getByRole('button', { name: 'C6', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'C6' })).toBeVisible();
  await expect(onMap).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Clear selection' }).click();
  await expect(page.getByRole('heading', { name: 'Building details' })).toBeVisible();
});

test('the 3D view fills its frame and the page never scrolls sideways', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/campus-pulse');
  await page.getByRole('tab', { name: '3D' }).click();
  const canvas = page.locator('.dt-canvas canvas');
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  const frame = (await page.locator('.cm-viewport').boundingBox())!;
  await expect.poll(async () => (await canvas.boundingBox())!.height).toBeGreaterThan(frame.height - 2);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(problems).toEqual([]);
});

test('an unknown building is a 404, not another building', async () => {
  const api = await apiAs('admin');
  expect((await api.get('campus-pulse/investigate/block-a')).status()).toBe(404);
  await api.dispose();
});

test("today's activity is drawn at a readable height", async ({ page }) => {
  // Opening the page records a point when none is recent, so a second visit always has history.
  await page.goto('/campus-pulse');
  await settled(page);
  await page.reload();
  const chart = page.locator('.recharts-surface').first();
  await expect(chart).toBeVisible();
  expect((await chart.boundingBox())!.height).toBeGreaterThan(200);
});
