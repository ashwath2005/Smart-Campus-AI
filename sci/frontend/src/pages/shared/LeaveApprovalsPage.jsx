import React, { useEffect, useState } from 'react';
import { Check, Forward, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import {
  Badge,
  Button,
  DataTable,
  Modal,
  PageHeader,
  Tabs,
  Textarea,
} from '../../components/ui';

function getStatusVariant(status = '') {
  const s = status.toLowerCase();
  if (s === 'approved') return 'green';
  if (s === 'rejected') return 'red';
  if (s.includes('hod')) return 'blue';
  return 'amber';
}

export function LeaveApprovalsPage() {
  const { user } = useAuth();
  const role = (user?.role || '').toLowerCase();
  const isFaculty = role === 'faculty';

  const [tab, setTab] = useState('leaves');
  const [leaves, setLeaves] = useState([]);
  const [ods, setOds] = useState([]);
  const [loading, setLoading] = useState(true);

  const [actionItem, setActionItem] = useState(null); // { item, nextStatus, endpointType }
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    const [lRes, oRes] = await Promise.allSettled([
      api.get('/workflows/leaves'),
      api.get('/workflows/ods'),
    ]);
    if (lRes.status === 'fulfilled') {
      setLeaves(Array.isArray(lRes.value.data) ? lRes.value.data : lRes.value.data?.leaves || []);
    }
    if (oRes.status === 'fulfilled') {
      setOds(Array.isArray(oRes.value.data) ? oRes.value.data : oRes.value.data?.ods || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const openDecisionModal = (item, nextStatus) => {
    setActionItem({ item, nextStatus });
    setComment('');
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!actionItem) return;

    const { item, nextStatus } = actionItem;
    const resource = tab === 'leaves' ? 'leaves' : 'ods';
    const actionSegment = isFaculty ? 'review' : 'approve';

    setSubmitting(true);
    try {
      await api.put(`/workflows/${resource}/${item.id}/${actionSegment}`, {
        status: nextStatus,
        comment: comment.trim() || `${nextStatus} by ${user?.name || role}`,
      });
      toast.success(`Request updated to "${nextStatus}"`);
      setActionItem(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update request');
    } finally {
      setSubmitting(false);
    }
  };

  const rows = tab === 'leaves' ? leaves : ods;

  return (
    <div className="scme-page">
      <PageHeader
        title="Leave & OD Approvals"
        subtitle={
          isFaculty
            ? 'Review student leave/OD requests and forward to HOD for final approval'
            : 'Approve or reject department leave/OD requests forwarded by Faculty Advisors'
        }
        actions={
          <Tabs
            tabs={[
              { id: 'leaves', label: `Leaves (${leaves.length})` },
              { id: 'ods', label: `On-Duty (${ods.length})` },
            ]}
            activeTab={tab}
            onChange={setTab}
          />
        }
      />

      <DataTable
        loading={loading}
        data={rows}
        columns={[
          {
            header: 'Student',
            key: 'student_name',
            render: (r) => (
              <div>
                <div style={{ fontWeight: 600 }}>{r.student_name || `Student #${r.student_id}`}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {r.roll_number || r.department || '—'}
                </div>
              </div>
            ),
          },
          {
            header: tab === 'leaves' ? 'Type' : 'Event',
            key: 'type',
            render: (r) => (
              <span style={{ fontWeight: 500 }}>
                {tab === 'leaves' ? r.leave_type || 'Leave' : r.event_title || 'OD'}
              </span>
            ),
          },
          { header: 'Reason', key: 'reason' },
          {
            header: 'Dates',
            key: 'start_date',
            render: (r) => `${r.start_date?.slice(0, 10) || '—'} → ${r.end_date?.slice(0, 10) || '—'}`,
          },
          {
            header: 'Status',
            key: 'status',
            render: (r) => (
              <Badge variant={getStatusVariant(r.status)}>
                {r.status || 'Pending'}
              </Badge>
            ),
          },
          {
            header: 'Action',
            key: 'actions',
            render: (r) => {
              const st = (r.status || '').toLowerCase();
              const canFacultyAct = isFaculty && st === 'pending faculty review';
              const canHodAct = !isFaculty && (st === 'pending hod approval' || st === 'pending faculty review');

              if (!canFacultyAct && !canHodAct) {
                return (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {r.hod_comment || r.faculty_comment || 'Processed'}
                  </span>
                );
              }

              return (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {canFacultyAct ? (
                    <Button
                      size="sm"
                      icon={<Forward size={13} />}
                      onClick={() => openDecisionModal(r, 'Pending HOD Approval')}
                    >
                      Forward to HOD
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      icon={<Check size={13} />}
                      onClick={() => openDecisionModal(r, 'Approved')}
                    >
                      Approve
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<X size={13} />}
                    onClick={() => openDecisionModal(r, 'Rejected')}
                  >
                    Reject
                  </Button>
                </div>
              );
            },
          },
        ]}
      />

      <Modal
        open={Boolean(actionItem)}
        onClose={() => setActionItem(null)}
        title={
          actionItem?.nextStatus === 'Pending HOD Approval'
            ? 'Forward Request to HOD'
            : `${actionItem?.nextStatus || 'Review'} Request`
        }
      >
        <form onSubmit={handleConfirm} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
            Student: <strong>{actionItem?.item?.student_name}</strong> ({actionItem?.item?.start_date?.slice(0, 10)} → {actionItem?.item?.end_date?.slice(0, 10)})
          </div>
          <Textarea
            label="Comment / Remarks"
            placeholder="Optional remarks for the student..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="outline" type="button" onClick={() => setActionItem(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={actionItem?.nextStatus === 'Rejected' ? 'danger' : 'primary'}
              loading={submitting}
            >
              Confirm {actionItem?.nextStatus === 'Pending HOD Approval' ? 'Forward' : actionItem?.nextStatus}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
