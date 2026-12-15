import React, { useEffect, useState } from 'react';
import { FileText, Upload, CheckCircle2 } from 'lucide-react';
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

export function AssignmentsPage() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [submissionText, setSubmissionText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/assignments');
      const d = res.data;
      setAssignments(Array.isArray(d) ? d : d?.assignments || []);
    } catch {
      toast.error('Failed to load assignments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selected || !submissionText.trim()) return;
    setSubmitting(true);
    try {
      await api.post(`/assignments/${selected.id}/submit`, {
        content: submissionText.trim(),
        submission_text: submissionText.trim(),
      });
      toast.success('Assignment submitted!');
      setSelected(null);
      setSubmissionText('');
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = assignments.filter((a) => {
    if (filter === 'pending') return !a.submitted && a.status !== 'submitted';
    if (filter === 'submitted') return a.submitted || a.status === 'submitted';
    return true;
  });

  return (
    <div className="scme-page">
      <PageHeader
        title="Assignments"
        subtitle="Coursework deadlines, submissions, and faculty grading status"
        actions={
          <Tabs
            tabs={[
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Pending' },
              { id: 'submitted', label: 'Submitted' },
            ]}
            activeTab={filter}
            onChange={setFilter}
          />
        }
      />

      <DataTable
        loading={loading}
        data={filtered}
        columns={[
          {
            header: 'Title',
            key: 'title',
            render: (r) => (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileText size={15} style={{ color: 'var(--brand-red)' }} />
                <div>
                  <div style={{ fontWeight: 600 }}>{r.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {r.subject || r.subject_name || 'Coursework'}
                  </div>
                </div>
              </div>
            ),
          },
          { header: 'Due Date', key: 'due_date', render: (r) => r.due_date?.slice(0, 10) || '—' },
          {
            header: 'Status',
            key: 'status',
            render: (r) =>
              r.submitted || r.status === 'submitted' ? (
                <Badge variant="green" dot>Submitted</Badge>
              ) : (
                <Badge variant="amber" dot>Pending</Badge>
              ),
          },
          {
            header: 'Action',
            key: 'action',
            render: (r) =>
              user?.role === 'student' && !r.submitted && r.status !== 'submitted' ? (
                <Button
                  size="sm"
                  variant="outline"
                  icon={<Upload size={13} />}
                  onClick={() => setSelected(r)}
                >
                  Submit
                </Button>
              ) : (
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  <CheckCircle2 size={14} style={{ verticalAlign: 'middle' }} /> Done
                </span>
              ),
          },
        ]}
      />

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Submit: ${selected?.title || ''}`}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Textarea
            label="Submission Notes / Link"
            placeholder="Paste your repository URL, answer summary, or notes..."
            value={submissionText}
            onChange={(e) => setSubmissionText(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="outline" onClick={() => setSelected(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Confirm Submission
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
