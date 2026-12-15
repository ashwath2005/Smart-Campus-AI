import React, { useEffect, useState } from 'react';
import { ShieldCheck, CheckSquare, QrCode, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { Button, Card, CardContent, CardHeader, DataTable, EmptyState, MetricCard, PageHeader } from '../../components/ui';
import { GatePassStatusBadge, formatPassTime } from '../../components/gatepass/GatePassStatusBadge';

// GET /guardian/ward-overview -> { ward, safety: { status, active_pass }, attendance: { overall_percentage }, recent_passes }
// GET /guardian/gate-passes   -> { active_pass, recent_passes }
// Only passes in PENDING_PARENT_OTP need the guardian's decision.
const NEEDS_CONSENT = 'PENDING_PARENT_OTP';

export function GuardianDashboard() {
  const [overview, setOverview] = useState(null);
  const [passes, setPasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noWard, setNoWard] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    setLoading(true);
    const [wRes, pRes] = await Promise.allSettled([
      api.get('/guardian/ward-overview'),
      api.get('/guardian/gate-passes'),
    ]);
    if (wRes.status === 'fulfilled') {
      setOverview(wRes.value.data);
      setNoWard(false);
    } else {
      setOverview(null);
      setNoWard(wRes.reason?.response?.status === 404);
    }
    setPasses(pRes.status === 'fulfilled' ? pRes.value.data?.recent_passes || [] : []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleConsent = async (id, approve) => {
    setBusyId(id);
    try {
      await api.post(`/guardian/gate-passes/${id}/${approve ? 'approve' : 'reject'}`, {});
      toast.success(approve ? 'Consent granted — forwarded to the warden' : 'Gate pass declined');
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  if (!loading && noWard) {
    return (
      <div className="scme-page">
        <PageHeader title="Parent / Guardian Portal" subtitle="Ward overview and gate pass consent" />
        <Card>
          <EmptyState
            icon={<ShieldCheck size={20} />}
            title="No student linked to this account"
            description="Ask the college administrator to link your ward to this guardian account."
          />
        </Card>
      </div>
    );
  }

  const ward = overview?.ward;
  const attendancePct = overview?.attendance?.overall_percentage;
  const pendingCount = passes.filter((p) => p.status === NEEDS_CONSENT).length;
  const campusStatus = overview?.safety?.status;
  const overdue = campusStatus === 'OVERDUE';
  const outside = overdue || campusStatus === 'OUTSIDE_CAMPUS';

  return (
    <div className="scme-page">
      <PageHeader
        hero
        accent="Portal"
        title="Parent / Guardian Portal"
        subtitle="Ward academic overview, attendance monitoring, and digital gate pass consent"
      />

      <div className="scme-grid-3">
        <MetricCard
          label="Ward"
          value={loading ? '—' : ward?.name || '—'}
          tone="blue"
          icon={<ShieldCheck size={16} />}
        />
        <MetricCard
          label="Ward Attendance"
          value={loading || attendancePct == null ? '—' : `${attendancePct}%`}
          tone="green"
          icon={<CheckSquare size={16} />}
        />
        <MetricCard
          label="Awaiting Your Consent"
          value={loading ? '—' : pendingCount}
          tone="red"
          icon={<QrCode size={16} />}
        />
      </div>

      {campusStatus && (
        <Card>
          <CardContent style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
            <MapPin size={16} />
            <span>
              {ward?.name || 'Your ward'} is currently{' '}
              <strong>{outside ? 'outside campus' : 'inside campus'}</strong>
              {overview?.safety?.active_pass?.expected_return_time &&
                outside &&
                ` · ${overdue ? 'overdue, was due' : 'due'} back ${formatPassTime(overview.safety.active_pass.expected_return_time)}`}
            </span>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader title="Ward Gate Pass Requests" description="Approve to forward a request to the hostel warden" />
        <CardContent style={{ padding: 0 }}>
          <DataTable
            loading={loading}
            data={passes}
            emptyTitle="No gate pass requests"
            emptyDescription="Your ward has not requested any gate passes recently."
            columns={[
              { header: 'Pass', key: 'id', render: (r) => <span className="scme-mono">#{r.id}</span> },
              { header: 'Reason', key: 'reason' },
              { header: 'Destination', key: 'destination', render: (r) => r.destination || '—' },
              { header: 'Requested', key: 'created_at', render: (r) => formatPassTime(r.created_at) },
              { header: 'Status', key: 'status', render: (r) => <GatePassStatusBadge status={r.status} /> },
              {
                header: 'Consent',
                key: 'actions',
                render: (r) =>
                  r.status === NEEDS_CONSENT ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button size="sm" loading={busyId === r.id} onClick={() => handleConsent(r.id, true)}>
                        Approve
                      </Button>
                      <Button size="sm" variant="danger" disabled={busyId === r.id} onClick={() => handleConsent(r.id, false)}>
                        Decline
                      </Button>
                    </div>
                  ) : (
                    '—'
                  ),
              },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}
