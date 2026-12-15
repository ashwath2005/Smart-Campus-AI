import { test, expect, type Page } from '@playwright/test';
import { ROLES, HOME, authFile } from './support/accounts';
import { settled } from './support/ui';

/**
 * Suite D: visual regression of each role's landing page and key work screens, plus a
 * horizontal-overflow check. Live data (metric values, tables, charts, card bodies, the
 * notification badge) is masked, so the baselines pin the layout, shell and typography
 * rather than database contents. Shots are viewport-sized: full-page height follows row counts.
 */

const KEY_SCREENS: Record<(typeof ROLES)[number], string[]> = {
  student: ['/gate-pass', '/attendance'],
  faculty: ['/faculty/attendance', '/faculty/marks'],
  hod: ['/gate-pass-admin'],
  admin: ['/admin/data-import', '/gate-pass-admin'],
  warden: ['/warden/leaves'],
  security: [],
  guardian: [],
};

const masks = (page: Page) => [
  page.locator('.ui-metric-value, .ui-metric-sub'),
  page.locator('.ui-card-content'),
  page.locator('.ui-card-desc'),
  page.locator('.recharts-wrapper'),
  page.locator('.shell-topbar-right'),
  page.locator('table, [role="list"]'),
];

async function expectNoHorizontalOverflow(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, 'page must not scroll sideways').toBeLessThanOrEqual(clientWidth);
}

async function snap(page: Page, name: string) {
  await settled(page);
  // Fonts and lazy chunks must be in before the shot.
  await page.evaluate(() => document.fonts.ready);
  await expectNoHorizontalOverflow(page);
  await expect(page).toHaveScreenshot(`${name}.png`, { mask: masks(page) });
}

test.describe('D public', () => {
  test('login page', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
    await snap(page, 'login');
  });
});

for (const role of ROLES) {
  test.describe(`D ${role}`, () => {
    test.use({ storageState: authFile(role) });

    for (const path of [HOME[role], ...KEY_SCREENS[role]]) {
      test(`${role} ${path}`, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await snap(page, `${role}${path.replace(/\//g, '_')}`);
      });
    }
  });
}
