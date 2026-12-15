"""
Build the SKCET campus map data from OpenStreetMap.

Writes the same building list to both sides of the app so they always agree:
  - backend/app/data/skcet_campus.json                         (building ids/names for live occupancy)
  - frontend/src/features/campusPulse/data/skcetGeoData.js     (outlines for the 2D map and 3D view)

Nothing is invented. Names come from OpenStreetMap only:
  1. the building outline's own `name` tag, else
  2. a named OpenStreetMap point that lies inside the outline (e.g. "EEE block"), else
  3. the building is shown as "Unnamed building".
Floors come from `building:levels` when mapped; otherwise they are left empty.

Usage (from sci/backend):
    venv\\Scripts\\python.exe scripts\\build_campus_from_osm.py            # fetch live from Overpass
    venv\\Scripts\\python.exe scripts\\build_campus_from_osm.py --input raw.json
    venv\\Scripts\\python.exe scripts\\build_campus_from_osm.py --save-raw raw.json

Map data (c) OpenStreetMap contributors, available under the Open Database License (ODbL).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

CAMPUS_WAY_ID = 592275141  # "Sri Krishna College of Engineering" (amenity=college)
BBOX = (10.9330, 76.9510, 10.9415, 76.9630)  # south, west, north, east (covers the campus way)
ORIGIN = (10.937800, 76.956000)  # must match frontend utils/geoProjection.js
OVERPASS_MIRRORS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
ATTRIBUTION = "© OpenStreetMap contributors (ODbL)"

ROOT = Path(__file__).resolve().parents[2]
BACKEND_OUT = ROOT / "backend" / "app" / "data" / "skcet_campus.json"
FRONTEND_OUT = ROOT / "frontend" / "src" / "features" / "campusPulse" / "data" / "skcetGeoData.js"

# Words kept upper-case when formatting OSM names for display (formatting only, never renaming).
ACRONYMS = {"skcet", "mba", "mca", "ece", "eee", "cse", "it", "jmr", "c1", "c2", "c3", "c4", "c5", "c6", "a", "b", "c", "d", "e"}
LOWER_WORDS = {"and", "of", "the"}
ROAD_WIDTH_M = {"residential": 6.0, "service": 4.5, "unclassified": 6.0, "tertiary": 7.0, "footway": 2.0, "path": 1.5, "steps": 2.0, "pedestrian": 4.0}


def fetch_raw() -> dict:
    s, w, n, e = BBOX
    query = f"""
[out:json][timeout:90];
(
  way({CAMPUS_WAY_ID});
  way["building"]({s},{w},{n},{e});
  way["highway"]({s},{w},{n},{e});
  way["leisure"]({s},{w},{n},{e});
  node["name"]({s},{w},{n},{e});
  node["barrier"="gate"]({s},{w},{n},{e});
  node["entrance"]({s},{w},{n},{e});
);
out geom tags;
"""
    body = urllib.parse.urlencode({"data": query}).encode()
    last_error = None
    for url in OVERPASS_MIRRORS:
        try:
            req = urllib.request.Request(url, data=body, headers={"User-Agent": "campus-map-builder/1.0"})
            with urllib.request.urlopen(req, timeout=120) as resp:
                text = resp.read().decode("utf-8")
            if text.lstrip().startswith("{"):
                return json.loads(text)
            last_error = f"{url}: non-JSON response"
        except Exception as exc:  # network errors: try the next mirror
            last_error = f"{url}: {exc}"
    raise SystemExit(f"Could not fetch OpenStreetMap data ({last_error}). Retry later or pass --input.")


def point_in_polygon(lat: float, lon: float, poly: list[tuple[float, float]]) -> bool:
    inside = False
    j = len(poly) - 1
    for i in range(len(poly)):
        yi, xi = poly[i]
        yj, xj = poly[j]
        if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def centroid(points: list[tuple[float, float]]) -> tuple[float, float]:
    pts = points[:-1] if len(points) > 2 and points[0] == points[-1] else points
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def display_name(raw: str) -> str:
    """Consistent capitalisation of an OSM name. Wording and spelling are kept exactly."""
    words = []
    for token in re.split(r"(\s+|,|/|-)", raw.strip()):
        if not token or re.fullmatch(r"\s+|,|/|-", token):
            words.append(token)
            continue
        low = token.lower()
        if low in ACRONYMS:
            words.append(token.upper())
        elif low in LOWER_WORDS and words:
            words.append(low)
        elif token != low and token != token.upper():
            words.append(token)  # deliberate mixed case in the source, keep it
        else:
            words.append(low[:1].upper() + low[1:])
    text = "".join(words)
    text = re.sub(r",(?=\S)", ", ", text)
    return re.sub(r"\s+", " ", text)


def archetype(name: str | None, tags: dict) -> str:
    """Rendering category only (colour/shape in 3D), derived from OSM text."""
    text = f"{name or ''} {tags.get('building', '')} {tags.get('amenity', '')}".lower()
    if "hostel" in text:
        return "residential"
    if "food" in text or "cafe" in text or "mess" in text:
        return "amenity"
    if "library" in text:
        return "library"
    if "hall" in text or "convention" in text or "seminar" in text or "stadium" in text:
        return "venue"
    return "academic"


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def r6(v: float) -> float:
    return round(v, 6)


def build(raw: dict) -> tuple[dict, str]:
    elements = raw["elements"]
    campus = next((e for e in elements if e["type"] == "way" and e["id"] == CAMPUS_WAY_ID), None)
    if not campus:
        raise SystemExit(f"Campus outline (way {CAMPUS_WAY_ID}) missing from OSM data.")
    boundary = [(p["lat"], p["lon"]) for p in campus["geometry"]]
    osm_timestamp = raw.get("osm3s", {}).get("timestamp_osm_base")

    named_points = [
        e for e in elements
        if e["type"] == "node"
        and e.get("tags", {}).get("name")
        and "college" not in e["tags"]["name"].lower()  # whole-institution markers, not buildings
        and e["tags"].get("amenity") != "bench"
    ]

    buildings = []
    for e in elements:
        tags = e.get("tags", {})
        if e["type"] != "way" or "building" not in tags or not e.get("geometry"):
            continue
        outline = [(p["lat"], p["lon"]) for p in e["geometry"]]
        clat, clon = centroid(outline)
        if not point_in_polygon(clat, clon, boundary):
            continue

        osm_name, name_source, point_id = tags.get("name"), "osm-way-name", None
        if not osm_name:
            inner = [p for p in named_points if point_in_polygon(p["lat"], p["lon"], outline)]
            if inner:
                osm_name, name_source, point_id = inner[0]["tags"]["name"], "osm-point-inside", inner[0]["id"]
        if not osm_name:
            name_source = "none"

        levels = tags.get("building:levels")
        buildings.append({
            "id": f"osm-{e['id']}",
            "osmId": e["id"],
            "name": display_name(osm_name) if osm_name else "Unnamed building",
            "osmName": osm_name,
            "nameSource": name_source,
            "namePointId": point_id,
            "floors": int(levels) if levels and levels.isdigit() else None,
            "buildingTag": tags.get("building"),
            "archetype": archetype(osm_name, tags),
            "latitude": r6(clat),
            "longitude": r6(clon),
            "footprint": [[r6(a), r6(b)] for a, b in outline],
        })

    # West-to-east, north-to-south so list order matches how the map reads.
    buildings.sort(key=lambda b: (-round(b["latitude"], 3), b["longitude"]))
    unnamed = 0
    for b in buildings:
        if b["nameSource"] == "none":
            unnamed += 1
            b["code"] = f"U{unnamed}"
        else:
            b["code"] = None

    roads = []
    for e in elements:
        tags = e.get("tags", {})
        if e["type"] != "way" or "highway" not in tags or not e.get("geometry"):
            continue
        pts = [(p["lat"], p["lon"]) for p in e["geometry"]]
        if not any(point_in_polygon(a, b, boundary) for a, b in pts):
            continue
        roads.append({
            "id": f"osm-{e['id']}",
            "name": tags.get("name"),
            "highwayType": tags["highway"],
            "widthMeters": ROAD_WIDTH_M.get(tags["highway"], 3.0),
            "points": [[r6(a), r6(b)] for a, b in pts],
        })

    leisure = []
    for e in elements:
        tags = e.get("tags", {})
        if e["type"] != "way" or "leisure" not in tags or not e.get("geometry"):
            continue
        pts = [(p["lat"], p["lon"]) for p in e["geometry"]]
        clat, clon = centroid(pts)
        if not point_in_polygon(clat, clon, boundary):
            continue
        leisure.append({
            "id": f"osm-{e['id']}",
            "name": display_name(tags["name"]) if tags.get("name") else None,
            "osmName": tags.get("name"),
            "leisure": tags["leisure"],
            "latitude": r6(clat),
            "longitude": r6(clon),
            "footprint": [[r6(a), r6(b)] for a, b in pts],
        })

    gates = []
    for e in elements:
        tags = e.get("tags", {})
        if e["type"] == "node" and (tags.get("barrier") == "gate" or "entrance" in tags):
            gates.append({
                "id": f"osm-{e['id']}",
                "name": display_name(tags["name"]) if tags.get("name") else "Gate",
                "latitude": r6(e["lat"]),
                "longitude": r6(e["lon"]),
            })

    used_points = {b["namePointId"] for b in buildings if b["namePointId"]}
    points = [
        {"id": f"osm-{p['id']}", "name": display_name(p["tags"]["name"]), "osmName": p["tags"]["name"],
         "kind": p["tags"].get("amenity") or p["tags"].get("building") or "place",
         "latitude": r6(p["lat"]), "longitude": r6(p["lon"])}
        for p in elements
        if p["type"] == "node" and p.get("tags", {}).get("name") and p["id"] not in used_points
        and "college" not in p["tags"]["name"].lower()
        and point_in_polygon(p["lat"], p["lon"], boundary)
    ]

    sports = next((l for l in leisure if l["leisure"] in ("sports_centre", "stadium")), None)
    meta = {
        "source": "OpenStreetMap",
        "attribution": ATTRIBUTION,
        "osmTimestamp": osm_timestamp,
        "campusWayId": CAMPUS_WAY_ID,
        "campusName": campus.get("tags", {}).get("name"),
        "generator": "backend/scripts/build_campus_from_osm.py",
    }

    backend_json = {
        **meta,
        "buildings": [
            {k: b[k] for k in ("id", "osmId", "code", "name", "osmName", "nameSource", "floors", "archetype", "latitude", "longitude")}
            for b in buildings
        ],
    }

    def js(value) -> str:
        return json.dumps(value, ensure_ascii=False, indent=2)

    frontend_js = f"""/**
 * SKCET campus map data, generated from OpenStreetMap. Do not edit by hand:
 * re-run backend/scripts/build_campus_from_osm.py to refresh it.
 *
 * Names are exactly what OpenStreetMap has (capitalisation normalised). Buildings without a
 * name in OpenStreetMap are shown as "Unnamed building"; floors are null when not mapped.
 * Map data {ATTRIBUTION}. Snapshot: {osm_timestamp}.
 */

export const CAMPUS_META = {js(meta)};

export const SKCET_ORIGIN = {js({"latitude": ORIGIN[0], "longitude": ORIGIN[1]})};

export const CAMPUS_BOUNDARY = {js([[r6(a), r6(b)] for a, b in boundary])};

export const CAMPUS_BUILDINGS_GEO = {js([{k: v for k, v in b.items() if k != "namePointId"} for b in buildings])};

export const CAMPUS_ROADS_GEO = {js(roads)};

export const CAMPUS_LEISURE_GEO = {js(leisure)};

export const CAMPUS_SPORTS_GEO = {js(sports)};

export const CAMPUS_GATES_GEO = {js(gates)};

export const CAMPUS_POINTS_GEO = {js(points)};
"""
    return backend_json, frontend_js


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--input", help="Use a saved Overpass JSON response instead of fetching")
    parser.add_argument("--save-raw", help="Also save the fetched Overpass response to this path")
    args = parser.parse_args()

    raw = json.loads(Path(args.input).read_text(encoding="utf-8")) if args.input else fetch_raw()
    if args.save_raw:
        Path(args.save_raw).write_text(json.dumps(raw), encoding="utf-8")

    backend_json, frontend_js = build(raw)
    BACKEND_OUT.parent.mkdir(parents=True, exist_ok=True)
    BACKEND_OUT.write_text(json.dumps(backend_json, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    FRONTEND_OUT.write_text(frontend_js, encoding="utf-8")

    named = sum(1 for b in backend_json["buildings"] if b["nameSource"] != "none")
    print(f"{len(backend_json['buildings'])} buildings ({named} named), snapshot {backend_json['osmTimestamp']}")
    for b in backend_json["buildings"]:
        print(f"  {b['id']:>16}  {b['name']}  [{b['nameSource']}]  floors={b['floors']}")


if __name__ == "__main__":
    sys.exit(main())
