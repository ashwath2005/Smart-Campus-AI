import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export const FRONTEND_URL = process.env.E2E_BASE_URL ?? 'http://localhost:5175';
export const API_ROOT = process.env.E2E_API_URL ?? 'http://localhost:8000/api';

export const ROLES = ['student', 'faculty', 'hod', 'admin', 'warden', 'security', 'guardian'] as const;
export type Role = (typeof ROLES)[number];

/** Landing route each role is redirected to after login (mirrors src/constants/roles.js). */
export const HOME: Record<Role, string> = {
  student: '/dashboard',
  faculty: '/faculty',
  hod: '/hod',
  admin: '/admin',
  warden: '/warden/dashboard',
  security: '/gate-security',
  guardian: '/guardian-gate-pass',
};

export const email = (role: Role) => process.env[`E2E_${role.toUpperCase()}_EMAIL`] ?? `audit.${role}@example.com`;

export const STUDENT_NAME = 'Audit Student';

// E2E_AUTH_DIR lets a second run (other ports) keep its sessions apart.
const AUTH_DIR = process.env.E2E_AUTH_DIR ?? path.join(HERE, '..', '..', '..', 'playwright', '.auth');
export const authFile = (role: Role) => path.join(AUTH_DIR, `${role}.json`);

/**
 * Password for the seeded audit accounts. Read from E2E_PASSWORD, or from the git-ignored
 * local logins file. Never logged and never written anywhere by the suite.
 */
export function password(): string {
  if (process.env.E2E_PASSWORD) return process.env.E2E_PASSWORD;
  const file = path.resolve(HERE, '..', '..', '..', '..', 'backend', 'backups', 'TEST_LOGINS.txt');
  if (fs.existsSync(file)) {
    const match = fs.readFileSync(file, 'utf8').match(/Password for every account below:\s*(\S+)/);
    if (match) return match[1];
  }
  throw new Error('Set E2E_PASSWORD (or create backend/backups/TEST_LOGINS.txt) to run the E2E suite.');
}
