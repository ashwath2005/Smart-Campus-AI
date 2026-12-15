import fs from 'node:fs';
import path from 'node:path';
import { test as setup, expect } from '@playwright/test';
import { ROLES, HOME, authFile, email, password } from './support/accounts';
import { tokenFor, secondsLeft } from './support/api';

/**
 * Logs every role in through the real login form and saves its session.
 * The app keeps un-remembered sessions in sessionStorage, which Playwright storage state
 * does not capture, so the session is moved to the app's own "remembered" localStorage slot
 * (the format tokenStorage.getAuth() accepts with rememberMe: true) before saving.
 * A still-valid saved session is reused, which keeps the run clear of the login rate limit.
 */
for (const role of ROLES) {
  setup(`authenticate ${role}`, async ({ page }) => {
    const file = authFile(role);
    if (fs.existsSync(file)) {
      try {
        if (secondsLeft(tokenFor(role)) > 15 * 60) return;
      } catch {
        // fall through to a fresh login
      }
    }

    await page.goto('/login');
    await page.getByLabel('Institutional Email').fill(email(role));
    await page.getByLabel('Password', { exact: true }).fill(password());
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(new RegExp(`${HOME[role]}$`), { timeout: 20_000 });

    await page.evaluate(() => {
      const raw = window.sessionStorage.getItem('campus_user');
      if (!raw) throw new Error('No session stored after login');
      const entry = JSON.parse(raw);
      window.localStorage.setItem('campus_user', JSON.stringify({ ...entry, rememberMe: true }));
    });

    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.context().storageState({ path: file });
  });
}
