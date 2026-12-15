import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { CAMPUS_BOUNDARY, CAMPUS_LEISURE_GEO, CAMPUS_POINTS_GEO, CAMPUS_ROADS_GEO } from '../data/skcetGeoData';
import { CAMPUS_BOUNDS, CAMPUS_BUILDINGS, occupancyLevel } from '../utils/campusCoordinates';
import { METERS_PER_UNIT, geoToLocal } from '../utils/geoProjection';

const PAD = 6;
const MAX_ZOOM = 8;
const toPath = (points, close) =>
  points
    .map(([lat, lon], i) => {
      const [x, y] = geoToLocal(lat, lon);
      return `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join('') + (close ? 'Z' : '');

// Outlines never change, so the path strings are built once.
const BOUNDARY_PATH = toPath(CAMPUS_BOUNDARY, true);
const ROADS = CAMPUS_ROADS_GEO.map((r) => ({ id: r.id, d: toPath(r.points), width: r.widthMeters / METERS_PER_UNIT }));
const AREAS = CAMPUS_LEISURE_GEO.map((a) => ({ id: a.id, name: a.name, d: toPath(a.footprint, true), at: geoToLocal(a.latitude, a.longitude) }));
const extent = (values) => Math.max(...values) - Math.min(...values);
// Largest first, so when labels compete for space the bigger building keeps its name.
const BUILDINGS = CAMPUS_BUILDINGS.map((b) => ({
  ...b,
  d: toPath(b.footprint, true),
  at: [b.position[0], b.position[2]],
  size: extent(b.localPoints.map((p) => p[0])) * extent(b.localPoints.map((p) => p[1])),
})).sort((a, b) => b.size - a.size);
const POINTS = CAMPUS_POINTS_GEO.map((p) => ({ ...p, at: geoToLocal(p.latitude, p.longitude) }));

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Places labels in order and drops any that would overlap one already placed. */
function placeLabels(candidates, fontPx) {
  const placed = [];
  candidates.forEach((c) => {
    const w = c.text.length * fontPx * 0.56 + 8;
    const h = fontPx + 5;
    const box = { l: c.x - w / 2, r: c.x + w / 2, t: c.y - h / 2, b: c.y + h / 2 };
    if (placed.some((p) => box.l < p.r && box.r > p.l && box.t < p.b && box.b > p.t)) return;
    placed.push({ ...c, ...box });
  });
  return placed;
}

/** Flat campus plan, north up. Buildings are coloured by live room occupancy. */
export function CampusMap2D({ occupancyById = {}, selectedBuilding, onSelectBuilding }) {
  const boxRef = useRef(null);
  const drag = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState(CAMPUS_BOUNDS.center);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ w: width, h: height });
    });
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);

  // Selecting a building (here or in the list) brings it into the middle once zoomed in.
  useEffect(() => {
    if (selectedBuilding) setCenter([selectedBuilding.position[0], selectedBuilding.position[2]]);
  }, [selectedBuilding]);

  const ready = size.w > 0 && size.h > 0;
  const fit = ready ? Math.min(size.w / (CAMPUS_BOUNDS.width + PAD * 2), size.h / (CAMPUS_BOUNDS.depth + PAD * 2)) : 1;
  const scale = fit * zoom;
  const [cx, cy] = zoom === 1 ? CAMPUS_BOUNDS.center : center;
  const toPx = ([x, y]) => [(x - cx) * scale + size.w / 2, (y - cy) * scale + size.h / 2];

  const labels = useMemo(() => {
    if (!ready) return [];
    const font = size.w < 480 ? 10 : 11;
    const onMap = (item, priority, kind) => {
      const [x, y] = toPx(item.at);
      return { id: item.id, text: item.name, x, y, priority, kind };
    };
    const list = [
      ...BUILDINGS.filter((b) => b.nameSource !== 'none' || b.id === selectedBuilding?.id).map((b) =>
        onMap(b, b.id === selectedBuilding?.id ? 0 : 1, 'building')
      ),
      ...AREAS.filter((a) => a.name).map((a) => onMap(a, 2, 'area')),
      ...POINTS.map((p) => onMap(p, 3, 'point')),
    ]
      .filter((l) => l.x > 0 && l.x < size.w && l.y > 0 && l.y < size.h)
      .sort((a, b) => a.priority - b.priority);
    return placeLabels(list, font).map((l) => ({ ...l, font }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, size.w, size.h, scale, cx, cy, selectedBuilding]);

  const changeZoom = (factor) => {
    if (zoom === 1) setCenter(selectedBuilding ? [selectedBuilding.position[0], selectedBuilding.position[2]] : CAMPUS_BOUNDS.center);
    setZoom((z) => clamp(z * factor, 1, MAX_ZOOM));
  };

  const onPointerDown = (e) => {
    if (zoom > 1) drag.current = { x: e.clientX, y: e.clientY, center, moved: false };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    setCenter([
      clamp(d.center[0] - dx / scale, CAMPUS_BOUNDS.minX, CAMPUS_BOUNDS.maxX),
      clamp(d.center[1] - dy / scale, CAMPUS_BOUNDS.minZ, CAMPUS_BOUNDS.maxZ),
    ]);
  };
  // The click that ends a drag must not select or clear a building.
  const wasDrag = () => {
    const moved = Boolean(drag.current?.moved);
    drag.current = null;
    return moved;
  };
  const endDrag = () => {
    if (drag.current && !drag.current.moved) drag.current = null;
  };

  return (
    <div className="cm-map" ref={boxRef}>
      <svg
        width={size.w}
        height={size.h}
        role="group"
        aria-label="Campus map, north up"
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y', cursor: zoom > 1 ? 'grab' : 'default' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={() => { drag.current = null; }}
        onClick={() => { if (!wasDrag()) onSelectBuilding(null); }}
      >
        {ready && (
          <>
            <g transform={`translate(${size.w / 2} ${size.h / 2}) scale(${scale}) translate(${-cx} ${-cy})`}>
              <path d={BOUNDARY_PATH} className="cm-boundary" />
              {AREAS.map((a) => <path key={a.id} d={a.d} className="cm-area" />)}
              {ROADS.map((r) => <path key={r.id} d={r.d} className="cm-road" style={{ strokeWidth: r.width }} />)}
              {BUILDINGS.map((b) => {
                const pct = occupancyById[b.id] ?? null;
                const selected = selectedBuilding?.id === b.id;
                return (
                  <path
                    key={b.id}
                    d={b.d}
                    className={`cm-building ${selected ? 'cm-building--selected' : ''}`}
                    style={{ fill: occupancyLevel(pct).color }}
                    role="button"
                    tabIndex={0}
                    aria-pressed={selected}
                    aria-label={`${b.name}${b.code ? ` ${b.code}` : ''}, ${pct == null ? 'no room data' : `${pct}% of rooms in use`}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!wasDrag()) onSelectBuilding(b);
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault();
                      onSelectBuilding(b);
                    }}
                  />
                );
              })}
            </g>
            <g aria-hidden="true" className="cm-labels">
              {labels.map((l) => (
                <text key={l.id} x={l.x} y={l.y} fontSize={l.font} className={`cm-label cm-label--${l.kind}`}>
                  {l.text}
                </text>
              ))}
            </g>
          </>
        )}
      </svg>

      <div className="cm-north" aria-hidden="true"><span>N</span>↑</div>
      <div className="cm-controls">
        <button type="button" aria-label="Zoom in" disabled={zoom >= MAX_ZOOM} onClick={() => changeZoom(1.6)}><Plus size={16} /></button>
        <button type="button" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => changeZoom(1 / 1.6)}><Minus size={16} /></button>
        <button type="button" aria-label="Show whole campus" disabled={zoom === 1} onClick={() => setZoom(1)}><Maximize2 size={14} /></button>
      </div>
    </div>
  );
}

export default CampusMap2D;
