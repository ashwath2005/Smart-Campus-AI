import React, { useEffect, useState } from 'react';
import { QrCode, Plus, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { GatePassStatusBadge, formatPassTime } from '../../components/gatepass/GatePassStatusBadge';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  DataTable,
  Input,
  Modal,
  PageHeader,
  Textarea,
} from '../../components/ui';

/** Fetches the owner-only QR PNG with the auth header (an <img src> cannot send it). */
function PassQr({ passId }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let url;
    api
      .get(`/gate-pass/${passId}/qr`, { responseType: 'blob' })
      .then((res) => {
        url = URL.createObjectURL(res.data);
        setSrc(url);
      })
      .catch(() => setSrc(null));
    return () => url && URL.revokeObjectURL(url);
  }, [passId]);
  return src ? (
    <img src={src} alt={`Gate pass ${passId} QR code`} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
  ) : (
    <QrCode size={64} color="#111827" aria-hidden="true" />
  );
}

export function GatePassPage() {
  const [passes, setPasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    reason: '',
    destination: '',
    out_time: '',
    expected_return: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/gate-pass/my-passes');
      const d = res.data;
      setPasses(Array.isArray(d) ? d : d?.passes || d?.gate_passes || []);
    } catch {
      /* empty */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRequest = async (e) => {
    e.preventDefault();
    if (!form.destination.trim()) {
      toast.error('Please enter a destination');
      return;
    }
    if (!form.reason.trim()) {
      toast.error('Please enter a reason');
      return;
    }
    if (form.out_time && form.expected_return && new Date(form.expected_return) <= new Date(form.out_time)) {
      toast.error('Expected return must be after departure time');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/gate-pass/request', {
        pass_type: 'outpass',
        destination: form.destination.trim(),
        reason: form.reason.trim(),
        custom_leave_time: form.out_time || null,
        custom_return_time: form.expected_return || null,
      });
      if (res.data?.success === false) {
        toast.error(res.data.message || 'Unable to create gate pass');
        return;
      }
      toast.success('Gate pass request submitted!');
      setOpen(false);
      setForm({ reason: '', destination: '', out_time: '', expected_return: '' });
      await load();
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail.map((d) => d.msg || JSON.stringify(d)).join(', ')
        : detail || 'Failed to request gate pass';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const activePass = passes.find((p) => ['APPROVED', 'OUT', 'OVERDUE'].includes((p.status || '').toUpperCase()));

  return (
    <div className="scme-page">
      <PageHeader
        title="Digital Gate Pass"
        subtitle="Multi-tier QR-verified hostel & campus exit authorization"
        actions={
          <Button icon={<Plus size={14} />} onClick={() => setOpen(true)}>
            Request Gate Pass
          </Button>
        }
      />

      {activePass && (
        <Card>
          <CardHeader
            title="Active Authorized Pass"
            description={`Pass #${activePass.id} · show this QR at the gate`}
            action={<GatePassStatusBadge status={activePass.status} />}
          />
          <CardContent style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
            <div
              style={{
                width: 140,
                height: 140,
                borderRadius: 12,
                border: '1px solid var(--border-default)',
                background: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              <PassQr passId={activePass.id} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 15, fontWeight: 600 }}>{activePass.reason}</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Destination: {activePass.destination || 'Local'}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                <Clock size={13} /> {formatPassTime(activePass.leaveTime)} → {formatPassTime(activePass.expectedReturnTime)}
              </div>
              {activePass.gateCode && (
                <div style={{ fontSize: 13 }}>
                  Gate code: <span className="scme-mono" style={{ fontWeight: 700 }}>{activePass.gateCode}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <DataTable
        loading={loading}
        data={passes}
        columns={[
          { header: 'Pass', key: 'id', render: (r) => <span className="scme-mono">#{r.id}</span> },
          { header: 'Reason', key: 'reason' },
          { header: 'Destination', key: 'destination', render: (r) => r.destination || '—' },
          {
            header: 'Status',
            key: 'status',
            render: (r) => <GatePassStatusBadge status={r.status} />,
          },
        ]}
      />

      <Modal open={open} onClose={() => setOpen(false)} title="New Digital Gate Pass">
        <form onSubmit={handleRequest} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Input
            label="Destination"
            placeholder="e.g. Coimbatore Railway Station"
            value={form.destination}
            onChange={(e) => setForm({ ...form, destination: e.target.value })}
          />
          <Textarea
            label="Reason"
            placeholder="Purpose of leave / outing..."
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
          <div className="scme-grid-2">
            <Input
              label="Departure Time"
              type="datetime-local"
              value={form.out_time}
              onChange={(e) => setForm({ ...form, out_time: e.target.value })}
            />
            <Input
              label="Expected Return"
              type="datetime-local"
              value={form.expected_return}
              onChange={(e) => setForm({ ...form, expected_return: e.target.value })}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
