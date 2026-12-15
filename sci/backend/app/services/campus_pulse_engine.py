from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.user import User, TimetableEntry
from app.models.academic import Classroom
from app.models.event import Event
from app.models.attendance import Attendance
from app.services.campus_map import campus_buildings, rooms_by_building


class CampusPulseEngine:
    """
    Core Intelligence Engine for Campus Pulse.
    Derives real-time activity metrics, historical baselines, anomaly detection,
    location intelligence, 1-3 hour forecasting, and AI insight generation.
    """

    @staticmethod
    def get_baseline_score(day_of_week: str, hour: int) -> float:
        """
        Calculates expected baseline score based on time-of-day and day-of-week.
        Academic days (Mon-Fri) peak between 09:00 and 16:00.
        """
        is_weekend = day_of_week.lower() in ["saturday", "sunday", "sat", "sun"]
        
        if is_weekend:
            if 10 <= hour <= 16:
                return 32.0
            return 15.0
        
        # Weekday curve
        if 8 <= hour < 10:
            return 72.5
        elif 10 <= hour < 13:
            return 84.0
        elif 13 <= hour < 14:
            return 60.0  # Lunch hour
        elif 14 <= hour < 17:
            return 78.0
        elif 17 <= hour < 20:
            return 45.0
        else:
            return 18.0

    @staticmethod
    def is_lab(room: Classroom) -> bool:
        return bool(room.is_lab) or (room.room_type or "").upper() == "LAB"

    @staticmethod
    async def running_classes(db: AsyncSession, now: datetime, department_id: Optional[int] = None) -> List[TimetableEntry]:
        """Timetable entries in progress right now."""
        query = select(TimetableEntry).where(
            TimetableEntry.day.ilike(now.strftime("%A")),
            TimetableEntry.start_time <= now.time(),
            TimetableEntry.end_time > now.time(),
        )
        if department_id:
            query = query.where(TimetableEntry.department_id == department_id)
        return list((await db.execute(query)).scalars().all())

    @staticmethod
    async def active_rooms(db: AsyncSession) -> List[Classroom]:
        return list((await db.execute(select(Classroom).where(Classroom.active == True))).scalars().all())

    @staticmethod
    async def compute_current_pulse(db: AsyncSession, department_id: Optional[int] = None) -> Dict[str, Any]:
        """
        Campus activity from recorded data only: the timetable, the classroom list and today's
        attendance. Anything with nothing to measure against is None, never an assumed value.
        """
        now = datetime.now()

        user_res = await db.execute(select(User.role, func.count(User.id)).group_by(User.role))
        user_counts = dict(user_res.all())
        total_students = user_counts.get("student", 0)
        total_faculty = user_counts.get("faculty", 0)

        classes = await CampusPulseEngine.running_classes(db, now, department_id)
        rooms = await CampusPulseEngine.active_rooms(db)
        labs = [r for r in rooms if CampusPulseEngine.is_lab(r)]
        in_use = {c.classroom_id for c in classes if c.classroom_id}
        occupied = sum(1 for r in rooms if r.id in in_use)
        active_labs = sum(1 for r in labs if r.id in in_use)
        linked = sum(len(group) for group in rooms_by_building(rooms).values())

        # People: students marked present today, and the distinct lecturers teaching now.
        students_present = (await db.execute(
            select(func.count(func.distinct(Attendance.student_id))).where(
                Attendance.date == now.date(), Attendance.status == "present"
            )
        )).scalar() or 0
        teaching = {c.faculty_id or c.faculty for c in classes if c.faculty_id or c.faculty}
        active_faculty = min(len(teaching), total_faculty)
        active_events = (await db.execute(
            select(func.count(Event.id)).where(Event.event_date == now.date())
        )).scalar() or 0

        def pct(part: int, whole: int) -> Optional[float]:
            return round(min(100.0, part / whole * 100.0), 1) if whole else None

        scores = {
            "students": pct(students_present, total_students),
            "faculty": pct(active_faculty, total_faculty),
            "rooms": pct(occupied, len(rooms)),
            "labs": pct(active_labs, len(labs)),
        }
        # Weighted mean over the parts that can be measured.
        weights = {"students": 0.35, "faculty": 0.2, "rooms": 0.3, "labs": 0.15}
        measured = {k: v for k, v in scores.items() if v is not None}
        score = None
        if measured:
            score = round(sum(v * weights[k] for k, v in measured.items()) / sum(weights[k] for k in measured), 1)

        if score is None:
            status = "NO_DATA"
        elif score >= 85:
            status = "VERY HIGH"
        elif score >= 70:
            status = "HIGH"
        elif score >= 40:
            status = "NORMAL"
        else:
            status = "LOW"

        baseline = CampusPulseEngine.get_baseline_score(now.strftime("%A"), now.hour)
        variance = round((score - baseline) / baseline * 100.0, 1) if score is not None else None
        if variance is None:
            anomaly = "NO_DATA"
        elif abs(variance) > 30:
            anomaly = "CRITICAL ANOMALY"
        elif abs(variance) > 20:
            anomaly = "HIGH ANOMALY"
        elif abs(variance) > 10:
            anomaly = "UNUSUAL"
        else:
            anomaly = "NORMAL"

        return {
            "activityScore": score,
            "status": status,
            "baseline": round(baseline, 1),
            "changeFromBaseline": variance,
            "anomalyStatus": anomaly,
            "timestamp": now.isoformat(),
            "classes": {"active": len(classes)},
            "students": {"active": students_present, "total": total_students, "score": scores["students"]},
            "faculty": {"active": active_faculty, "total": total_faculty, "score": scores["faculty"]},
            "rooms": {
                "occupied": occupied,
                "total": len(rooms),
                "utilization": scores["rooms"],
                "linkedToMap": linked,
            },
            "events": {"active": active_events, "score": None},
            "labs": {"active": active_labs, "total": len(labs), "score": scores["labs"]},
        }

    @staticmethod
    async def compute_location_pulse(db: AsyncSession) -> List[Dict[str, Any]]:
        """
        One row per mapped campus building. Occupancy is the share of the building's classrooms
        with a class in progress; buildings with no linked classrooms report NO_DATA.
        """
        rooms = await CampusPulseEngine.active_rooms(db)
        classes = await CampusPulseEngine.running_classes(db, datetime.now())
        return CampusPulseEngine.building_rows(rooms, classes)

    @staticmethod
    def building_rows(rooms: List[Classroom], classes: List[TimetableEntry]) -> List[Dict[str, Any]]:
        grouped = rooms_by_building(rooms)
        in_use = {c.classroom_id for c in classes if c.classroom_id}
        rows = []
        for b in campus_buildings():
            own = grouped.get(b["id"], [])
            own_ids = {r.id for r in own}
            busy = [r for r in own if r.id in in_use]
            score = round(len(busy) / len(own) * 100.0, 1) if own else None
            rows.append({
                "id": b["id"],
                "name": b["name"],
                "activityScore": score,
                "status": "NO_DATA" if score is None else "HIGH" if score >= 75 else "NORMAL" if score >= 45 else "LOW",
                "occupiedRooms": len(busy),
                "totalRooms": len(own),
                "activeClasses": sum(1 for c in classes if c.classroom_id in own_ids),
                "activeLabs": sum(1 for r in busy if CampusPulseEngine.is_lab(r)),
                "capacity": sum(r.capacity or 0 for r in own) if own else None,
            })
        return rows

    @staticmethod
    async def investigate_building(db: AsyncSession, building_id: str) -> Optional[Dict[str, Any]]:
        """Rooms of one building and the classes running in them now. None for an unknown id."""
        rooms = await CampusPulseEngine.active_rooms(db)
        classes = await CampusPulseEngine.running_classes(db, datetime.now())
        block = next((r for r in CampusPulseEngine.building_rows(rooms, classes) if r["id"] == building_id), None)
        if not block:
            return None

        own = {r.id: r for r in rooms_by_building(rooms).get(building_id, [])}
        running = [c for c in classes if c.classroom_id in own]
        in_use = {c.classroom_id for c in running}
        return {
            "block": block,
            "rooms": [
                {
                    "id": r.id,
                    "room": r.room_number,
                    "floor": r.floor,
                    "capacity": r.capacity,
                    "isLab": CampusPulseEngine.is_lab(r),
                    "inUse": r.id in in_use,
                }
                for r in sorted(own.values(), key=lambda r: r.room_number)
            ],
            "activeClasses": [
                {
                    "subject": c.subject,
                    "faculty": c.faculty,
                    "room": own[c.classroom_id].room_number,
                    "section": c.section,
                    "startTime": c.start_time.strftime("%H:%M"),
                    "endTime": c.end_time.strftime("%H:%M"),
                }
                for c in running
            ],
        }

    @staticmethod
    async def compute_forecast(db: AsyncSession) -> List[Dict[str, Any]]:
        """Classes and rooms already on the timetable at the same minute of the next 3 hours."""
        now = datetime.now()
        room_ids = {r.id for r in await CampusPulseEngine.active_rooms(db)}
        forecasts = []
        for offset in range(1, 4):
            at = now + timedelta(hours=offset)
            classes = await CampusPulseEngine.running_classes(db, at)
            booked = room_ids & {c.classroom_id for c in classes if c.classroom_id}
            forecasts.append({
                "time": at.strftime("%H:%M"),
                "hourOffset": offset,
                "scheduledClasses": len(classes),
                "scheduledRooms": len(booked),
                "predictedScore": round(len(booked) / len(room_ids) * 100.0, 1) if room_ids else None,
            })
        return forecasts

    @staticmethod
    async def generate_ai_insight(pulse_data: Dict[str, Any], block_data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Plain-language summary built from the measured numbers.
        """
        score = pulse_data.get("activityScore")
        rooms = pulse_data.get("rooms", {})
        classes = pulse_data.get("classes", {}).get("active", 0)
        labs = pulse_data.get("labs", {}).get("active", 0)
        events = pulse_data.get("events", {}).get("active", 0)

        if score is None:
            summary = "There is not enough recorded data to measure campus activity yet."
        else:
            summary = f"Campus activity is currently {pulse_data.get('status')} ({score}%)."

        measured = [b for b in block_data if b["activityScore"] is not None]
        busiest = max(measured, key=lambda b: b["activityScore"]) if measured else None
        if busiest and busiest["activityScore"] > 0:
            summary += f" {busiest['name']} is the busiest building, with {busiest['occupiedRooms']} of {busiest['totalRooms']} rooms in use."

        actions = []
        unlinked = rooms.get("total", 0) - rooms.get("linkedToMap", 0)
        if unlinked:
            actions.append(f"Link {unlinked} classroom(s) to a mapped building to see their occupancy on the map")

        return {
            "summary": summary,
            "primaryFactors": [
                f"{classes} classes in progress",
                f"{rooms.get('occupied', 0)} of {rooms.get('total', 0)} classrooms in use",
                f"{labs} labs in use",
                f"{events} events today",
            ],
            "recommendedActions": actions,
            "aiGenerated": False,
        }
