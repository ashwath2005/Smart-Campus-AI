import React, { useEffect, useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { useSubjects, subjectOptionLabel } from '../../hooks/useSubjects';
import { Badge, Button, Card, CardContent, CardHeader, DataTable, ErrorState, Input, PageHeader, Select } from '../../components/ui';

// Backend (routes/attendance.py):
//   GET  /attendance/students?department=   roster (faculty / hod / admin)
//   GET  /attendance/class-status?subject=&date=   { records: { [studentId]: 'present' | 'absent' } }
//   POST /attendance/mark-bulk { subject, date, records: [{ student_id, status }] }  (upserts)
const STATUSES = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'late', label: 'Late' },
  { value: 'od', label: 'On Duty' },
];

const today = () => new Date().toISOString().slice(0, 10);

export function MarkAttendancePage() {
  const { user } = useAuth();
  const { subjects, loading: subjectsLoading, error: subjectsError } = useSubjects(user?.id);
  const [subject, setSubject] = useState('');
  const [date, setDate] = useState(today());
  const [department, setDepartment] = useState(user?.department || '');
  const [students, setStudents] = useState([]);
  const [marks, setMarks] = useState({});
  const [alreadyRecorded, setAlreadyRecorded] = useState(0);
  const [loading, setLoading] = useState(false);
  // 'loading' | 'ready' | 'error': saving is only safe once the recorded marks are on screen.
  const [recordedState, setRecordedState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!subject && subjects.length) setSubject(subjects[0].name);
  }, [subjects, subject]);

  // Roster for the department.
  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get('/attendance/students', { params: department ? { department } : {} })
      .then((res) => active && setStudents(Array.isArray(res.data) ? res.data : []))
      .catch((err) => {
        if (active) {
          setStudents([]);
          toast.error(err.response?.data?.detail || 'Unable to load students');
        }
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [department]);

  // Pre-fill with what is already recorded for this class, everyone else defaults to present.
  useEffect(() => {
    setRecordedState('loading');
    if (!subject || !date || !students.length) return;
    let active = true;
    api
      .get('/attendance/class-status', { params: { subject, date } })
      .then((res) => {
        if (!active) return;
        const recorded = res.data?.records || {};
        setAlreadyRecorded(Object.keys(recorded).length);
        setMarks(Object.fromEntries(students.map((s) => [s.id, recorded[s.id] || 'present'])));
        setRecordedState('ready');
      })
      .catch(() => active && setRecordedState('error'));
    return () => {
      active = false;
    };
  }, [subject, date, students, attempt]);

  const counts = useMemo(() => {
    const vals = Object.values(marks);
    return { absent: vals.filter((v) => v === 'absent').length, total: vals.length };
  }, [marks]);

  const setAll = (value) => setMarks(Object.fromEntries(students.map((s) => [s.id, value])));

  const save = async () => {
    if (!subject || !students.length || recordedState !== 'ready') return;
    setSaving(true);
    try {
      const { data } = await api.post('/attendance/mark-bulk', {
        subject,
        date,
        records: students.map((s) => ({ student_id: s.id, status: marks[s.id] || 'present' })),
      });
      setAlreadyRecorded(data?.count ?? students.length);
      toast.success(`Attendance saved for ${data?.count ?? students.length} student(s)`);
    } catch (err) {
      const d = err.response?.data?.detail;
      toast.error(typeof d === 'string' ? d : 'Could not save attendance');
    } finally {
      setSaving(false);
    }
  };

  if (subjectsError) return <ErrorState description={subjectsError} />;

  return (
    <div className="scme-page">
      <PageHeader title="Mark Attendance" subtitle="Record class attendance; saving again for the same class updates it" />

      <Card>
        <CardContent style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
          <div style={{ flex: '2 1 260px' }}>
            <Select id="att-subject" label="Subject" value={subject} disabled={subjectsLoading} onChange={(e) => setSubject(e.target.value)}>
              {subjects.map((s) => (
                <option key={s.id} value={s.name}>
                  {subjectOptionLabel(s)}
                </option>
              ))}
            </Select>
          </div>
          <div style={{ flex: '1 1 160px' }}>
            <Input id="att-date" label="Date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div style={{ flex: '1 1 140px' }}>
            <Input id="att-dept" label="Department" placeholder="All" value={department} onChange={(e) => setDepartment(e.target.value.toUpperCase())} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          title={`Students (${students.length})`}
          description={recordedState !== 'ready' ? undefined : alreadyRecorded ? `${alreadyRecorded} already recorded for this class` : 'Not yet recorded for this class'}
          action={
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Button size="sm" variant="outline" onClick={() => setAll('present')}>All present</Button>
              <Button size="sm" variant="outline" onClick={() => setAll('absent')}>All absent</Button>
            </div>
          }
        />
        <CardContent style={{ padding: 0 }}>
          {recordedState === 'error' ? (
            <ErrorState
              title="Could not load the attendance already saved for this class"
              description="Saving is off so that existing records are not overwritten."
              onRetry={() => setAttempt((n) => n + 1)}
            />
          ) : (
          <DataTable
            loading={loading || (students.length > 0 && !!subject && recordedState === 'loading')}
            data={students}
            pageSize={50}
            emptyTitle="No students found"
            emptyDescription="Check the department filter."
            columns={[
              { header: 'Roll No.', key: 'roll_number', render: (r) => <span className="scme-mono">{r.roll_number}</span> },
              { header: 'Name', key: 'name' },
              {
                header: 'Status',
                key: 'status',
                render: (r) => (
                  <select
                    className="ui-select"
                    aria-label={`Attendance for ${r.name}`}
                    value={marks[r.id] || 'present'}
                    onChange={(e) => setMarks((m) => ({ ...m, [r.id]: e.target.value }))}
                  >
                    {STATUSES.map((st) => (
                      <option key={st.value} value={st.value}>{st.label}</option>
                    ))}
                  </select>
                ),
              },
            ]}
          />
          )}
        </CardContent>
      </Card>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <Badge variant="green">{counts.total - counts.absent} present</Badge>
          <Badge variant="red">{counts.absent} absent</Badge>
        </div>
        <Button loading={saving} disabled={!subject || !students.length || recordedState !== 'ready'} icon={<Save size={15} />} onClick={save}>
          Save Attendance
        </Button>
      </div>
    </div>
  );
}
