import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Building2,
  Clock,
  Activity,
  ShieldCheck,
  Database,
  Sparkles,
} from 'lucide-react';
import api from '../../services/api/client';
import { ROUTES } from '../../constants/routes';
import { Badge, Button, Card, CardContent, CardHeader, DataTable, MetricCard, PageHeader } from '../../components/ui';

export function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [sRes, aRes, hRes] = await Promise.allSettled([
        api.get('/admin/dashboard-stats'),
        api.get('/admin/audit-logs'),
        api.get('/system/health'),
      ]);
      if (!active) return;
      if (sRes.status === 'fulfilled') setStats(sRes.value.data);
      if (aRes.status === 'fulfilled') {
        const d = aRes.value.data;
        setAuditLogs(Array.isArray(d) ? d : d?.logs || []);
      }
      if (hRes.status === 'fulfilled') setHealth(hRes.value.data);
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
        accent="Command Center"
        title="Institutional Command Center"
        subtitle="System-wide telemetry, user governance, CSP scheduling, and audit monitoring"
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Database size={14} />} onClick={() => navigate(ROUTES.ADMIN_CORE_HUB)}>
              Core Hub
            </Button>
            <Button size="sm" icon={<Clock size={14} />} onClick={() => navigate(ROUTES.ADMIN_TIMETABLE_GENERATOR)}>
              CSP Timetable
            </Button>
          </>
        }
      />

      <div className="scme-grid-4">
        <MetricCard label="Total Students" value={loading ? '—' : stats?.total_students ?? 0} tone="blue" icon={<Users size={16} />} />
        <MetricCard label="Total Faculty" value={loading ? '—' : stats?.total_faculty ?? 0} tone="green" icon={<ShieldCheck size={16} />} />
        <MetricCard label="Departments" value={loading ? '—' : stats?.total_departments ?? 0} tone="amber" icon={<Building2 size={16} />} />
        <MetricCard
          label="API & DB Health"
          value={health?.status === 'ok' || health?.status === 'healthy' ? 'Healthy' : 'Online'}
          tone="green"
          icon={<Activity size={16} />}
        />
      </div>

      <div className="scme-grid-main">
        <Card>
          <CardHeader title="Recent System Audit Logs" />
          <CardContent style={{ padding: 0 }}>
            <DataTable
              loading={loading}
              pageSize={6}
              data={auditLogs}
              columns={[
                { header: 'Action', key: 'action', render: (r) => <Badge variant="default">{r.action || r.event_type || 'EVENT'}</Badge> },
                { header: 'Actor', key: 'actor', render: (r) => r.actor_email || r.user_email || r.actor || 'System' },
                { header: 'Timestamp', key: 'created_at', render: (r) => r.created_at?.slice(0, 19)?.replace('T', ' ') || '—' },
              ]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Administrative Modules" />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} icon={<Users size={15} />} onClick={() => navigate(ROUTES.ADMIN_CORE_HUB)}>
              Manage Users, Departments &amp; Rooms
            </Button>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} icon={<Clock size={15} />} onClick={() => navigate(ROUTES.ADMIN_TIMETABLE_GENERATOR)}>
              CSP Timetable &amp; DCRA+ Allocator
            </Button>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} icon={<Database size={15} />} onClick={() => navigate(ROUTES.ADMIN_DATA_IMPORT)}>
              Bulk Excel / CSV Data Import
            </Button>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} icon={<Activity size={15} />} onClick={() => navigate(ROUTES.CAMPUS_PULSE)}>
              Campus Pulse &amp; 3D Digital Twin
            </Button>
            <Button variant="outline" style={{ justifyContent: 'flex-start' }} icon={<Sparkles size={15} />} onClick={() => navigate(ROUTES.AI_ASSISTANT)}>
              GACB AI Copilot
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
