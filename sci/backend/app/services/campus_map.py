"""
Campus building list (from OpenStreetMap, see scripts/build_campus_from_osm.py) and the
matching of classroom records to those buildings.
"""
import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Set

CAMPUS_FILE = Path(__file__).resolve().parents[1] / "data" / "skcet_campus.json"
_IGNORED_WORDS = {"block", "building", "skcet", "the"}


@lru_cache(maxsize=1)
def campus_buildings() -> List[Dict[str, Any]]:
    return json.loads(CAMPUS_FILE.read_text(encoding="utf-8"))["buildings"]


def normalise(text: Optional[str]) -> str:
    """'C1, C2 Block' -> 'c1c2'; 'ECE BLOCK' -> 'ece'."""
    words = re.findall(r"[a-z0-9]+", (text or "").lower())
    return "".join(w for w in words if w not in _IGNORED_WORDS)


def building_keys(building: Dict[str, Any]) -> Set[str]:
    """Every spelling of a classroom's `building` value that refers to this building."""
    keys = {normalise(building["id"]), normalise(building.get("code"))}
    if building.get("osmName"):
        names = [building["name"], building["osmName"]]
        # "C1, C2 Block" is one outline for two blocks, so "C1 Block" belongs to it as well.
        names += building["osmName"].split(",")
        keys |= {normalise(n) for n in names}
    keys.discard("")
    return keys


def rooms_by_building(rooms: Iterable[Any]) -> Dict[str, List[Any]]:
    """Group classroom rows by map building id. Rooms that match nothing are left out."""
    index: Dict[str, str] = {}
    for b in campus_buildings():
        for key in building_keys(b):
            index.setdefault(key, b["id"])
    grouped: Dict[str, List[Any]] = {}
    for room in rooms:
        building_id = index.get(normalise(room.building))
        if building_id:
            grouped.setdefault(building_id, []).append(room)
    return grouped
