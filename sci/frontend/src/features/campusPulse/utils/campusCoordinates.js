/**
 * Campus buildings prepared for the 2D map and the 3D scene.
 * All positions, outlines and names come from OpenStreetMap (data/skcetGeoData.js).
 */
import { CAMPUS_BUILDINGS_GEO, CAMPUS_BOUNDARY, CAMPUS_SPORTS_GEO } from '../data/skcetGeoData';
import { geoToLocal, polygonToThreeShape } from './geoProjection';

// Height used in 3D when OpenStreetMap has no floor count. Drawing only, never shown as a fact.
const DRAWN_FLOORS = 3;
const FLOOR_HEIGHT = 1.1;

export const CAMPUS_BUILDINGS = CAMPUS_BUILDINGS_GEO.map((bldg) => {
  const { shape, center, localPoints } = polygonToThreeShape(bldg.footprint);
  const drawnFloors = bldg.floors || DRAWN_FLOORS;
  return {
    ...bldg,
    position: [center[0], 0, center[1]],
    drawnFloors,
    height: drawnFloors * FLOOR_HEIGHT,
    shape,
    localPoints,
  };
});

/** Extent of the campus outline in local units. */
export const CAMPUS_BOUNDS = (() => {
  const pts = CAMPUS_BOUNDARY.map(([lat, lon]) => geoToLocal(lat, lon));
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  return {
    minX, maxX, minZ, maxZ,
    width: maxX - minX,
    depth: maxZ - minZ,
    center: [(minX + maxX) / 2, (minZ + maxZ) / 2],
  };
})();

const at = (geo) => {
  const [x, z] = geoToLocal(geo.latitude, geo.longitude);
  return [x, 0, z];
};
const building = (osmId) => CAMPUS_BUILDINGS.find((b) => b.osmId === osmId);

// `span` is how many local units across should fit in the view.
const preset = (id, geo, span) => geo && { id, name: geo.name, target: at(geo), span };

export const CAMERA_PRESETS = [
  {
    id: 'overview',
    name: 'Whole Campus',
    target: [CAMPUS_BOUNDS.center[0], 0, CAMPUS_BOUNDS.center[1]],
    span: CAMPUS_BOUNDS.width * 1.3,
  },
  preset('library', building(571426542), 70),
  preset('c1c2', building(93419160), 80),
  preset('stadium', CAMPUS_SPORTS_GEO, 110),
].filter(Boolean);

export const OCCUPANCY_LEVELS = [
  { id: 'low', label: 'Low (under 45%)', color: '#10B981' },
  { id: 'moderate', label: 'Moderate (45–74%)', color: '#F59E0B' },
  { id: 'high', label: 'High (75% or more)', color: '#EF4444' },
  { id: 'none', label: 'No room data', color: '#71717A' },
];

/** Level for an occupancy percentage; null/undefined means nothing is recorded. */
export function occupancyLevel(pct) {
  const id = pct == null ? 'none' : pct >= 75 ? 'high' : pct >= 45 ? 'moderate' : 'low';
  return OCCUPANCY_LEVELS.find((l) => l.id === id);
}
