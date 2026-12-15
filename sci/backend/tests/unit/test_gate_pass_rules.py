"""Gate pass safety rules: who may cancel, and what is approved without a person deciding."""
import asyncio
from datetime import datetime, timedelta
from types import SimpleNamespace

import pytest

from app.services.gate_pass_service import GatePassService

LEAVE = datetime(2026, 12, 16, 9)


class FakeDb:
    """Answers each execute() with the next prepared value."""

    def __init__(self, *values):
        self.values = list(values)

    async def execute(self, _query):
        value = self.values.pop(0)
        return SimpleNamespace(scalar=lambda: value, scalar_one_or_none=lambda: value)

    def add(self, _row):
        pass

    async def commit(self):
        pass

    async def refresh(self, row):
        row.id = 1


@pytest.fixture(autouse=True)
def no_notifications(monkeypatch):
    async def skip(*_args, **_kwargs):
        pass

    monkeypatch.setattr(GatePassService, "_dispatch_notifications_for_pass", staticmethod(skip))


def request(hours, present=9, total=10):
    policy = SimpleNamespace(max_active_passes=1, auto_approve_max_hours=4.0, min_attendance_pct=70.0)
    db = FakeDb(policy, 0, present, total, None, 0)
    return asyncio.run(GatePassService.request_gate_pass(
        db, 5, "outpass", "reason", "destination",
        custom_leave_time=LEAVE, custom_return_time=LEAVE + timedelta(hours=hours),
    ))


def cancel(role, status, user_id=99):
    gp = SimpleNamespace(id=1, student_id=5, status=status)
    result = asyncio.run(GatePassService.cancel_pass(FakeDb(gp), 1, user_id, role))
    return result["success"], gp.status


@pytest.mark.parametrize("minutes,status", [(240, "APPROVED"), (241, "PENDING_PARENT_OTP"), (299, "PENDING_PARENT_OTP")])
def test_four_hour_limit_is_exact(minutes, status):
    assert request(minutes / 60)["status"] == status


@pytest.mark.parametrize("hours", [0, -3])
def test_return_must_be_after_departure(hours):
    assert request(hours)["error"] == "INVALID_TIMES"


@pytest.mark.parametrize("present,total,status", [
    (7, 10, "APPROVED"),
    (6, 10, "PENDING_WARDEN_APPROVAL"),
    (0, 10, "PENDING_WARDEN_APPROVAL"),
    (0, 0, "PENDING_WARDEN_APPROVAL"),
])
def test_only_good_recorded_attendance_is_auto_approved(present, total, status):
    assert request(3, present, total)["status"] == status


@pytest.mark.parametrize("role", ["student", "guardian", "security", "faculty", "warden"])
def test_only_the_owner_or_admin_can_cancel(role):
    assert cancel(role, "APPROVED") == (False, "APPROVED")
    assert cancel("admin", "APPROVED") == (True, "CANCELLED")
    assert cancel("student", "APPROVED", user_id=5) == (True, "CANCELLED")


@pytest.mark.parametrize("status", ["OUT", "OVERDUE"])
def test_a_student_who_left_cannot_cancel(status):
    assert cancel("student", status, user_id=5) == (False, status)
