"""Changing a password needs the current one, and ends the account's other sessions."""
import asyncio
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.routes import auth
from app.services.auth_service import hash_password, verify_password


def change(monkeypatch, old_password):
    user = SimpleNamespace(id=5, password=hash_password("current-pass"), is_first_login=True, password_changed=False)
    revoked = []

    async def get(_model, _id):
        return user

    async def flush():
        pass

    async def revoke(user_id, _db):
        revoked.append(user_id)

    monkeypatch.setattr(auth, "revoke_all_user_tokens", revoke)
    req = auth.ChangePasswordRequest(old_password=old_password, new_password="brand-new-pass ")
    error = None
    try:
        asyncio.run(auth.change_password(req, {"id": 5}, SimpleNamespace(get=get, flush=flush)))
    except HTTPException as err:
        error = err.status_code
    return user, revoked, error


def test_wrong_current_password_changes_nothing(monkeypatch):
    user, revoked, error = change(monkeypatch, "wrong-pass")
    assert error == 400 and revoked == []
    assert verify_password("current-pass", user.password)


def test_correct_current_password_is_replaced_and_sessions_end(monkeypatch):
    user, revoked, error = change(monkeypatch, "current-pass")
    assert error is None and revoked == [5]
    assert verify_password("brand-new-pass", user.password)
    assert not verify_password("current-pass", user.password)
