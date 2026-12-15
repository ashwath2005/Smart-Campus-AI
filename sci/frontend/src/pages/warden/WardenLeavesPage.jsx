import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { Badge, Button, DataTable, ErrorState, PageHeader, Tabs } from '../../components/ui';
import { GatePassStatusBadge, formatPassTime } from '../../components/gatepass/GatePassStatusBadge';

const SECTIONS = [
  { id: 'gate', label: 'Gate Passes' },
  { id: 'leave', label: 'Leave Requests' },
];

const LEAVE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
];

// /warden/leaves returns upper-case statuses such as PENDING, APPROVED, REJECTED.
const leaveBucket = (status) => {
  const st = (status || '').toUpperCase();
  if (st.startsWith('PENDING')) return 'pending';
  if (st.startsWith('APPROVED')) return 'approved';
  if (st.startsWith('REJECTED')) return 'rejected';
  return 'other';
};

function GatePassQueue() {
  const [passes, setPasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .get('/gate-pass/all-passes?status=PENDING_WARDEN_APPROVAL')
      .then((res) => setPasses(res.data || []))
      .catch((err) => setError(err.response?.data?.detail || 'Unable to load gate passes'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const decide = async (id, action) => {
    setBusyId(id);
    try {
      const { data } = await api.post('/gate-pass/warden-action', { pass_id: id, action });
      if (data?.success === false) {
        toast.error(data.message || 'Action failed');
      } else {
        toast.success(action === 'approve' ? `Gate pass #${id} approved` : `Gate pass #${id} rejected`);
      }
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  if (error) return <ErrorState description={error} onRetry={load} />;

  return (
    <DataTable
      loading={loading}
      data={passes}
      emptyTitle="No gate passes awaiting warden approval"
      emptyDescription="Passes appear here after guardian consent, or directly for long leaves."
      columns={[
        { header: 'Pass', key: 'id', render: (r) => <span className="scme-mono">#{r.id}</span> },
        {
          header: 'Student',
          key: 'student',
          render: (r) => (r.student ? `${r.student.name} (${r.student.roll_number || '—'})` : `#${r.student_id}`),
        },
        { header: 'Destination', key: 'destination' },
        { header: 'Leaves', key: 'leaveTime', render: (r) => formatPassTime(r.leaveTime) },
        { header: 'Returns', key: 'expectedReturnTime', render: (r) => formatPassTime(r.expectedReturnTime) },
        {
          header: 'Guardian',
          key: 'parentVerified',
          render: (r) => <Badge variant={r.parentVerified ? 'green' : 'amber'}>{r.parentVerified ? 'Consented' : 'Not required'}</Badge>,
        },
        { header: 'Status', key: 'status', render: (r) => <GatePassStatusBadge status={r.status} /> },
        {
          header: 'Actions',
          key: 'actions',
          render: (r) => (
            <div style={{ display: 'flex', gap: 6 }}>
              <Button size="sm" loading={busyId === r.id} onClick={() => decide(r.id, 'approve')}>
                Approve
              </Button>
              <Button size="sm" variant="danger" disabled={busyId === r.id} onClick={() => decide(r.id, 'reject')}>
                Reject
              </Button>
            </div>
          ),
        },
      ]}
    />
  );
}

function LeaveQueue() {
  const [leaves, setLeaves] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/warden/leaves');
      const d = res.data;
      setLeaves(Array.isArray(d) ? d : d?.leaves || d?.requests || []);
    } catch {
      setLeaves([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDecision = async (id, action) => {
    try {
      await api.post(`/warden/leaves/${id}/${action}`, { remarks: `Warden ${action}d` });
      toast.success(`Request ${action}d`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Action failed');
    }
  };

  const filtered = leaves.filter((l) => filter === 'all' || leaveBucket(l.status) === filter);

  return (
    <>
      <Tabs tabs={LEAVE_FILTERS} activeTab={filter} onChange={setFilter} />
      <DataTable
        loading={loading}
        data={filtered}
        columns={[
          { header: 'Student', key: 'student_name', render: (r) => r.student_name || `Student #${r.student_id}` },
          { header: 'Type', key: 'leave_type', render: (r) => r.leave_type || '—' },
          { header: 'Dates', key: 'start_date', render: (r) => `${r.start_date || '—'} → ${r.end_date || '—'}` },
          { header: 'Reason', key: 'reason' },
          {
            header: 'Status',
            key: 'status',
            render: (r) => {
              const b = leaveBucket(r.status);
              return (
                <Badge variant={b === 'approved' ? 'green' : b === 'rejected' ? 'red' : 'amber'}>
                  {r.raw_status || r.status || 'Pending'}
                </Badge>
              );
            },
          },
          {
            header: 'Actions',
            key: 'actions',
            render: (r) =>
              leaveBucket(r.status) === 'pending' ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button size="sm" onClick={() => handleDecision(r.id, 'approve')}>Approve</Button>
                  <Button size="sm" variant="danger" onClick={() => handleDecision(r.id, 'reject')}>Reject</Button>
                </div>
              ) : (
                '—'
              ),
          },
        ]}
      />
    </>
  );
}

export function WardenLeavesPage() {
  const [section, setSection] = useState('gate');

  return (
    <div className="scme-page">
      <PageHeader
        title="Hostel Leave & Gate Requests"
        subtitle="Final warden approval for gate passes and resident leave applications"
        actions={<Tabs tabs={SECTIONS} activeTab={section} onChange={setSection} />}
      />
      {section === 'gate' ? <GatePassQueue /> : <LeaveQueue />}
    </div>
  );
}
