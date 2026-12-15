"""
Regression tests for the P0 security fixes (Dec 2026 audit).

Runs against a live backend (default http://127.0.0.1:8000, override with
SMARTCAMPUS_BASE_URL). Every request here is expected to be REJECTED, so the
suite never creates accounts or changes data.

The rate-limit tests are last on purpose: they exhaust the per-IP login budget,
so logins from this machine are blocked for ~60 seconds afterwards.
"""
import json
import os
import urllib.error
import urllib.request

import pytest

BASE_URL = os.getenv("SMARTCAMPUS_BASE_URL", "http://127.0.0.1:8000")


def _request(method, path, body=None, headers=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        BASE_URL + path,
        data=data,
        method=method,
        headers={"Content-Type": "application/json", **(headers or {})},
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as err:
        return err.code, err.read()


@pytest.fixture(scope="module", autouse=True)
def _require_server():
    try:
        urllib.request.urlopen(BASE_URL + "/api/system/health", timeout=3)
    except Exception:
        pytest.skip(f"backend not reachable at {BASE_URL}")


# ── C1: self-registration cannot grant privileged roles or weak passwords ─────

@pytest.mark.parametrize("role", ["admin", "hod", "faculty", "warden", "security", "superuser"])
def test_register_rejects_privileged_roles(role):
    status, body = _request("POST", "/api/auth/register", {
        "name": "P0 Test", "email": f"p0.{role}@example.com",
        "password": "LongEnough123!", "role": role,
    })
    assert status == 422, body
    assert b"Self-registration is only available" in body


def test_register_rejects_short_password():
    status, body = _request("POST", "/api/auth/register", {
        "name": "P0 Test", "email": "p0.short@example.com",
        "password": "short", "role": "student",
    })
    assert status == 422, body


# ── C2: Core Hub user lists are private and never return password hashes ─────

@pytest.mark.parametrize("path", ["/api/core-hub/students", "/api/core-hub/staff"])
def test_core_hub_user_lists_require_auth(path):
    status, body = _request("GET", path)
    assert status == 401
    assert b"$2b$" not in body


@pytest.mark.parametrize("path", [
    "/api/core-hub/departments", "/api/core-hub/buildings", "/api/core-hub/classrooms",
    "/api/core-hub/laboratories", "/api/core-hub/sections", "/api/core-hub/subjects",
    "/api/core-hub/academic-years", "/api/core-hub/semesters",
])
def test_core_hub_reference_lists_require_auth(path):
    assert _request("GET", path)[0] == 401


# ── C6: an access token alone cannot mint a new access token ─────────────────

def test_refresh_requires_cookie_not_bearer():
    status, _ = _request("POST", "/api/auth/refresh", headers={"Authorization": "Bearer anything"})
    assert status == 401


# ── C8: overdue escalation cannot be triggered anonymously ───────────────────

def test_check_overdue_requires_auth():
    assert _request("POST", "/api/gate-pass/check-overdue")[0] == 401


# ── C5: brute-force limit covers /api/v1 and ignores spoofed X-Forwarded-For ─

def _bad_login(path, headers=None):
    return _request("POST", path, {"email": "nobody@example.com", "password": "wrong"}, headers)[0]


def test_rate_limit_covers_v1_auth_mount():
    codes = [_bad_login("/api/v1/auth/login") for _ in range(35)]
    assert 429 in codes, codes

# X-Forwarded-For spoofing is covered in tests/unit/test_rate_limiter_client_ip.py.
# It cannot be tested from localhost: uvicorn itself trusts X-Forwarded-For from
# 127.0.0.1 by default (forwarded_allow_ips), before our middleware runs.
