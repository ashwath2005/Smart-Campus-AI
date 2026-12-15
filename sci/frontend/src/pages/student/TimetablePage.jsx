import React, { useEffect, useState } from 'react';
import api from '../../services/api/client';
import { Badge, Card, CardContent, CardHeader, EmptyState, PageHeader, Tabs } from '../../components/ui';
import { Clock } from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function TimetablePage() {
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState([]);
  const [selectedDay, setSelectedDay] = useState('All');

  useEffect(() => {
    let active = true;
    api
      .get('/timetable/my')
      .then((res) => {
        if (!active) return;
        const d = res.data;
        setEntries(Array.isArray(d) ? d : d?.timetable || d?.entries || []);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const visibleDays = selectedDay === 'All' ? DAYS : [selectedDay];

  return (
    <div className="scme-page">
      <PageHeader
        title="Weekly Timetable"
        subtitle="CSP-scheduled clash-free timetable with live room assignments"
        actions={
          <Tabs
            tabs={['All', ...DAYS]}
            activeTab={selectedDay}
            onChange={setSelectedDay}
          />
        }
      />

      {loading ? (
        <Card>
          <CardContent>Loading timetable...</CardContent>
        </Card>
      ) : entries.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={<Clock size={20} />}
              title="No timetable entries"
              description="No schedule has been published for your section yet."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="scme-grid-3">
          {visibleDays.map((day) => {
            const daySlots = entries
              .filter((e) => (e.day || '').toLowerCase() === day.toLowerCase())
              .sort((a, b) => (a.startTime || a.start_time || '').localeCompare(b.startTime || b.start_time || ''));
            return (
              <Card key={day}>
                <CardHeader
                  title={day}
                  action={<Badge variant="default">{daySlots.length} slots</Badge>}
                />
                <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {daySlots.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No classes</div>
                  ) : (
                    daySlots.map((slot, i) => (
                      <div
                        key={slot.id || i}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 8,
                          background: 'var(--bg-muted)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="scme-mono" style={{ fontSize: 11.5, color: 'var(--brand-red)' }}>
                            {(slot.startTime || slot.start_time)?.slice(0, 5)} – {(slot.endTime || slot.end_time)?.slice(0, 5)}
                          </span>
                          {slot.room && slot.room !== 'N/A' && (
                            <Badge variant="blue">{slot.room}</Badge>
                          )}
                        </div>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{slot.subject}</div>
                        {slot.faculty && slot.faculty !== 'N/A' && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {slot.faculty}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
