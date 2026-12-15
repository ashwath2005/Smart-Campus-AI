import { expect, type Browser, type BrowserContext, type Locator, type Page, type TestInfo } from '@playwright/test';
import { API_ROOT, authFile, type Role } from './accounts';

/** Opens a page signed in as `role`, using the current project's device settings. */
export async function pageAs(browser: Browser, role: Role, testInfo: TestInfo): Promise<{ context: BrowserContext; page: Page }> {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, baseURL } = testInfo.project.use;
  const context = await browser.newContext({
    storageState: authFile(role),
    viewport,
    userAgent,
    deviceScaleFactor,
    isMobile,
    hasTouch,
    baseURL,
  });
  return { context, page: await context.newPage() };
}

/**
 * A visible table row (desktop) or card (mobile DataTable list item) containing `text`.
 * DataTable renders both layouts and hides one with CSS, so only visible matches count.
 */
export function row(page: Page, text: string | RegExp): Locator {
  return page
    .getByRole('row')
    .or(page.getByRole('listitem'))
    .filter({ hasText: text })
    .filter({ visible: true })
    .first();
}

export type Problem = { kind: string; detail: string };

/**
 * Records uncaught page errors, console errors, failed API requests and API 5xx responses.
 * 4xx responses are not counted here: RBAC checks expect them, and pages handle them.
 */
export function watchProblems(page: Page): Problem[] {
  const problems: Problem[] = [];
  page.on('pageerror', (err) => problems.push({ kind: 'pageerror', detail: err.message }));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    // The browser also logs every non-2xx response as a console error; those are judged below.
    if (/Failed to load resource/.test(text)) return;
    problems.push({ kind: 'console', detail: text.slice(0, 300) });
  });
  page.on('response', (res) => {
    if (res.url().startsWith(API_ROOT) && res.status() >= 500) {
      problems.push({ kind: `http ${res.status()}`, detail: `${res.request().method()} ${res.url()}` });
    }
  });
  page.on('requestfailed', (req) => {
    const failure = req.failure()?.errorText ?? '';
    if (req.url().startsWith(API_ROOT) && !/ERR_ABORTED/.test(failure)) {
      problems.push({ kind: 'requestfailed', detail: `${req.method()} ${req.url()} ${failure}` });
    }
  });
  return problems;
}

/** `datetime-local` input value for a Date, in the browser's local time. */
export function localDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Waits until the page has finished its initial data loading (no skeletons, no spinners). */
export async function settled(page: Page) {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.scme-skeleton')).toHaveCount(0, { timeout: 15_000 });
}
