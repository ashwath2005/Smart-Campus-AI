import React, { useEffect, useState } from 'react';
import { QrCode, ShieldCheck, AlertTriangle, LogOut, LogIn, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { Badge, Button, Card, CardContent, CardHeader, Input, PageHeader, Tabs } from '../../components/ui';
import { GatePassStatusBadge, formatPassTime } from '../../components/gatepass/GatePassStatusBadge';

// Backend: POST /gate-pass/exit (APPROVED -> OUT), POST /gate-pass/return (OUT -> RETURNED).
// Both answer 200 with { valid: false, reason } when the pass is refused.
const SCAN_MODES = [
  { id: 'exit', label: 'Exit Scan' },
  { id: 'return', label: 'Return Scan' },
];

export function SecurityGatePage() {
  const [mode, setMode] = useState('exit');
  const [tokenInput, setTokenInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState(null);
  const [logs, setLogs] = useState([]);
  const [outside, setOutside] = useState([]);
  const [checkingOverdue, setCheckingOverdue] = useState(false);

  const loadOutside = () =>
    api
      .get('/gate-pass/all-passes?status=OUT&status=OVERDUE')
      .then((res) => setOutside(res.data || []))
      .catch(() => setOutside([]));

  useEffect(() => {
    loadOutside();
  }, []);

  const handleVerify = async (e) => {
    e.preventDefault();
    const code = tokenInput.trim();
    if (!code || verifying) return;
    setVerifying(true);
    const time = new Date().toLocaleTimeString();
    try {
      const { data } = await api.post(`/gate-pass/${mode}`, { qr_token: code });
      if (data?.valid) {
        setResult({ valid: true, data });
        setLogs((prev) => [{ code: `#${data.passId}`, mode, status: 'GRANTED', time }, ...prev]);
        toast.success(mode === 'exit' ? 'Exit recorded' : 'Return recorded');
        setTokenInput('');
        loadOutside();
      } else {
        const msg = data?.reason || 'Gate pass refused';
        setResult({ valid: false, message: msg });
        setLogs((prev) => [{ code, mode, status: 'DENIED', time }, ...prev]);
        toast.error(msg);
      }
    } catch (err) {
      const msg = err.response?.data?.detail || 'Unable to verify gate pass';
      setResult({ valid: false, message: typeof msg === 'string' ? msg : 'Unable to verify gate pass' });
      setLogs((prev) => [{ code, mode, status: 'DENIED', time }, ...prev]);
      toast.error(typeof msg === 'string' ? msg : 'Unable to verify gate pass');
    } finally {
      setVerifying(false);
    }
  };

  const runOverdueCheck = async () => {
    setCheckingOverdue(true);
    try {
      const { data } = await api.post('/gate-pass/check-overdue');
      toast.success(`${data?.overdueCount ?? 0} newly overdue pass(es) flagged`);
      loadOutside();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Overdue check failed');
    } finally {
      setCheckingOverdue(false);
    }
  };

  const grantedLine = (d) =>
    mode === 'exit' || d.status === 'OUT'
      ? `${d.studentName} (${d.studentRegNo}) · exit ${d.exitTime} · due back ${d.expectedReturn}`
      : `${d.studentName} (${d.studentRegNo}) · returned ${d.returnTime}${d.isLateReturn ? ' · LATE' : ''}`;

  return (
    <div className="scme-page">
      <PageHeader
        title="Security Gate Scanner"
        subtitle="Scan the student's QR or type their gate code to record campus exit and return"
      />

      <div className="scme-grid-2">
        <Card>
          <CardHeader title="Verify Gate Pass" />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Tabs tabs={SCAN_MODES} activeTab={mode} onChange={(m) => { setMode(m); setResult(null); }} />
            <form onSubmit={handleVerify} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 220px' }}>
                <Input
                  aria-label="QR token or gate code"
                  placeholder="Scan QR or type gate code (e.g. 38-AB12CD34)"
                  icon={<QrCode size={16} />}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  autoFocus
                />
              </div>
              <Button
                type="submit"
                loading={verifying}
                icon={mode === 'exit' ? <LogOut size={15} /> : <LogIn size={15} />}
              >
                {mode === 'exit' ? 'Record Exit' : 'Record Return'}
              </Button>
            </form>

            {result && (
              <div
                role="status"
                style={{
                  padding: 16,
                  borderRadius: 10,
                  border: `1px solid ${result.valid ? 'rgba(16,185,129,0.35)' : 'var(--brand-red-border)'}`,
                  background: result.valid ? 'var(--color-green-soft)' : 'var(--brand-red-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                {result.valid ? (
                  <ShieldCheck size={24} style={{ color: 'var(--color-green)', flexShrink: 0 }} />
                ) : (
                  <AlertTriangle size={24} style={{ color: 'var(--brand-red)', flexShrink: 0 }} />
                )}
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>
                    {result.valid ? 'ACCESS GRANTED' : 'ACCESS DENIED'}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    {result.valid ? grantedLine(result.data) : result.message}
                  </div>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>SESSION LOG</div>
              {logs.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>No scans recorded in this session yet.</div>
              ) : (
                logs.slice(0, 8).map((l, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--bg-muted)',
                      fontSize: 12.5,
                    }}
                  >
                    <span className="scme-mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {l.mode.toUpperCase()} · {l.code}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <span style={{ color: 'var(--text-muted)' }}>{l.time}</span>
                      <Badge variant={l.status === 'GRANTED' ? 'green' : 'red'}>{l.status}</Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title={`Students Currently Out (${outside.length})`}
            action={
              <Button variant="outline" size="sm" loading={checkingOverdue} icon={<RefreshCw size={14} />} onClick={runOverdueCheck}>
                Run overdue check
              </Button>
            }
          />
          <CardContent role="list" aria-label="Students currently out" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {outside.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Nobody is currently outside campus on a pass.</div>
            ) : (
              outside.map((p) => (
                <div
                  key={p.id}
                  role="listitem"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--bg-muted)',
                    fontSize: 12.5,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{p.student?.name || `Student #${p.student_id}`}</div>
                    <div style={{ color: 'var(--text-muted)' }}>
                      #{p.id} · {p.destination} · due {formatPassTime(p.expectedReturnTime)}
                    </div>
                  </div>
                  <GatePassStatusBadge status={p.status} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
