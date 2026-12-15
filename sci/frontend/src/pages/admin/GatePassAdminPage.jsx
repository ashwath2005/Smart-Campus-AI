import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/api/client';
import { DataTable, ErrorState, PageHeader, Tabs } from '../../components/ui';
import { GatePassStatusBadge, formatPassTime } from '../../components/gatepass/GatePassStatusBadge';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'active', label: 'Approved / Out' },
  { id: 'closed', label: 'Closed' },
];

const FILTER_STATUSES = {
  pending: ['PENDING_PARENT_OTP', 'PENDING_WARDEN_APPROVAL'],
  active: ['APPROVED', 'OUT', 'OVERDUE'],
  closed: ['RETURNED', 'REJECTED', 'CANCELLED'],
};

export function GatePassAdminPage() {
  const [passes, setPasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .get('/gate-pass/all-passes')
      .then((res) => setPasses(Array.isArray(res.data) ? res.data : []))
      .catch((err) => setError(err.response?.data?.detail || 'Unable to load gate passes'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const visible = useMemo(
    () => (filter === 'all' ? passes : passes.filter((p) => FILTER_STATUSES[filter].includes(p.status))),
    [passes, filter]
  );

  return (
    <div className="scme-page">
      <PageHeader
        title="Gate Pass Administration"
        subtitle="Institutional oversight of all digital gate passes, approvals, and gate scans"
      />
      <Tabs tabs={FILTERS} activeTab={filter} onChange={setFilter} />
      {error ? (
        <ErrorState description={error} onRetry={load} />
      ) : (
        <DataTable
          loading={loading}
          data={visible}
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
            { header: 'Tier', key: 'tierLevel', render: (r) => (r.tierLevel || '').replace('TIER_', 'Tier ') },
            { header: 'Status', key: 'status', render: (r) => <GatePassStatusBadge status={r.status} /> },
          ]}
        />
      )}
    </div>
  );
}
