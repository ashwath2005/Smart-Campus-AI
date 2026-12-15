import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QrCode, Users, CheckCircle2, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { ROUTES } from '../../constants/routes';
import { Badge, Button, Card, CardContent, CardHeader, DataTable, MetricCard, PageHeader } from '../../components/ui';

export function WardenDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [sRes, lRes] = await Promise.allSettled([
      api.get('/warden/stats'),
      api.get('/warden/leaves'),
    ]);
    if (sRes.status === 'fulfilled') setStats(sRes.value.data);
    if (lRes.status === 'fulfilled') {
      const d = lRes.value.data;
      setLeaves(Array.isArray(d) ? d : d?.leaves || d?.requests || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleDecision = async (id, action) => {
    try {
      await api.post(`/warden/leaves/${id}/${action}`, { remarks: `Warden ${action}d` });
      toast.success(`Leave request ${action}d`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || `Failed to ${action}`);
    }
  };

  const pending = leaves.filter((l) => (l.status || '').toUpperCase().startsWith('PENDING'));

  return (
    <div className="scme-page">
      <PageHeader
        hero
        accent="Dashboard"
        title="Hostel Warden Dashboard"
        subtitle="Resident gate pass approvals, hostel occupancy, and leave governance"
        actions={
          <Button size="sm" icon={<QrCode size={14} />} onClick={() => navigate(ROUTES.WARDEN_LEAVES)}>
            All Leave Requests
          </Button>
        }
      />

      <div className="scme-grid-4">
        <MetricCard label="Pending Requests" value={loading ? '—' : stats?.pending ?? pending.length} tone="amber" icon={<Clock size={16} />} />
        <MetricCard label="Approved Today" value={loading ? '—' : stats?.approved ?? 0} tone="green" icon={<CheckCircle2 size={16} />} />
        <MetricCard label="Total Residents" value={loading ? '—' : stats?.total_residents ?? stats?.residents ?? '—'} tone="blue" icon={<Users size={16} />} />
        <MetricCard label="Active Out-Passes" value={loading ? '—' : stats?.active_passes ?? 0} tone="red" icon={<QrCode size={16} />} />
      </div>

      <Card>
        <CardHeader title="Pending Hostel Leave & Gate Pass Queue" />
        <CardContent style={{ padding: 0 }}>
          <DataTable
            loading={loading}
            data={pending}
            emptyTitle="Queue is clear"
            emptyDescription="No pending hostel leave requests require review."
            columns={[
              { header: 'Student', key: 'student_name', render: (r) => r.student_name || `Student #${r.student_id}` },
              { header: 'Reason', key: 'reason' },
              { header: 'Status', key: 'status', render: () => <Badge variant="amber">PENDING</Badge> },
              {
                header: 'Decision',
                key: 'actions',
                render: (r) => (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Button size="sm" onClick={() => handleDecision(r.id, 'approve')}>Approve</Button>
                    <Button size="sm" variant="danger" onClick={() => handleDecision(r.id, 'reject')}>Reject</Button>
                  </div>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}
