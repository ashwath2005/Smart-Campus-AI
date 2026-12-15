"""Unit tests for RateLimitMiddleware client identification (P0 audit fix)."""
from starlette.requests import Request

from app.core.config import settings
from app.middleware.rate_limiter import STRICT_TIER, RateLimitMiddleware


def _request(path="/api/auth/login", peer="198.51.100.20", headers=None):
    raw_headers = [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()]
    return Request({
        "type": "http", "method": "POST", "path": path, "headers": raw_headers,
        "client": (peer, 50000), "query_string": b"",
    })


def _middleware():
    return RateLimitMiddleware(app=lambda scope, receive, send: None)


def test_forwarded_for_ignored_from_untrusted_peer(monkeypatch):
    monkeypatch.setattr(settings, "TRUSTED_PROXIES", [])
    req = _request(headers={"X-Forwarded-For": "203.0.113.7"})
    assert _middleware()._get_client_ip(req) == "198.51.100.20"


def test_forwarded_for_used_from_trusted_proxy(monkeypatch):
    monkeypatch.setattr(settings, "TRUSTED_PROXIES", ["10.0.0.5"])
    req = _request(peer="10.0.0.5", headers={"X-Forwarded-For": "203.0.113.7, 192.0.2.44"})
    # Rightmost hop is the one our proxy appended; earlier entries are client-controlled.
    assert _middleware()._get_client_ip(req) == "192.0.2.44"


def test_both_auth_mounts_use_strict_tier():
    mw = _middleware()
    assert mw._get_tier(_request("/api/auth/login")) is STRICT_TIER
    assert mw._get_tier(_request("/api/v1/auth/login")) is STRICT_TIER
    assert mw._get_tier(_request("/api/students/me")) is not STRICT_TIER
    assert mw._get_tier(_request("/api/v1/auth/register")) is STRICT_TIER


def test_session_endpoints_use_standard_tier():
    mw = _middleware()
    for path in ("/api/auth/me", "/api/v1/auth/me", "/api/auth/refresh", "/api/auth/logout"):
        assert mw._get_tier(_request(path)) is not STRICT_TIER, path
