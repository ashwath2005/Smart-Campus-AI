import fs from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { ROLES, HOME, authFile, type Role } from './support/accounts';
import { settled } from './support/ui';
import { measure, layerProblems, stretchText, ROBUST_RULES, type Violation } from './support/geometry';

/**
 * Suite E: measured layout. Every route of every role is loaded once and measured at three sizes,
 * then again with very long text and with empty lists. Dialogs, menus and the drawer are opened and
 * checked too. Screenshots live in visual.spec.ts; this suite says which element is off and by how much.
 */

const SIZES = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 375, height: 812 },
};

const PERSONAL = ['/profile', '/change-password', '/notifications'];
const ROUTES: Record<Role, string[]> = {
  student: [
    '/dashboard', '/attendance', '/timetable', '/assignments', '/internal-marks', '/gate-pass', '/ai-assistant', '/study-materials',
    '/academic-predictor', '/placements', '/campus-pulse', '/student/workflows', '/calendar', '/events', '/announcements', '/forum',
    ...PERSONAL,
  ],
  faculty: ['/faculty', '/faculty/attendance', '/faculty/marks', '/leave-approvals', '/timetable', '/assignments', '/study-materials', '/faculty-locator', '/forum', ...PERSONAL],
  hod: ['/hod', '/admin/timetable-generator', '/admin/core-hub', '/gate-pass-admin', '/leave-approvals', '/faculty-locator', '/campus-pulse'],
  admin: ['/admin', '/admin/core-hub', '/admin/timetable-generator', '/admin/data-import', '/gate-pass-admin', '/leave-approvals', '/events'],
  warden: ['/warden/dashboard', '/warden/leaves', '/warden/profile', '/announcements', '/ai-assistant'],
  security: ['/gate-security', '/announcements', ...PERSONAL],
  guardian: ['/guardian-gate-pass', '/calendar', ...PERSONAL],
};

/** Collects findings; set UI_AUDIT_OUT to also append them to a file as JSON lines. */
function report(where: string, found: Violation[], all: string[]) {
  for (const v of found) {
    all.push(`${where} | ${v.rule} | ${v.selector} | ${v.box} | ${v.detail}`);
    if (process.env.UI_AUDIT_OUT) fs.appendFileSync(process.env.UI_AUDIT_OUT, `${JSON.stringify({ where, ...v })}\n`);
  }
}

async function ready(page: Page) {
  await settled(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  });
  await steady(page);
}

/** Waits until nothing moves: the page height and every running, finite animation have settled. */
async function steady(page: Page) {
  await page.evaluate(async () => {
    await Promise.all(
      document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})),
    );
    let last = -1;
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 60));
      const now = document.body.scrollHeight;
      if (now === last) return;
      last = now;
    }
  });
}

async function atEverySize(page: Page, label: string, all: string[], pick: (v: Violation) => boolean = () => true) {
  for (const [size, viewport] of Object.entries(SIZES)) {
    await page.setViewportSize(viewport);
    await steady(page);
    report(`${label} @${size}`, (await measure(page, { touch: size === 'mobile' })).filter(pick), all);
  }
}

const robust = (v: Violation) => ROBUST_RULES.includes(v.rule);

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('E the checker notices planted defects', async ({ page }) => {
  await page.setViewportSize(SIZES.mobile);
  await page.goto('/login');
  await page.setContent(`
    <style>* { margin: 0; box-sizing: border-box; font: 14px sans-serif } .r { display: flex; align-items: center }</style>
    <div class="r"><svg width="16" height="16" style="position:relative;top:6px"></svg><span>Icon off centre</span></div>
    <div style="display:grid;grid-template-columns:90px 90px 90px;align-items:start;column-gap:8px">
      <div class="ui-card" style="height:60px">a</div><div class="ui-card" style="height:80px">b</div>
      <div class="ui-card" style="height:60px;margin-left:9px">c</div>
    </div>
    <form style="display:flex;flex-direction:column"><div class="ui-field">x</div><div class="ui-field" style="margin-left:12px">y</div></form>
    <div style="width:80px;white-space:nowrap">Text that is far too long</div>
    <div style="display:flex"><div style="width:100px;height:20px">a</div><div style="width:100px;height:20px;margin-left:-30px">b</div></div>
    <div style="width:500px;height:10px;background:red"></div>
    <button style="width:20px;height:20px">i</button><button style="width:20px;height:20px">j</button>`);
  const rules = new Set((await measure(page, { touch: true })).map((v) => v.rule));
  for (const rule of ['page-overflow', 'off-screen', 'row-misaligned', 'card-height', 'card-gap', 'form-column', 'text-overflow', 'overlap', 'tap-size', 'tap-gap']) {
    expect([...rules], `${rule} is detected`).toContain(rule);
  }
});

test.describe('E public', () => {
  for (const path of ['/login', '/register', '/forgot-password', '/no-such-page']) {
    test(`${path}`, async ({ page }) => {
      const all: string[] = [];
      await page.goto(path);
      await ready(page);
      await atEverySize(page, `public ${path}`, all);
      expect(all).toEqual([]);
    });
  }
});

for (const role of ROLES) {
  test.describe(`E ${role}`, () => {
    test.use({ storageState: authFile(role) });

    for (const path of ROUTES[role]) {
      test(`${role} ${path}`, async ({ page }) => {
        const all: string[] = [];
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await ready(page);
        await atEverySize(page, `${role} ${path}`, all);

        await stretchText(page);
        await atEverySize(page, `${role} ${path} (long text)`, all, robust);

        // The same page when every list the API returns is empty.
        await page.route(/\/api\/(?!auth\/)/, async (route) => {
          if (route.request().method() !== 'GET') return route.continue();
          const res = await route.fetch().catch(() => null);
          if (!res) return route.abort();
          const body = await res.json().catch(() => undefined);
          if (body === undefined) return route.fulfill({ response: res });
          const empty = (v: unknown): unknown => {
            if (Array.isArray(v)) return [];
            if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, empty(x)]));
            return v;
          };
          return route.fulfill({ response: res, json: empty(body) });
        });
        await page.reload();
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await ready(page);
        await atEverySize(page, `${role} ${path} (empty)`, all, robust);
        await page.unrouteAll({ behavior: 'ignoreErrors' });

        expect(all).toEqual([]);
      });
    }
  });
}

type Dialog = { role: Role; path: string; opener: RegExp; tab?: string; stub?: [string, unknown[]] };
const DIALOGS: Dialog[] = [
  { role: 'student', path: '/gate-pass', opener: /Request Gate Pass/ },
  { role: 'student', path: '/student/workflows', opener: /New Request/ },
  { role: 'student', path: '/forum', opener: /New Thread/ },
  ...['Departments', 'Subjects', 'Sections', 'Classrooms'].map((tab) => ({ role: 'admin' as Role, path: '/admin/core-hub', tab, opener: /^Add / })),
  // These open from a row, so one sample row (with a long name) is served in place of the live list.
  {
    role: 'student', path: '/assignments', opener: /^Submit$/,
    stub: ['**/api/assignments', [{ id: 1, title: 'Design and analysis of a fault tolerant distributed ledger, part two', subject: 'Distributed Systems', due_date: '2026-12-30T10:00:00', status: 'pending' }]],
  },
  {
    role: 'hod', path: '/leave-approvals', opener: /^Reject$/,
    stub: ['**/api/workflows/leaves', [{ id: 1, student_name: 'Venkatanarasimharajuvaripeta Subramaniam Krishnamoorthy', leave_type: 'Medical', reason: 'Fever', start_date: '2026-12-16', end_date: '2026-12-18', status: 'Pending HOD Approval' }]],
  },
];

for (const { role, path, opener, tab, stub } of DIALOGS) {
  test(`E dialog ${role} ${path}${tab ? ` ${tab}` : ''}`, async ({ browser }) => {
    const context = await browser.newContext({ storageState: authFile(role), reducedMotion: 'reduce' });
    const page = await context.newPage();
    const all: string[] = [];
    if (stub) await page.route(stub[0], (route) => route.fulfill({ json: stub[1] }));
    await page.goto(path);
    if (tab) await page.getByRole('tab', { name: tab }).click();
    const open = page.getByRole('button', { name: opener }).filter({ visible: true }).first();
    await expect(open).toBeVisible();
    if (stub) await atEverySize(page, `${role} ${path} (sample row)`, all);
    await page.setViewportSize(SIZES.desktop);
    await open.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    for (const [size, viewport] of Object.entries(SIZES)) {
      await page.setViewportSize(viewport);
      await steady(page);
      const where = `${role} ${path} dialog @${size}`;
      report(where, await layerProblems(page, '.ui-modal'), all);
      report(where, await measure(page, { root: '.ui-modal', touch: size === 'mobile' }), all);
    }
    await context.close();
    expect(all).toEqual([]);
  });
}

test.describe('E shell layers', () => {
  test.use({ storageState: authFile('student') });

  for (const [size, viewport] of Object.entries(SIZES)) {
    test(`menus, search, drawer and sticky bar @${size}`, async ({ page }) => {
      const all: string[] = [];
      const touch = size === 'mobile';
      await page.setViewportSize(viewport);
      await page.goto(HOME.student);
      await ready(page);

      const check = async (what: string, selector: string) => {
        await steady(page);
        report(`shell ${what} @${size}`, await layerProblems(page, selector), all);
        report(`shell ${what} @${size}`, await measure(page, { root: selector, touch }), all);
      };
      for (const menu of ['Notifications', 'User menu']) {
        await page.getByRole('button', { name: menu, exact: true }).click();
        await check(menu, '.shell-dropdown');
        await page.mouse.click(viewport.width / 2, viewport.height - 120);
        await expect(page.locator('.shell-dropdown')).toHaveCount(0);
        await page.goto(HOME.student);
        await ready(page);
      }
      await page.locator('.shell-cmd-btn').click();
      await check('search', '.cmd-box');
      await page.goto(HOME.student);
      await ready(page);

      const trigger = page.getByRole('button', { name: 'Open menu' });
      if (await trigger.isVisible()) {
        await trigger.click();
        await check('drawer', '.shell-sidebar');
        await page.goto(HOME.student);
        await ready(page);
      } else {
        await check('sidebar', '.shell-sidebar');
      }

      // The top bar stays above content that scrolls under it.
      await page.evaluate(() => window.scrollTo(0, 400));
      report(`shell sticky bar @${size}`, await layerProblems(page, '.shell-topbar'), all);
      expect(all).toEqual([]);
    });
  }
});
