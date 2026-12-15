import logging

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional, List, Dict, Any

from app.database import get_db
from app.middleware.auth_middleware import get_current_user
from app.services.campus_pulse_engine import CampusPulseEngine
from app.repositories.campus_pulse_repository import CampusPulseRepository

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/campus-pulse", tags=["Campus Pulse Intelligence"])


@router.get("/current")
async def get_current_pulse(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get current real-time Campus Pulse score.
    Admins see campus-wide intelligence; HODs see Department-scoped intelligence.
    """
    role = current_user.get("role")
    if role not in ["admin", "hod", "faculty", "student"]:
        raise HTTPException(status_code=403, detail="Access denied to Campus Pulse Intelligence")

    dept_id = current_user.get("department_id") if role == "hod" else None
    pulse = await CampusPulseEngine.compute_current_pulse(db, department_id=dept_id)
    
    try:
        await CampusPulseRepository.record_pulse(db, pulse, department_id=dept_id)
    except Exception:
        logger.exception("Could not store Campus Pulse snapshot")
        await db.rollback()

    return pulse


@router.get("/history")
async def get_pulse_history(
    timeframe: str = Query("today", pattern="^(today|7d|30d)$"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get historical Campus Pulse time-series snapshots.
    """
    role = current_user.get("role")
    if role not in ["admin", "hod", "faculty", "student"]:
        raise HTTPException(status_code=403, detail="Access denied")

    dept_id = current_user.get("department_id") if role == "hod" else None
    history_records = await CampusPulseRepository.get_history(db, department_id=dept_id, timeframe=timeframe)

    return [
        {
            "time": record.timestamp.strftime("%H:%M") if timeframe == "today" else record.timestamp.strftime("%b %d %H:%M"),
            "score": record.activity_score,
            "baseline": CampusPulseEngine.get_baseline_score(record.timestamp.strftime("%A"), record.timestamp.hour)
        }
        for record in history_records
    ]


@router.get("/locations")
async def get_location_pulse(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get location/block level activity scores.
    """
    role = current_user.get("role")
    if role not in ["admin", "hod", "faculty", "student"]:
        raise HTTPException(status_code=403, detail="Access denied")

    return await CampusPulseEngine.compute_location_pulse(db)


@router.get("/forecast")
async def get_pulse_forecast(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Classes and rooms timetabled over the next 3 hours.
    """
    role = current_user.get("role")
    if role not in ["admin", "hod", "faculty", "student"]:
        raise HTTPException(status_code=403, detail="Access denied")

    return await CampusPulseEngine.compute_forecast(db)


@router.get("/insights")
async def get_pulse_insights(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Plain-language summary of the measured activity.
    """
    role = current_user.get("role")
    if role not in ["admin", "hod", "faculty", "student"]:
        raise HTTPException(status_code=403, detail="Access denied")

    dept_id = current_user.get("department_id") if role == "hod" else None
    pulse = await CampusPulseEngine.compute_current_pulse(db, department_id=dept_id)
    locations = await CampusPulseEngine.compute_location_pulse(db)

    return await CampusPulseEngine.generate_ai_insight(pulse, locations)


@router.get("/investigate/{block_id}")
async def investigate_block(
    block_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Rooms and current classes of one mapped campus building.
    """
    role = current_user.get("role")
    if role not in ["admin", "hod", "faculty", "student"]:
        raise HTTPException(status_code=403, detail="Access denied")

    details = await CampusPulseEngine.investigate_building(db, block_id)
    if not details:
        raise HTTPException(status_code=404, detail="Building not found on the campus map")
    return details
