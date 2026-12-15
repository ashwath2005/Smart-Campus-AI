from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, desc
from datetime import datetime, timedelta
import json
from app.models.campus_pulse import CampusActivity, CampusPulseSnapshot


# Snapshots stored before this marker were computed with padded minimums (assumed students,
# rooms and events), so the timeline only reads marked ones.
MEASURED_MARKER = json.dumps({"engine": "measured"})
SNAPSHOT_INTERVAL = timedelta(minutes=5)


class CampusPulseRepository:
    @staticmethod
    async def log_activity(
        db: AsyncSession,
        activity_type: str,
        user_id: int = None,
        department_id: int = None,
        location_id: int = None,
        building_name: str = None,
        metadata_dict: dict = None
    ) -> CampusActivity:
        meta_str = json.dumps(metadata_dict) if metadata_dict else None
        act = CampusActivity(
            activity_type=activity_type,
            user_id=user_id,
            department_id=department_id,
            location_id=location_id,
            building_name=building_name,
            timestamp=datetime.now(),
            metadata_json=meta_str
        )
        db.add(act)
        await db.commit()
        await db.refresh(act)
        return act

    @staticmethod
    async def create_snapshot(
        db: AsyncSession,
        activity_score: float,
        status: str,
        student_score: float,
        faculty_score: float,
        room_score: float,
        event_score: float,
        lab_score: float,
        active_students: int,
        active_faculty: int,
        occupied_rooms: int,
        active_events: int,
        active_labs: int,
        department_id: int = None,
        metadata_dict: dict = None
    ) -> CampusPulseSnapshot:
        meta_str = json.dumps(metadata_dict) if metadata_dict else None
        snap = CampusPulseSnapshot(
            timestamp=datetime.now(),
            activity_score=round(activity_score, 1),
            status=status,
            student_score=round(student_score, 1),
            faculty_score=round(faculty_score, 1),
            room_score=round(room_score, 1),
            event_score=round(event_score, 1),
            lab_score=round(lab_score, 1),
            active_students=active_students,
            active_faculty=active_faculty,
            occupied_rooms=occupied_rooms,
            active_events=active_events,
            active_labs=active_labs,
            department_id=department_id,
            metadata_json=meta_str
        )
        db.add(snap)
        await db.commit()
        await db.refresh(snap)
        return snap

    @staticmethod
    async def record_pulse(db: AsyncSession, pulse: dict, department_id: int = None) -> None:
        """Store a pulse for the timeline, at most once per SNAPSHOT_INTERVAL and scope."""
        if pulse["activityScore"] is None:
            return
        scope = (
            CampusPulseSnapshot.department_id == department_id
            if department_id
            else CampusPulseSnapshot.department_id.is_(None)
        )
        recent = await db.execute(
            select(CampusPulseSnapshot.id).where(
                scope,
                CampusPulseSnapshot.metadata_json == MEASURED_MARKER,
                CampusPulseSnapshot.timestamp > datetime.now() - SNAPSHOT_INTERVAL,
            ).limit(1)
        )
        if recent.first():
            return
        await CampusPulseRepository.create_snapshot(
            db=db,
            activity_score=pulse["activityScore"],
            status=pulse["status"],
            student_score=pulse["students"]["score"] or 0.0,
            faculty_score=pulse["faculty"]["score"] or 0.0,
            room_score=pulse["rooms"]["utilization"] or 0.0,
            event_score=pulse["events"]["score"] or 0.0,
            lab_score=pulse["labs"]["score"] or 0.0,
            active_students=pulse["students"]["active"],
            active_faculty=pulse["faculty"]["active"],
            occupied_rooms=pulse["rooms"]["occupied"],
            active_events=pulse["events"]["active"],
            active_labs=pulse["labs"]["active"],
            department_id=department_id,
            metadata_dict=json.loads(MEASURED_MARKER),
        )

    @staticmethod
    async def get_history(
        db: AsyncSession,
        department_id: int = None,
        timeframe: str = "today",
        limit: int = 288
    ):
        now = datetime.now()
        if timeframe == "7d":
            start_date = now - timedelta(days=7)
        elif timeframe == "30d":
            start_date = now - timedelta(days=30)
        else:  # today
            start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)

        query = select(CampusPulseSnapshot).where(
            CampusPulseSnapshot.timestamp >= start_date,
            CampusPulseSnapshot.metadata_json == MEASURED_MARKER,
        )
        if department_id:
            query = query.where(CampusPulseSnapshot.department_id == department_id)
        else:
            query = query.where(CampusPulseSnapshot.department_id.is_(None))

        # Newest first so the limit keeps the latest points, then back to time order.
        query = query.order_by(CampusPulseSnapshot.timestamp.desc()).limit(limit)
        res = await db.execute(query)
        return list(reversed(res.scalars().all()))

    @staticmethod
    async def get_recent_activities(db: AsyncSession, limit: int = 10):
        query = select(CampusActivity).order_by(CampusActivity.timestamp.desc()).limit(limit)
        res = await db.execute(query)
        return res.scalars().all()
