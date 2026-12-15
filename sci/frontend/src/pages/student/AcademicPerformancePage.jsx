import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../../services/api/client';
import { Badge, Card, CardContent, CardHeader, DataTable, PageHeader, Tabs } from '../../components/ui';

export function AcademicPerformancePage() {
  const [tab, setTab] = useState('internal');
  const [loading, setLoading] = useState(true);
  const [internalMarks, setInternalMarks] = useState([]);
  const [results, setResults] = useState([]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [intRes, semRes] = await Promise.allSettled([
        api.get('/students/internal-marks'),
        api.get('/students/semester-results'),
      ]);
      if (!active) return;
      if (intRes.status === 'fulfilled') {
        const d = intRes.value.data;
        setInternalMarks(Array.isArray(d) ? d : d?.marks || d?.internal_marks || []);
      }
      if (semRes.status === 'fulfilled') {
        const d = semRes.value.data;
        setResults(Array.isArray(d) ? d : d?.results || d?.semesters || []);
      }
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
        title="Academic Performance"
        subtitle="Internal assessment scores, semester GPA progression, and credit outcomes"
        actions={
          <Tabs
            tabs={[
              { id: 'internal', label: 'Internal Marks' },
              { id: 'results', label: 'Semester Results' },
            ]}
            activeTab={tab}
            onChange={setTab}
          />
        }
      />

      {results.length > 0 && (
        <Card>
          <CardHeader title="Semester Performance Trend" />
          <CardContent style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={results}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                <XAxis dataKey="semester" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <Tooltip />
                <Area type="monotone" dataKey="gpa" stroke="#F21722" fill="rgba(242,23,34,0.16)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {tab === 'internal' ? (
        <DataTable
          loading={loading}
          data={internalMarks}
          columns={[
            { header: 'Subject', key: 'subject', render: (r) => r.subject || r.subject_name || '—' },
            { header: 'CIA 1', key: 'cia1', render: (r) => r.cia1 ?? r.internal_1 ?? '—' },
            { header: 'CIA 2', key: 'cia2', render: (r) => r.cia2 ?? r.internal_2 ?? '—' },
            { header: 'Assignment', key: 'assignment', render: (r) => r.assignment ?? '—' },
            {
              header: 'Total',
              key: 'total',
              render: (r) => <Badge variant="blue">{r.total ?? r.marks ?? '—'}</Badge>,
            },
          ]}
        />
      ) : (
        <DataTable
          loading={loading}
          data={results}
          columns={[
            { header: 'Semester', key: 'semester' },
            { header: 'Subject', key: 'subject', render: (r) => r.subject || r.course_name || '—' },
            { header: 'Grade', key: 'grade', render: (r) => <Badge variant="green">{r.grade || '—'}</Badge> },
            { header: 'GPA / Credits', key: 'gpa', render: (r) => r.gpa ?? r.credits ?? '—' },
          ]}
        />
      )}
    </div>
  );
}
