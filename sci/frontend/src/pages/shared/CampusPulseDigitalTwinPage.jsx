import React, { Suspense, lazy, useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, BookOpen, Building2, DoorOpen, Pause, Play } from 'lucide-react';
import { CampusMap2D } from '../../features/campusPulse/components/CampusMap2D';
import { CAMPUS_META } from '../../features/campusPulse/data/skcetGeoData';
import { CAMERA_PRESETS, CAMPUS_BUILDINGS, OCCUPANCY_LEVELS, occupancyLevel } from '../../features/campusPulse/utils/campusCoordinates';
import { useBuildingDetails, useCampusPulse } from '../../features/campusPulse/hooks/useCampusPulse';
import { useAuth } from '../../context/AuthContext';
import { Badge, Button, Card, CardContent, CardHeader, EmptyState, ErrorState, MetricCard, PageHeader, Tabs } from '../../components/ui';
import '../../features/campusPulse/styles/campusMap.css';

// The 3D engine is large, so it loads only when someone opens the 3D view.
const CampusScene = lazy(() => import('../../features/campusPulse/components/CampusScene'));

const VIEWS = [
  { id: 'map', label: 'Map' },
  { id: '3d', label: '3D' },
];
const NAMED_COUNT = CAMPUS_BUILDINGS.filter((b) => b.nameSource !== 'none').length;
const BUILDINGS_BY_NAME = [...CAMPUS_BUILDINGS].sort(
  (a, b) => (a.nameSource === 'none') - (b.nameSource === 'none') || a.name.localeCompare(b.name, undefined, { numeric: true })
);
const buildingTitle = (b) => (b.code ? `${b.name} ${b.code}` : b.name);
const percent = (v) => (v == null ? '—' : `${v}%`);

function Fact({ label, children }) {
  return (
    <div className="cm-fact">
      <span>{label}</span>
      <strong>{children}</strong>
    </div>
  );
}

function BuildingInspector({ building, location, onClear }) {
  const { details, error } = useBuildingDetails(building?.id);

  if (!building) {
    return (
      <Card>
        <CardHeader title="Building details" />
        <CardContent style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          Select a building on the map or in the list to see its rooms and current classes.
        </CardContent>
      </Card>
    );
  }

  const pct = location?.activityScore ?? null;
  const rooms = details?.rooms || [];
  const classes = details?.activeClasses || [];
  return (
    <Card>
      <CardHeader
        title={buildingTitle(building)}
        action={<Badge variant={{ high: 'red', moderate: 'amber', low: 'green' }[occupancyLevel(pct).id] || 'default'}>{pct == null ? 'No room data' : `${pct}% in use`}</Badge>}
      />
      <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Fact label="Floors">{building.floors || 'Not recorded'}</Fact>
        <Fact label="Classrooms in use">{location?.totalRooms ? `${location.occupiedRooms} of ${location.totalRooms}` : 'None linked'}</Fact>
        {building.nameSource === 'none' && (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>OpenStreetMap has this building's outline but not its name.</div>
        )}
        {error && <div role="alert" style={{ fontSize: 12.5, color: 'var(--brand-red)' }}>Room details could not be loaded.</div>}
        {rooms.length > 0 && <Fact label="Rooms">{rooms.map((r) => r.room).join(', ')}</Fact>}
        {rooms.length > 0 && classes.length === 0 && (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No classes running right now.</div>
        )}
        {classes.map((c, i) => (
          <div key={i} style={{ fontSize: 12.5, padding: '8px 10px', borderRadius: 8, background: 'var(--bg-muted)' }}>
            <strong>{c.subject}</strong>
            <div style={{ color: 'var(--text-secondary)' }}>
              {[c.room, c.section && `Section ${c.section}`, c.faculty, `${c.startTime}–${c.endTime}`].filter(Boolean).join(' · ')}
            </div>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={onClear}>Clear selection</Button>
      </CardContent>
    </Card>
  );
}

export function CampusPulseDigitalTwinPage() {
  const { user } = useAuth();
  const { pulse, history, locations, loading, error, refresh } = useCampusPulse();
  const [view, setView] = useState('map');
  const [preset, setPreset] = useState('overview');
  const [selected, setSelected] = useState(null);
  const [orbiting, setOrbiting] = useState(false);

  const locationById = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l])), [locations]);
  const occupancyById = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.activityScore])), [locations]);

  const rooms = pulse?.rooms;
  const unlinked = rooms ? rooms.total - rooms.linkedToMap : 0;
  const canLinkRooms = ['admin', 'hod'].includes(user?.role);

  return (
    <div className="scme-page">
      <PageHeader
        title="Campus Pulse"
        subtitle="Live classroom activity on the SKCET campus map"
        actions={<Tabs tabs={VIEWS} activeTab={view} onChange={setView} />}
      />

      {error && <ErrorState title="Live data unavailable" description={error} onRetry={refresh} />}

      <div className="scme-grid-4">
        <MetricCard
          label="Campus Activity"
          value={percent(pulse?.activityScore)}
          tone="red"
          icon={<Activity size={16} />}
          sub="From attendance, classes and rooms"
        />
        <MetricCard
          label="Classes Now"
          value={pulse?.classes?.active ?? '—'}
          tone="blue"
          icon={<BookOpen size={16} />}
          sub="On the timetable right now"
        />
        <MetricCard
          label="Classrooms in Use"
          value={rooms ? `${rooms.occupied} / ${rooms.total}` : '—'}
          tone="green"
          icon={<DoorOpen size={16} />}
          sub="Registered classrooms"
        />
        <MetricCard
          label="Buildings Mapped"
          value={CAMPUS_BUILDINGS.length}
          tone="amber"
          icon={<Building2 size={16} />}
          sub={`${NAMED_COUNT} named in OpenStreetMap`}
        />
      </div>

      <div className="scme-grid-main">
        <Card style={{ overflow: 'hidden', minWidth: 0, alignSelf: 'start' }}>
          <CardHeader
            className="cm-view-header"
            title={view === 'map' ? 'Campus Map' : '3D Campus'}
            description={view === 'map' ? 'Select a building; zoom in to drag the map' : 'Drag to turn, scroll to zoom. Heights are illustrative where floors are not recorded.'}
            action={
              view === '3d' && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {CAMERA_PRESETS.map((p) => (
                    <Button
                      key={p.id}
                      size="sm"
                      variant={preset === p.id && !selected ? 'primary' : 'outline'}
                      onClick={() => { setSelected(null); setPreset(p.id); }}
                    >
                      {p.name}
                    </Button>
                  ))}
                  <Button size="sm" variant="outline" icon={orbiting ? <Pause size={14} /> : <Play size={14} />} onClick={() => setOrbiting((v) => !v)}>
                    {orbiting ? 'Stop rotating' : 'Rotate'}
                  </Button>
                </div>
              )
            }
          />
          <div className="cm-viewport">
            {view === 'map' ? (
              <CampusMap2D occupancyById={occupancyById} selectedBuilding={selected} onSelectBuilding={setSelected} />
            ) : (
              <Suspense fallback={<div className="scme-skeleton" style={{ width: '100%', height: '100%' }} />}>
                <CampusScene
                  view={preset}
                  occupancyById={occupancyById}
                  selectedBuilding={selected}
                  isOrbiting={orbiting}
                  onSelectBuilding={setSelected}
                />
              </Suspense>
            )}
          </div>
          <div className="cm-legend">
            {OCCUPANCY_LEVELS.map((l) => (
              <span key={l.id} className="cm-legend-item">
                <span className="dt-status-dot" style={{ background: l.color }} />
                {l.label}
              </span>
            ))}
            <a className="touch-link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{CAMPUS_META.attribution}</a>
          </div>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <BuildingInspector building={selected} location={selected && locationById[selected.id]} onClear={() => setSelected(null)} />
          {canLinkRooms && unlinked > 0 && (
            <Card>
              <CardContent style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Classrooms not linked to the map: {unlinked} of {rooms.total}. A classroom shows up when its
                building matches a name in the list below, for example “ECE Block”.
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader title={`Buildings (${CAMPUS_BUILDINGS.length})`} />
            <CardContent>
              <div className="cm-list">
                {BUILDINGS_BY_NAME.map((b) => (
                  <button key={b.id} type="button" aria-pressed={selected?.id === b.id} onClick={() => setSelected(b)}>
                    <span>{buildingTitle(b)}</span>
                    <span className="dt-status-dot" style={{ background: occupancyLevel(occupancyById[b.id]).color }} />
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader title="Activity Today" description="Measured activity against the usual level assumed for the time of day" />
        <CardContent>
          {history.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={history} margin={{ left: -16, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                <XAxis dataKey="time" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} minTickGap={24} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <Tooltip contentStyle={{ background: 'var(--bg-surface)', border: '1px solid var(--border-default)', borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" name="Activity" dataKey="score" unit="%" stroke="var(--brand-red)" fill="var(--brand-red-soft)" dot={history.length === 1} />
                <Area type="monotone" name="Assumed usual level" dataKey="baseline" unit="%" stroke="var(--text-muted)" strokeDasharray="4 4" fill="none" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            !loading && <EmptyState title="No activity recorded today" description="Points appear here as the campus is measured through the day." />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
