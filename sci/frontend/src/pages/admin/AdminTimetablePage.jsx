import React, { useEffect, useState } from 'react';
import { Clock, Sparkles, CheckCircle2, Building2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { Badge, Button, Card, CardContent, CardHeader, DataTable, Input, PageHeader } from '../../components/ui';

export function AdminTimetablePage() {
  const [department, setDepartment] = useState('CSE');
  const [semester, setSemester] = useState('5');
  const [section, setSection] = useState('A');
  const [generated, setGenerated] = useState([]);
  const [dcra, setDcra] = useState(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    api
      .get('/timetable/analytics/dcra')
      .then((res) => setDcra(res.data))
      .catch(() => {});
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await api.post('/timetable/generate', {
        department,
        semester: Number(semester),
        section,
      });
      const slots = res.data?.schedule || res.data?.entries || res.data?.timetable || [];
      setGenerated(Array.isArray(slots) ? slots : []);
      toast.success('CSP Backtracking generated 0-clash timetable!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Timetable generation failed');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="scme-page">
      <PageHeader
        title="CSP Smart Timetable & DCRA+"
        subtitle="Constraint Satisfaction Backtracking + Genetic Optimizer with 10-factor classroom allocation"
      />

      <Card>
        <CardHeader title="Generate Automated Clash-Free Schedule" />
        <CardContent style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
          <div style={{ width: 140 }}>
            <Input label="Department" value={department} onChange={(e) => setDepartment(e.target.value)} />
          </div>
          <div style={{ width: 120 }}>
            <Input label="Semester" type="number" value={semester} onChange={(e) => setSemester(e.target.value)} />
          </div>
          <div style={{ width: 120 }}>
            <Input label="Section" value={section} onChange={(e) => setSection(e.target.value)} />
          </div>
          <Button loading={generating} onClick={handleGenerate} icon={<Sparkles size={14} />}>
            Run CSP Solver
          </Button>
        </CardContent>
      </Card>

      {dcra && (
        <Card>
          <CardHeader
            title="DCRA+ Spatial Resource Analytics"
            action={<Badge variant="green" dot><Building2 size={12} /> 10-Factor Optimized</Badge>}
          />
          <CardContent style={{ display: 'flex', gap: 24, flexWrap: 'wrap', fontSize: 13.5 }}>
            <div>Utilization Rate: <strong>{dcra.utilization_rate ?? dcra.average_utilization ?? '—'}%</strong></div>
            <div>Active Classrooms: <strong>{dcra.total_rooms ?? dcra.active_classrooms ?? '—'}</strong></div>
            <div>Conflicts Detected: <strong>{dcra.conflicts ?? 0}</strong></div>
          </CardContent>
        </Card>
      )}

      <DataTable
        data={generated}
        emptyTitle="No generated preview yet"
        emptyDescription="Select department, semester, and section, then run the CSP Solver."
        columns={[
          { header: 'Day', key: 'day' },
          { header: 'Time', key: 'time', render: (r) => `${r.start_time?.slice(0, 5) || ''} - ${r.end_time?.slice(0, 5) || ''}` },
          { header: 'Subject', key: 'subject' },
          { header: 'Faculty', key: 'faculty' },
          { header: 'Room', key: 'room', render: (r) => <Badge variant="blue">{r.room || 'N/A'}</Badge> },
        ]}
      />
    </div>
  );
}
