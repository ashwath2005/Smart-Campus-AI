import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Brain, Sparkles, Target, CheckCircle2, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  MetricCard,
  PageHeader,
  ProgressBar,
  Tabs,
} from '../../components/ui';

export function LearningIntelligencePage() {
  const [tab, setTab] = useState('clpa');
  const [profile, setProfile] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [plans, setPlans] = useState([]);
  const [quizTopic, setQuizTopic] = useState('Data Structures');
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [genLoading, setGenLoading] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    const [profRes, predRes, planRes] = await Promise.allSettled([
      api.get('/learning-intelligence/profile'),
      api.get('/academic-risk/predict'),
      api.get('/ai/study-plans'),
    ]);
    if (profRes.status === 'fulfilled') setProfile(profRes.value.data);
    if (predRes.status === 'fulfilled') setPrediction(predRes.value.data);
    if (planRes.status === 'fulfilled') {
      const d = planRes.value.data;
      setPlans(Array.isArray(d) ? d : d?.plans || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const generatePlan = async () => {
    setGenLoading(true);
    try {
      await api.post('/ai/study-plan', {
        goal: 'Prepare for upcoming semester exams using ALRA priority',
        hours_per_day: 3,
      });
      toast.success('Adaptive study roadmap generated!');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not generate study plan');
    } finally {
      setGenLoading(false);
    }
  };

  const generateQuiz = async () => {
    if (!quizTopic.trim()) return;
    setGenLoading(true);
    setQuizResult(null);
    setAnswers({});
    try {
      const res = await api.post('/quiz/generate', {
        topic: quizTopic.trim(),
        num_questions: 5,
        difficulty: 'medium',
      });
      setQuiz(res.data);
      toast.success('ICQEA diagnostic quiz ready');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Quiz generation failed');
    } finally {
      setGenLoading(false);
    }
  };

  const submitQuiz = async () => {
    if (!quiz?.id && !quiz?.quiz_id) return;
    const qid = quiz.id || quiz.quiz_id;
    try {
      const res = await api.post(`/quiz/submit/${qid}`, { answers });
      setQuizResult(res.data);
      toast.success('Quiz evaluated!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Submission failed');
    }
  };

  // Ebbinghaus decay curve points from KDPA stability if available
  const decayData = profile?.decay_curve || [
    { day: 'Day 0', retention: 100 },
    { day: 'Day 1', retention: 78 },
    { day: 'Day 3', retention: 62 },
    { day: 'Day 5', retention: 48 },
    { day: 'Day 7', retention: 39 },
  ];

  return (
    <div className="scme-page">
      <PageHeader
        title="Learning Intelligence"
        subtitle="CLPA Cognitive Profiling · KDPA Ebbinghaus Decay · ALRA Roadmaps · ICQEA Quizzes"
        actions={
          <Tabs
            tabs={[
              { id: 'clpa', label: 'CLPA & KDPA' },
              { id: 'alra', label: 'ALRA Roadmap' },
              { id: 'icqea', label: 'ICQEA Quizzes' },
            ]}
            activeTab={tab}
            onChange={setTab}
          />
        }
      />

      <div className="scme-grid-4">
        <MetricCard
          label="CLPA Archetype"
          value={loading ? '—' : profile?.archetype || profile?.learning_style || 'Consistent'}
          tone="red"
          icon={<Brain size={16} />}
        />
        <MetricCard
          label="Retention Score (KDPA)"
          value={loading || profile?.retention_score == null ? '—' : `${profile.retention_score}%`}
          tone="blue"
          icon={<Sparkles size={16} />}
        />
        <MetricCard
          label="Risk Assessment (ALRA)"
          value={loading ? '—' : prediction?.riskLevel || '—'}
          tone={prediction?.statusColor === 'red' ? 'red' : prediction?.statusColor === 'amber' ? 'amber' : 'green'}
          icon={<AlertTriangle size={16} />}
        />
        <MetricCard
          label="Predicted GPA"
          value={loading ? '—' : prediction?.predictedSGPA ?? '—'}
          tone="green"
          icon={<Target size={16} />}
        />
      </div>

      {tab === 'clpa' && (
        <div className="scme-grid-2">
          <Card>
            <CardHeader title="KDPA Ebbinghaus Retention Decay Curve" />
            <CardContent style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={decayData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="retention" stroke="#F21722" strokeWidth={2.5} dot />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Telemetry & Dimension Scores" />
            <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {Object.entries(profile?.scores || { Practical: 72, Reading: 64, Analytical: 81, Consistent: 77 }).map(
                ([k, v]) => (
                  <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span>{k}</span>
                      <strong className="tabular-nums">{Number(v).toFixed(0)}%</strong>
                    </div>
                    <ProgressBar value={Number(v)} color="#2563EB" />
                  </div>
                )
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'alra' && (
        <Card>
          <CardHeader
            title="ALRA Adaptive Exam Roadmaps"
            action={
              <Button size="sm" loading={genLoading} onClick={generatePlan} icon={<Sparkles size={14} />}>
                Generate Roadmap
              </Button>
            }
          />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {plans.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                No study roadmaps yet. Click Generate Roadmap to build an ALRA schedule.
              </div>
            ) : (
              plans.map((p) => (
                <div
                  key={p.id}
                  style={{
                    padding: 14,
                    borderRadius: 8,
                    background: 'var(--bg-muted)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong>{p.title || p.goal || 'Study Roadmap'}</strong>
                    <Badge variant={p.is_active ? 'green' : 'default'}>
                      {p.is_active ? 'Active' : 'Saved'}
                    </Badge>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {p.summary || 'Balanced daily milestones prioritized by credit weight & attendance.'}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'icqea' && (
        <Card>
          <CardHeader
            title="ICQEA Diagnostic Quiz Generator"
            action={
              <div style={{ display: 'flex', gap: 8 }}>
                <Input
                  placeholder="Topic..."
                  value={quizTopic}
                  onChange={(e) => setQuizTopic(e.target.value)}
                />
                <Button loading={genLoading} onClick={generateQuiz}>
                  Generate
                </Button>
              </div>
            }
          />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {!quiz ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Enter a course topic and click Generate to launch a schema-validated diagnostic quiz.
              </div>
            ) : (
              <>
                {(quiz.questions || []).map((q, idx) => (
                  <div
                    key={q.id || idx}
                    style={{
                      padding: 14,
                      borderRadius: 8,
                      background: 'var(--bg-muted)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 8 }}>
                      {idx + 1}. {q.question}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {(q.options || []).map((opt) => (
                        <label
                          key={opt}
                          style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}
                        >
                          <input
                            type="radio"
                            name={`q-${idx}`}
                            checked={answers[idx] === opt}
                            onChange={() => setAnswers((prev) => ({ ...prev, [idx]: opt }))}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  {quizResult ? (
                    <Badge variant="green" dot>
                      <CheckCircle2 size={13} /> Score: {quizResult.score ?? quizResult.percentage ?? 'Evaluated'}
                    </Badge>
                  ) : (
                    <span />
                  )}
                  <Button onClick={submitQuiz}>Submit Quiz</Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
