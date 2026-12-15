import React, { useEffect, useState } from 'react';
import { CalendarDays, Megaphone } from 'lucide-react';
import api from '../../services/api/client';
import { Badge, Card, CardContent, CardHeader, EmptyState, PageHeader, Tabs } from '../../components/ui';

export function EventsCalendarPage({ defaultTab = 'events' }) {
  const [tab, setTab] = useState(defaultTab);
  const [events, setEvents] = useState([]);
  const [calendar, setCalendar] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [eRes, cRes, aRes] = await Promise.allSettled([
        api.get('/events'),
        api.get('/students/academic-calendar'),
        api.get('/announcements'),
      ]);
      if (!active) return;
      if (eRes.status === 'fulfilled') setEvents(Array.isArray(eRes.value.data) ? eRes.value.data : eRes.value.data?.events || []);
      if (cRes.status === 'fulfilled') setCalendar(Array.isArray(cRes.value.data) ? cRes.value.data : cRes.value.data?.events || []);
      if (aRes.status === 'fulfilled') setAnnouncements(Array.isArray(aRes.value.data) ? aRes.value.data : aRes.value.data?.announcements || []);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="scme-page">
      <PageHeader
        title="Events, Calendar & Announcements"
        subtitle="Institutional schedule, campus events, and official notices"
        actions={
          <Tabs
            tabs={[
              { id: 'events', label: 'Events' },
              { id: 'calendar', label: 'Academic Calendar' },
              { id: 'announcements', label: 'Announcements' },
            ]}
            activeTab={tab}
            onChange={setTab}
          />
        }
      />

      {loading ? (
        <Card><CardContent>Loading schedule...</CardContent></Card>
      ) : tab === 'events' ? (
        events.length === 0 ? (
          <Card><CardContent><EmptyState icon={<CalendarDays size={20} />} title="No upcoming events" /></CardContent></Card>
        ) : (
          <div className="scme-grid-3">
            {events.map((ev) => (
              <Card key={ev.id} interactive>
                <CardHeader
                  title={ev.title}
                  description={ev.event_date?.slice(0, 10) || ev.date || 'TBA'}
                  action={<Badge variant="blue">{ev.category || 'Event'}</Badge>}
                />
                <CardContent style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  {ev.description || 'Campus event.'}
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : tab === 'calendar' ? (
        <div className="scme-grid-3">
          {calendar.map((c, idx) => (
            <Card key={c.id || idx}>
              <CardHeader title={c.title || c.event_name} description={c.date?.slice(0, 10) || c.start_date} />
              <CardContent style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {c.description || c.type || 'Academic milestone'}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {announcements.map((a) => (
            <Card key={a.id}>
              <CardHeader
                title={a.title}
                description={a.created_at?.slice(0, 10) || ''}
                action={
                  <Badge variant={a.priority === 'urgent' || a.is_emergency ? 'red' : 'default'}>
                    <Megaphone size={11} /> {a.priority || 'Notice'}
                  </Badge>
                }
              />
              <CardContent style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                {a.content || a.message}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
