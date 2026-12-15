import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../../services/api/client';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  DataTable,
  MetricCard,
  PageHeader,
  ProgressBar,
} from '../../components/ui';
import { CheckSquare, AlertTriangle, Calendar } from 'lucide-react';

export function AttendancePage() {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [records, setRecords] = useState([]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [sumRes, recRes] = await Promise.allSettled([
        api.get('/attendance/summary'),
        api.get('/attendance/my-records'),
      ]);
      if (!active) return;
      if (sumRes.status === 'fulfilled') setSummary(sumRes.value.data);
      if (recRes.status === 'fulfilled') {
        const d = recRes.value.data;
        setRecords(Array.isArray(d) ? d : d?.records || []);
      }
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const subjects = Array.isArray(summary)
    ? summary
    : summary?.subjects || summary?.by_subject || [];
  const presentCount = Array.isArray(summary)
    ? summary.reduce((acc, s) => acc + Number(s.present ?? s.attended ?? 0), 0)
    : summary?.present_count ?? 0;
  const totalClasses = Array.isArray(summary)
    ? summary.reduce((acc, s) => acc + Number(s.total ?? s.totalClasses ?? 0), 0)
    : summary?.total_classes ?? 0;
  const overall = (
    Array.isArray(summary)
      ? totalClasses > 0
        ? (presentCount / totalClasses) * 100
        : 0
      : Number(summary?.overall_percentage ?? 0)
  ).toFixed(1);

  return (
    <div className="scme-page">
      <PageHeader
        title="My Attendance"
        subtitle="Subject-wise attendance tracking and 75% eligibility monitoring"
      />

      <div className="scme-grid-3">
        <MetricCard
          label="Overall Percentage"
          value={loading ? '—' : `${overall}%`}
          tone={Number(overall) >= 75 ? 'green' : 'red'}
          icon={<CheckSquare size={16} />}
        />
        <MetricCard
          label="Total Classes Attended"
          value={loading ? '—' : `${presentCount} / ${totalClasses}`}
          tone="blue"
          icon={<Calendar size={16} />}
        />
        <MetricCard
          label="Threshold Status"
          value={Number(overall) >= 75 ? 'Safe' : 'At Risk'}
          tone={Number(overall) >= 75 ? 'green' : 'amber'}
          icon={<AlertTriangle size={16} />}
        />
      </div>

      {subjects.length > 0 && (
        <div className="scme-grid-2">
          <Card>
            <CardHeader title="Subject-Wise Breakdown" />
            <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {subjects.map((s, idx) => {
                const pct = Number(s.percentage ?? 0);
                return (
                  <div key={s.subject || idx} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ fontWeight: 500 }}>{s.subject || s.subject_name}</span>
                      <span className="tabular-nums" style={{ fontWeight: 600 }}>
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                    <ProgressBar
                      value={pct}
                      color={pct >= 75 ? 'var(--color-green)' : 'var(--brand-red)'}
                    />
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Attendance Distribution" />
            <CardContent style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjects}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                  <XAxis dataKey="subject" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip />
                  <Bar dataKey="percentage" fill="#F21722" radius={999} maxBarSize={34} background={{ fill: 'var(--bg-muted)', radius: 999 }} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader title="Attendance Log" />
        <CardContent style={{ padding: 0 }}>
          <DataTable
            loading={loading}
            data={records}
            columns={[
              { header: 'Date', key: 'date', render: (r) => r.date?.slice(0, 10) || '—' },
              { header: 'Subject', key: 'subject', render: (r) => r.subject || r.subject_name || '—' },
              {
                header: 'Status',
                key: 'status',
                render: (r) => (
                  <Badge
                    variant={
                      r.status === 'present' ? 'green' : r.status === 'od' ? 'blue' : 'red'
                    }
                  >
                    {(r.status || 'unknown').toUpperCase()}
                  </Badge>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}
