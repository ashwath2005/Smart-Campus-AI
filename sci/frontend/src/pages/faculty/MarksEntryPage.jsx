import React, { useEffect, useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { useSubjects, subjectOptionLabel } from '../../hooks/useSubjects';
import { Badge, Button, Card, CardContent, CardHeader, DataTable, ErrorState, Input, PageHeader, Select } from '../../components/ui';

// Backend (routes/internal_marks.py, faculty / hod / admin):
//   GET  /internal-marks/roster?subject_name=&exam_type=&semester=&department=
//        -> { students: [{ student_id, name, roll_number, marks_obtained, max_marks, recorded }] }
//   POST /internal-marks/batch-save { subject_name, exam_type, semester, max_marks, entries: [{ student_id, marks_obtained }] }
const EXAMS = [
  { value: 'cat1', label: 'CAT 1' },
  { value: 'cat2', label: 'CAT 2' },
  { value: 'cat3', label: 'CAT 3' },
  { value: 'model', label: 'Model Exam' },
  { value: 'assignment', label: 'Assignment' },
];

export function MarksEntryPage() {
  const { user } = useAuth();
  const { subjects, loading: subjectsLoading, error: subjectsError } = useSubjects(user?.id);
  const [subjectId, setSubjectId] = useState('');
  const [examType, setExamType] = useState('cat1');
  const [maxMarks, setMaxMarks] = useState(50);
  const [department, setDepartment] = useState(user?.department || '');
  const [roster, setRoster] = useState([]);
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const subject = subjects.find((s) => String(s.id) === String(subjectId));

  useEffect(() => {
    if (!subjectId && subjects.length) setSubjectId(String(subjects[0].id));
  }, [subjects, subjectId]);

  useEffect(() => {
    if (!subject) return;
    let active = true;
    setLoading(true);
    api
      .get('/internal-marks/roster', {
        params: {
          subject_name: subject.name,
          exam_type: examType,
          semester: subject.semester || 1,
          ...(department ? { department } : {}),
        },
      })
      .then((res) => {
        if (!active) return;
        const list = res.data?.students || [];
        setRoster(list);
        setValues(Object.fromEntries(list.map((s) => [s.student_id, s.marks_obtained ?? ''])));
        const recordedMax = list.find((s) => s.recorded)?.max_marks;
        if (recordedMax) setMaxMarks(recordedMax);
      })
      .catch((err) => {
        if (active) {
          setRoster([]);
          toast.error(err.response?.data?.detail || 'Unable to load roster');
        }
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [subject, examType, department]);

  const max = Number(maxMarks);
  const invalidIds = useMemo(
    () =>
      Object.entries(values)
        .filter(([, v]) => v !== '' && (Number.isNaN(Number(v)) || Number(v) < 0 || Number(v) > max))
        .map(([id]) => id),
    [values, max]
  );
  const filled = Object.values(values).filter((v) => v !== '').length;

  const save = async () => {
    if (!subject) return;
    if (!(max > 0)) {
      toast.error('Maximum marks must be greater than 0');
      return;
    }
    if (invalidIds.length) {
      toast.error(`Marks must be between 0 and ${max}`);
      return;
    }
    const entries = Object.entries(values)
      .filter(([, v]) => v !== '')
      .map(([id, v]) => ({ student_id: Number(id), marks_obtained: Number(v) }));
    if (!entries.length) {
      toast.error('Enter marks for at least one student');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post('/internal-marks/batch-save', {
        subject_name: subject.name,
        exam_type: examType,
        semester: subject.semester || 1,
        max_marks: max,
        entries,
      });
      toast.success(data?.message || `Saved marks for ${entries.length} student(s)`);
      setRoster((r) => r.map((s) => (values[s.student_id] !== '' ? { ...s, recorded: true } : s)));
    } catch (err) {
      const d = err.response?.data?.detail;
      toast.error(typeof d === 'string' ? d : 'Could not save marks');
    } finally {
      setSaving(false);
    }
  };

  if (subjectsError) return <ErrorState description={subjectsError} />;

  return (
    <div className="scme-page">
      <PageHeader title="Internal Marks Entry" subtitle="Enter or update CAT, model and assignment marks; students are notified" />

      <Card>
        <CardContent style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
          <div style={{ flex: '2 1 260px' }}>
            <Select id="marks-subject" label="Subject" value={subjectId} disabled={subjectsLoading} onChange={(e) => setSubjectId(e.target.value)}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {subjectOptionLabel(s)}
                </option>
              ))}
            </Select>
          </div>
          <div style={{ flex: '1 1 150px' }}>
            <Select id="marks-exam" label="Assessment" value={examType} options={EXAMS} onChange={(e) => setExamType(e.target.value)} />
          </div>
          <div style={{ flex: '1 1 110px' }}>
            <Input id="marks-max" label="Max Marks" type="number" min="1" value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} />
          </div>
          <div style={{ flex: '1 1 130px' }}>
            <Input id="marks-dept" label="Department" placeholder="All" value={department} onChange={(e) => setDepartment(e.target.value.toUpperCase())} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          title={`Students (${roster.length})`}
          description={`${filled} of ${roster.length} entered`}
          action={invalidIds.length ? <Badge variant="red">{invalidIds.length} out of range</Badge> : null}
        />
        <CardContent style={{ padding: 0 }}>
          <DataTable
            loading={loading}
            data={roster}
            pageSize={50}
            emptyTitle="No students found"
            emptyDescription="Check the department filter."
            columns={[
              { header: 'Roll No.', key: 'roll_number', render: (r) => <span className="scme-mono">{r.roll_number}</span> },
              { header: 'Name', key: 'name' },
              {
                header: `Marks / ${maxMarks || '—'}`,
                key: 'marks',
                render: (r) => (
                  <input
                    className="ui-input"
                    type="number"
                    min="0"
                    max={maxMarks}
                    step="0.5"
                    inputMode="decimal"
                    aria-label={`Marks for ${r.name}`}
                    aria-invalid={invalidIds.includes(String(r.student_id))}
                    style={{ maxWidth: 110 }}
                    value={values[r.student_id] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [r.student_id]: e.target.value }))}
                  />
                ),
              },
              {
                header: 'Saved',
                key: 'recorded',
                render: (r) => <Badge variant={r.recorded ? 'green' : 'default'}>{r.recorded ? 'Saved' : 'Not saved'}</Badge>,
              },
            ]}
          />
        </CardContent>
      </Card>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button loading={saving} disabled={!subject || !roster.length} icon={<Save size={15} />} onClick={save}>
          Save Marks
        </Button>
      </div>
    </div>
  );
}
