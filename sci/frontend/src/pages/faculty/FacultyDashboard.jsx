import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, CheckSquare, FileText, MapPin, Sparkles, Users } from 'lucide-react';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { ROUTES } from '../../constants/routes';
import { Badge, Button, Card, CardContent, CardHeader, EmptyState, MetricCard, PageHeader } from '../../components/ui';

export function FacultyDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [todaySlots, setTodaySlots] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [ttRes, asgRes, liRes] = await Promise.allSettled([
        api.get('/timetable/today'),
        api.get('/assignments'),
        api.get('/learning-intelligence/faculty-analytics'),
      ]);
      if (!active) return;
      if (ttRes.status === 'fulfilled') {
        const d = ttRes.value.data;
        setTodaySlots(Array.isArray(d) ? d : d?.slots || d?.timetable || []);
      }
      if (asgRes.status === 'fulfilled') {
        const d = asgRes.value.data;
        setAssignments(Array.isArray(d) ? d : d?.assignments || []);
      }
      if (liRes.status === 'fulfilled') setAnalytics(liRes.value.data);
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
        hero
        accent={user?.name || 'Faculty'}
        title={`Faculty Workspace · ${user?.name || 'Faculty'}`}
        subtitle={`${user?.department || 'CSE'} · Teaching schedule, attendance & class intelligence`}
        actions={
          <>
            <Button variant="outline" size="sm" icon={<CheckSquare size={14} />} onClick={() => navigate(ROUTES.FACULTY_MARK_ATTENDANCE)}>
              Mark Attendance
            </Button>
            <Button size="sm" icon={<Sparkles size={14} />} onClick={() => navigate(ROUTES.AI_ASSISTANT)}>
              AI Copilot
            </Button>
          </>
        }
      />

      <div className="scme-grid-4">
        <MetricCard label="Today's Classes" value={loading ? '—' : todaySlots.length} tone="red" icon={<Clock size={16} />} />
        <MetricCard label="Active Assignments" value={loading ? '—' : assignments.length} tone="blue" icon={<FileText size={16} />} />
        <MetricCard
          label="Students Tracked (CLPA)"
          value={loading ? '—' : analytics?.total_students ?? analytics?.students_count ?? '—'}
          tone="green"
          icon={<Users size={16} />}
        />
        <MetricCard label="Availability (O(1))" value="Active" tone="green" icon={<MapPin size={16} />} />
      </div>

      <div className="scme-grid-main">
        <Card>
          <CardHeader
            title="Today's Teaching Schedule"
            action={<Button variant="ghost" size="sm" onClick={() => navigate(ROUTES.TIMETABLE)}>Full Timetable</Button>}
          />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {todaySlots.length === 0 ? (
              <EmptyState icon={<Clock size={18} />} title="No classes today" description="No teaching slots scheduled for today." />
            ) : (
              todaySlots.map((slot, i) => (
                <div
                  key={slot.id || i}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--bg-muted)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{slot.subject}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {slot.section || 'Section'} · {slot.start_time?.slice(0, 5)} – {slot.end_time?.slice(0, 5)}
                    </div>
                  </div>
                  <Badge variant="blue">{slot.room || 'Room TBA'}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Quick Faculty Actions" />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} icon={<CheckSquare size={15} />} onClick={() => navigate(ROUTES.FACULTY_MARK_ATTENDANCE)}>
              Bulk Attendance Entry
            </Button>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} icon={<FileText size={15} />} onClick={() => navigate(ROUTES.ASSIGNMENTS)}>
              Manage &amp; Grade Assignments
            </Button>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} icon={<Users size={15} />} onClick={() => navigate(ROUTES.LEAVE_APPROVALS)}>
              Student Leave &amp; OD Approvals
            </Button>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} icon={<MapPin size={15} />} onClick={() => navigate(ROUTES.FACULTY_LOCATOR)}>
              O(1) Faculty Locator
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
