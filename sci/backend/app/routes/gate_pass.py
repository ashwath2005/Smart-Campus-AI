import logging
from fastapi import APIRouter, Depends, HTTPException, Body, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Dict, Any, List, Literal, Optional
from datetime import datetime

from app.database import get_db
from app.middleware.auth_middleware import get_current_user
from app.middleware.role_checker import require_role
from app.services.gate_pass_service import GatePassService
from app.models.gate_pass import GatePassPolicy

logger = logging.getLogger(__name__)
# Statuses that still need someone to act. Only these can be listed without a row limit.
OpenStatus = Literal["PENDING_PARENT_OTP", "PENDING_WARDEN_APPROVAL", "APPROVED", "OUT", "OVERDUE"]

router = APIRouter(prefix="/gate-pass", tags=["Autonomous AI Gate Pass"])


@router.post("/request")
async def request_gate_pass(
    pass_type: str = Body("outpass"),
    reason: str = Body(...),
    destination: str = Body(...),
    return_hours: int = Body(4),
    custom_leave_time: Optional[str] = Body(None),
    custom_return_time: Optional[str] = Body(None),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Request an Autonomous AI Gate Pass.
    Multi-Tier Approval Matrix: Day outpass, Weekend Hostel Leave, Emergency.
    """
    user_id = current_user.get("id")
    if not user_id:
        raise HTTPException(status_code=401, detail="User ID not found in token")

    leave_dt = datetime.fromisoformat(custom_leave_time) if custom_leave_time else None
    return_dt = datetime.fromisoformat(custom_return_time) if custom_return_time else None

    return await GatePassService.request_gate_pass(
        db=db,
        student_id=user_id,
        pass_type=pass_type,
        reason=reason,
        destination=destination,
        return_hours=return_hours,
        custom_leave_time=leave_dt,
        custom_return_time=return_dt
    )


@router.get("/recommend-exit-time")
async def recommend_exit_time(
    requested_hours: int = Query(3),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Smart 'Find Best Exit Time' Recommendation Engine.
    Scans student timetable for optimal free exit window.
    """
    user_id = current_user.get("id")
    if not user_id:
        raise HTTPException(status_code=401, detail="User ID not found in token")

    return await GatePassService.recommend_exit_time(db=db, student_id=user_id, requested_hours=requested_hours)


@router.post("/exit")
async def gate_exit_scan(
    qr_token: str = Body(..., embed=True),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Security Guard Gate EXIT Scanner Endpoint.
    Transitions status APPROVED -> OUT. Sets actual_exit_time.
    """
    user_role = current_user.get("role")
    if user_role not in ["admin", "security"]:
        raise HTTPException(status_code=403, detail="Gate Exit scan requires Security/Admin role")

    return await GatePassService.exit_scan(db=db, qr_token=qr_token, guard_id=current_user.get("id"))


@router.post("/return")
async def gate_return_scan(
    qr_token: str = Body(..., embed=True),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Security Guard Gate RETURN Scanner Endpoint.
    Transitions status OUT -> RETURNED. Sets actual_return_time.
    """
    user_role = current_user.get("role")
    if user_role not in ["admin", "security"]:
        raise HTTPException(status_code=403, detail="Gate Return scan requires Security/Admin role")

    return await GatePassService.return_scan(db=db, qr_token=qr_token, guard_id=current_user.get("id"))


@router.post("/verify-parent-otp")
async def verify_parent_otp(
    pass_id: int = Body(...),
    otp_code: str = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("guardian")),
):
    """
    Guardian consent via the 6-digit parent OTP. Only the student's own linked
    guardian may verify; success forwards the pass for Warden approval, exactly
    like the Guardian Portal approve action.
    """
    from app.models.gate_pass import GatePass
    from app.models.user import User
    from app.services.guardian_service import GuardianService

    gp = await db.get(GatePass, pass_id)
    if not gp or gp.status != "PENDING_PARENT_OTP":
        raise HTTPException(status_code=404, detail="No gate pass awaiting parent OTP with this ID")
    student = await db.get(User, gp.student_id)
    if not student or student.guardian_id != current_user.get("id"):
        raise HTTPException(status_code=403, detail="You are not the linked guardian for this student")
    if not GatePassService.parent_otp_matches(gp, otp_code):
        raise HTTPException(status_code=400, detail="Invalid parent OTP code")

    return await GuardianService.approve_pass(
        db, current_user, pass_id, remarks="Authorized via parent OTP verification"
    )


class WardenActionRequest(BaseModel):
    pass_id: int
    action: str = "approve"


@router.post("/warden-action")
async def warden_approve_pass(
    req: WardenActionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Hostel Warden / HOD 1-Click Approval endpoint.
    """
    user_role = (current_user.get("role") or "").lower()
    if user_role not in ["admin", "hod", "warden"]:
        raise HTTPException(status_code=403, detail="Warden, HOD or Admin role required")

    return await GatePassService.warden_approve(db=db, pass_id=req.pass_id, action=req.action, warden_id=current_user.get("id"))


@router.post("/{pass_id}/cancel")
@router.post("/cancel/{pass_id}")
async def cancel_gate_pass(
    pass_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Cancel an active or pending gate pass.
    """
    user_id = current_user.get("id")
    user_role = current_user.get("role")
    res = await GatePassService.cancel_pass(db=db, pass_id=pass_id, user_id=user_id, user_role=user_role)
    if not res.get("success"):
        raise HTTPException(status_code=400, detail=res.get("message"))
    return res


@router.post("/check-overdue")
async def trigger_overdue_check(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "warden", "security")),
):
    """
    Background Overdue Detection & Escalation Engine Task.
    """
    overdue_list = await GatePassService.check_overdue_passes(db=db)
    return {"success": True, "overdueCount": len(overdue_list), "overduePasses": overdue_list}


@router.get("/my-passes")
@router.get("/student")
async def get_my_passes(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get all active and past gate passes for current student.
    """
    user_id = current_user.get("id")
    if not user_id:
        raise HTTPException(status_code=401, detail="User ID not found in token")

    return await GatePassService.get_student_passes(db=db, student_id=user_id)


@router.get("/{pass_id}/qr", responses={200: {"content": {"image/png": {}}}})
async def get_pass_qr(
    pass_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """PNG QR code of the signed gate token. Visible only to the pass owner (or admin)."""
    import io
    import qrcode
    from fastapi.responses import Response
    from app.models.gate_pass import GatePass

    gp = await db.get(GatePass, pass_id)
    if not gp or (gp.student_id != current_user.get("id") and current_user.get("role") != "admin"):
        raise HTTPException(status_code=404, detail="Gate pass not found")
    token = GatePassService.current_signed_token(gp)
    if not token:
        raise HTTPException(status_code=409, detail="This pass has no gate token")

    buf = io.BytesIO()
    qrcode.make(token, box_size=8, border=2).save(buf, format="PNG")
    return Response(content=buf.getvalue(), media_type="image/png", headers={"Cache-Control": "no-store"})


@router.get("/all-passes")
async def get_all_passes_admin(
    status: Optional[List[OpenStatus]] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Security / Admin / Warden list: the newest 100 passes, or all passes in the given open
    statuses (repeatable, e.g. ?status=OUT&status=OVERDUE).
    """
    user_role = current_user.get("role")
    if user_role not in ["admin", "faculty", "security", "warden", "hod"]:
        raise HTTPException(status_code=403, detail="Admin/Security role required")

    return await GatePassService.get_all_passes_admin(db=db, statuses=status)


@router.get("/analytics")
async def get_analytics(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Gate Pass Analytics Engine endpoint.
    """
    return await GatePassService.get_analytics(db=db)


@router.get("/audit-logs")
async def get_audit_logs(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin"))
):
    """
    Immutable Gate Pass Audit Logs endpoint (Admin RBAC).
    """
    try:
        return await GatePassService.get_audit_logs(db=db, limit=limit, offset=offset)
    except HTTPException:
        raise
    except Exception:
        logger.exception("Failed to fetch gate pass audit logs")
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve gate pass audit logs at this time."
        )


@router.get("/policy")
async def get_policy(
    db: AsyncSession = Depends(get_db)
):
    """
    Get current Gate Pass Policy configuration.
    """
    policy = await GatePassService.get_active_policy(db)
    return {
        "policyName": policy.policy_name,
        "minAttendancePct": policy.min_attendance_pct,
        "autoApproveMaxHours": policy.auto_approve_max_hours,
        "overdueThresholdMinutes": policy.overdue_threshold_minutes,
        "maxActivePasses": policy.max_active_passes,
        "escalationParentMins": policy.escalation_parent_mins,
        "escalationWardenMins": policy.escalation_warden_mins,
        "escalationAdminMins": policy.escalation_admin_mins
    }


@router.put("/policy")
async def update_policy(
    min_attendance_pct: float = Body(...),
    auto_approve_max_hours: float = Body(...),
    overdue_threshold_minutes: int = Body(...),
    max_active_passes: int = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Update institutional Gate Pass Policy configuration.
    """
    user_role = current_user.get("role")
    if user_role not in ["admin", "hod"]:
        raise HTTPException(status_code=403, detail="Admin role required to modify policy")

    policy = await GatePassService.get_active_policy(db)
    policy.min_attendance_pct = min_attendance_pct
    policy.auto_approve_max_hours = auto_approve_max_hours
    policy.overdue_threshold_minutes = overdue_threshold_minutes
    policy.max_active_passes = max_active_passes
    await db.commit()

    return {"success": True, "message": "Gate Pass Policy updated successfully!"}


