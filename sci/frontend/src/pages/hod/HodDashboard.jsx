import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, CheckSquare, Clock, Building2, Sparkles } from 'lucide-react';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { ROUTES } from '../../constants/routes';
import { Button, Card, CardContent, CardHeader, MetricCard, PageHeader, ProgressBar } from '../../components/ui';

export function HodDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get('/admin/hod-analytics')
      .then((res) => active && setData(res.data))
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="scme-page">
      <PageHeader
        hero
        accent={user?.department || 'CSE'}
        title={`Department Overview · ${user?.department || 'CSE'}`}
        subtitle="Head of Department analytics, faculty workload, and timetable governance"
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Clock size={14} />} onClick={() => navigate(ROUTES.ADMIN_TIMETABLE_GENERATOR)}>
              CSP Timetable
            </Button>
            <Button size="sm" icon={<Sparkles size={14} />} onClick={() => navigate(ROUTES.AI_ASSISTANT)}>
              AI Copilot
            </Button>
          </>
        }
      />

      <div className="scme-grid-4">
        <MetricCard label="Department Students" value={loading ? '—' : data?.total_students ?? 0} tone="blue" icon={<Users size={16} />} />
        <MetricCard label="Department Faculty" value={loading ? '—' : data?.total_faculty ?? 0} tone="green" icon={<Building2 size={16} />} />
        <MetricCard label="Avg Attendance" value={loading ? '—' : `${data?.avg_attendance ?? 0}%`} tone="red" icon={<CheckSquare size={16} />} />
        <MetricCard label="Active Sections" value={loading ? '—' : data?.total_sections ?? 0} tone="amber" icon={<Clock size={16} />} />
      </div>

      <div className="scme-grid-2">
        <Card>
          <CardHeader title="Department Attendance Health" />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span>Department Average</span>
              <strong className="tabular-nums">{data?.avg_attendance ?? 0}%</strong>
            </div>
            <ProgressBar value={Number(data?.avg_attendance ?? 0)} color="var(--color-green)" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Department Operations" />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} onClick={() => navigate(ROUTES.ADMIN_TIMETABLE_GENERATOR)}>
              Generate &amp; Inspect CSP Timetables
            </Button>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} onClick={() => navigate(ROUTES.FACULTY_LOCATOR)}>
              View Live Faculty Availability
            </Button>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} onClick={() => navigate(ROUTES.GATE_PASS_ADMIN)}>
              Department Gate Pass Oversight
            </Button>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} onClick={() => navigate(ROUTES.LEAVE_APPROVALS)}>
              Student Leave &amp; OD Approvals
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
