"""Campus Pulse reports only real map buildings and measured occupancy."""
from types import SimpleNamespace

from app.services.campus_map import campus_buildings, rooms_by_building
from app.services.campus_pulse_engine import CampusPulseEngine


def room(id, building, is_lab=False):
    return SimpleNamespace(id=id, building=building, is_lab=is_lab, room_type="THEORY", capacity=60)


def by_name(rows, name):
    return next(r for r in rows if r["name"] == name)


def test_no_linked_rooms_is_no_data_not_a_guess():
    rows = CampusPulseEngine.building_rows([room(1, "CS Block")], [SimpleNamespace(classroom_id=1)])
    assert len(rows) == len(campus_buildings())
    assert {r["status"] for r in rows} == {"NO_DATA"}
    assert all(r["activityScore"] is None for r in rows)


def test_occupancy_is_share_of_rooms_in_use():
    rooms = [room(1, "ece block"), room(2, "ECE"), room(3, "C6", is_lab=True)]
    rows = CampusPulseEngine.building_rows(rooms, [SimpleNamespace(classroom_id=1), SimpleNamespace(classroom_id=3)])
    ece, c6 = by_name(rows, "ECE Block"), by_name(rows, "C6")
    assert (ece["activityScore"], ece["occupiedRooms"], ece["totalRooms"]) == (50.0, 1, 2)
    assert (c6["activityScore"], c6["activeLabs"]) == (100.0, 1)


def test_shared_outline_and_unnamed_buildings():
    grouped = rooms_by_building([room(1, "C1 Block"), room(2, "C1, C2 Block"), room(3, "Unnamed building"), room(4, "U1")])
    names = {b["id"]: b["name"] for b in campus_buildings()}
    assert {names[k]: [r.id for r in v] for k, v in grouped.items()} == {"C1, C2 Block": [1, 2], "Unnamed building": [4]}
