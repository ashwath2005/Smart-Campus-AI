import fs from 'node:fs';
import { request, type APIRequestContext } from '@playwright/test';
import { API_ROOT, authFile, type Role } from './accounts';

/** Access token for a role, taken from the storage state written by auth.setup.ts. */
export function tokenFor(role: Role): string {
  const state = JSON.parse(fs.readFileSync(authFile(role), 'utf8'));
  for (const origin of state.origins ?? []) {
    const entry = (origin.localStorage ?? []).find((e: { name: string }) => e.name === 'campus_user');
    if (entry) return JSON.parse(entry.value).token;
  }
  throw new Error(`No saved session for ${role}; run the auth project first.`);
}

/** Seconds until the JWT expires (negative when expired). */
export function secondsLeft(token: string): number {
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  return payload.exp - Date.now() / 1000;
}

/** Real HTTP client against the backend, authenticated as the given role (or anonymous). */
export async function apiAs(role: Role | 'anon'): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: `${API_ROOT}/`,
    extraHTTPHeaders: role === 'anon' ? {} : { Authorization: `Bearer ${tokenFor(role)}` },
  });
}

export type Pass = {
  id: number;
  status: string;
  reason?: string;
  gateCode?: string;
  signedQrToken?: string;
};

export async function studentPasses(api: APIRequestContext): Promise<Pass[]> {
  const res = await api.get('gate-pass/student');
  if (!res.ok()) throw new Error(`gate-pass/student -> ${res.status()}`);
  const body = await res.json();
  return Array.isArray(body) ? body : body.passes ?? body.data ?? [];
}

export const OPEN_STATUSES = ['PENDING_PARENT_OTP', 'PENDING_WARDEN_APPROVAL', 'APPROVED'];
export const OUT_STATUSES = ['OUT', 'OVERDUE'];
