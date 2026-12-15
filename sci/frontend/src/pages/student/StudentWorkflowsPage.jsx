import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { Badge, Button, DataTable, Input, Modal, PageHeader, Select, Tabs, Textarea } from '../../components/ui';

const LEAVE_TYPES = [
  { value: 'Medical Leave', label: 'Medical Leave' },
  { value: 'Personal Leave', label: 'Personal Leave' },
  { value: 'Family Emergency', label: 'Family Emergency' },
  { value: 'Academic Leave', label: 'Academic Leave' },
];

function getStatusVariant(status = '') {
  const s = status.toLowerCase();
  if (s === 'approved') return 'green';
  if (s === 'rejected') return 'red';
  if (s.includes('hod')) return 'blue';
  return 'amber';
}

export function StudentWorkflowsPage() {
  const [tab, setTab] = useState('leaves');
  const [leaves, setLeaves] = useState([]);
  const [ods, setOds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const todayStr = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    leave_type: 'Medical Leave',
    event_title: '',
    start_date: todayStr,
    end_date: todayStr,
    reason: '',
  });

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.start_date || !form.end_date || !form.reason.trim()) {
      toast.error('Please fill in dates and reason');
      return;
    }
    if (tab === 'ods' && !form.event_title.trim()) {
      toast.error('Please enter the event title');
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'leaves') {
        await api.post('/workflows/leaves', {
          leave_type: form.leave_type,
          start_date: form.start_date,
          end_date: form.end_date,
          reason: form.reason.trim(),
        });
      } else {
        await api.post('/workflows/ods', {
          event_title: form.event_title.trim(),
          start_date: form.start_date,
          end_date: form.end_date,
          reason: form.reason.trim(),
        });
      }
      toast.success(`${tab === 'leaves' ? 'Leave' : 'OD'} request submitted to Faculty Advisor`);
      setOpen(false);
      setForm({
        leave_type: 'Medical Leave',
        event_title: '',
        start_date: todayStr,
        end_date: todayStr,
        reason: '',
      });
      await load();
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail.map((d) => d.msg || JSON.stringify(d)).join(', ')
        : typeof detail === 'string'
        ? detail
        : detail && typeof detail === 'object'
        ? detail.message || JSON.stringify(detail)
        : 'Submission failed';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const rows = tab === 'leaves' ? leaves : ods;

  return (
    <div className="scme-page">
      <PageHeader
        title="Leaves & On-Duty (OD)"
        subtitle="Apply for leave/OD and track Faculty Advisor → HOD approval status"
        actions={
          <>
            <Tabs
              tabs={[
                { id: 'leaves', label: 'Leave Requests' },
                { id: 'ods', label: 'On-Duty (OD)' },
              ]}
              activeTab={tab}
              onChange={setTab}
            />
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setOpen(true)}>
              New Request
            </Button>
          </>
        }
      />

      <DataTable
        loading={loading}
        data={rows}
        columns={[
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
            header: 'Stage / Status',
            key: 'status',
            render: (r) => (
              <Badge variant={getStatusVariant(r.status)}>
                {r.status || 'Pending Faculty Review'}
              </Badge>
            ),
          },
          {
            header: 'Remarks',
            key: 'remarks',
            render: (r) => r.hod_comment || r.faculty_comment || '—',
          },
        ]}
      />

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`New ${tab === 'leaves' ? 'Leave' : 'On-Duty (OD)'} Request`}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {tab === 'leaves' ? (
            <Select
              label="Leave Type"
              value={form.leave_type}
              onChange={(e) => setForm({ ...form, leave_type: e.target.value })}
              options={LEAVE_TYPES}
            />
          ) : (
            <Input
              label="Event / Competition Title"
              placeholder="e.g. Smart India Hackathon Finals"
              value={form.event_title}
              onChange={(e) => setForm({ ...form, event_title: e.target.value })}
            />
          )}

          <div className="scme-grid-2">
            <Input
              label="From Date"
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
            />
            <Input
              label="To Date"
              type="date"
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
            />
          </div>

          <Textarea
            label="Reason"
            placeholder="Describe the reason for your request..."
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="outline" type="button" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
