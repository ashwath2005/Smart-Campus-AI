import React, { useEffect, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import api from '../../services/api/client';
import { Badge, Card, CardContent, EmptyState, ErrorState, Input, PageHeader } from '../../components/ui';

// GET /faculty-locator/search -> [{ id, name, department, staff_room, status,
//   status_details: { current_location, next_class } }]
const locationOf = (f) => f.status_details?.current_location || f.staff_room || 'Staff room not set';

export function FacultyLocatorPage() {
  const [facultyList, setFacultyList] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = () => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .get('/faculty-locator/search')
      .then((res) => active && setFacultyList(Array.isArray(res.data) ? res.data : []))
      .catch((err) => active && setError(err.response?.data?.detail || 'Unable to load faculty locations'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  };

  useEffect(load, []);

  const filtered = facultyList.filter((f) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      (f.name || '').toLowerCase().includes(q) ||
      (f.department || '').toLowerCase().includes(q) ||
      locationOf(f).toLowerCase().includes(q)
    );
  });

  return (
    <div className="scme-page">
      <PageHeader
        title="O(1) Faculty Locator"
        subtitle="Deterministic hardware-free faculty availability and live classroom resolution"
        actions={
          <div style={{ width: 260 }}>
            <Input
              placeholder="Search faculty, dept, or room..."
              icon={<Search size={14} />}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        }
      />

      {loading ? (
        <Card><CardContent>Resolving live faculty positions...</CardContent></Card>
      ) : error ? (
        <ErrorState description={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <Card><EmptyState icon={<Search size={20} />} title="No faculty found" description="Try a different name, department, or room." /></Card>
      ) : (
        <div className="scme-grid-3">
          {filtered.map((f, idx) => {
            const avail = (f.status || '').toLowerCase().includes('available');
            return (
              <Card key={f.id || idx} interactive>
                <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600, fontSize: 14.5 }}>{f.name}</span>
                    <Badge variant={avail ? 'green' : 'amber'} dot>
                      {f.status || (avail ? 'Available' : 'In Class')}
                    </Badge>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {f.department || 'Department'}
                    {f.status_details?.next_class &&
                      ` · next: ${f.status_details.next_class.subject} ${f.status_details.next_class.start_time}`}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-primary)' }}>
                    <MapPin size={14} style={{ color: 'var(--brand-red)' }} />
                    <span>{locationOf(f)}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
