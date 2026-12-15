import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckSquare,
  Clock,
  FileText,
  Brain,
  QrCode,
  Sparkles,
  ArrowRight,
  CalendarDays,
} from 'lucide-react';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { ROUTES } from '../../constants/routes';
import {
  Badge,
  Button,
  CapsuleBars,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  MetricCard,
  PageHeader,
  ProgressBar,
  Skeleton,
  WeekStrip,
} from '../../components/ui';

export function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [dash, setDash] = useState(null);
  const [todaySlots, setTodaySlots] = useState([]);
  const [attendance, setAttendance] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [learningProfile, setLearningProfile] = useState(null);
  const [resultsData, setResultsData] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const results = await Promise.allSettled([
        api.get('/students/dashboard'),
        api.get('/timetable/today'),
        api.get('/attendance/summary'),
        api.get('/assignments'),
        api.get('/learning-intelligence/profile'),
        api.get('/students/results'),
      ]);
      if (!active) return;

      if (results[0].status === 'fulfilled') setDash(results[0].value.data);
      if (results[1].status === 'fulfilled') {
        const t = results[1].value.data;
        setTodaySlots(Array.isArray(t) ? t : t?.slots || t?.timetable || []);
      }
      if (results[2].status === 'fulfilled') setAttendance(results[2].value.data);
      if (results[3].status === 'fulfilled') {
        const a = results[3].value.data;
        setAssignments(Array.isArray(a) ? a : a?.assignments || []);
      }
      if (results[4].status === 'fulfilled') setLearningProfile(results[4].value.data);
      if (results[5].status === 'fulfilled') setResultsData(results[5].value.data);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const computedAttFromList = Array.isArray(attendance) && attendance.length
    ? (attendance.reduce((s, r) => s + Number(r.present || 0), 0) /
        Math.max(1, attendance.reduce((s, r) => s + Number(r.total || 0), 0))) * 100
    : null;
  const attPct = Number(
    dash?.attendancePercentage ?? attendance?.overall_percentage ?? computedAttFromList ?? dash?.attendance_percentage ?? 0
  ).toFixed(1);
  const cgpa =
    dash?.cgpa ??
    dash?.academic_summary?.cgpa ??
    resultsData?.cgpa ??
    (Array.isArray(resultsData) ? resultsData[0]?.cgpa : null) ??
    '—';
  const pendingAssignments = assignments.filter((a) => !a.submitted && a.status !== 'submitted');
  const archetype =
    learningProfile?.archetype ||
    learningProfile?.learning_style ||
    learningProfile?.profile?.learning_style ||
    learningProfile?.cognitive_profile?.learning_style ||
    'Analyzing';

  return (
    <div className="scme-page">
      <PageHeader
        hero
        accent={user?.name?.split(' ')[0] || 'Student'}
        title={`Welcome back, ${user?.name?.split(' ')[0] || 'Student'}`}
        subtitle={`${user?.department || 'CSE'} · Semester ${user?.semester || '—'} · Real-time academic & cognitive overview`}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={<QrCode size={14} />}
              onClick={() => navigate(ROUTES.GATE_PASS)}
            >
              Gate Pass
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Sparkles size={14} />}
              onClick={() => navigate(ROUTES.AI_ASSISTANT)}
            >
              Ask AI Copilot
            </Button>
          </>
        }
      />

      {/* KPI Metrics */}
      <div className="scme-grid-4">
        <MetricCard
          label="Overall Attendance"
          value={loading ? '—' : `${attPct}%`}
          tone={Number(attPct) >= 75 ? 'green' : 'red'}
          icon={<CheckSquare size={16} />}
          sub={Number(attPct) >= 75 ? 'Above 75% requirement' : 'Below 75% threshold'}
        />
        <MetricCard
          label="Academic CGPA"
          value={loading ? '—' : cgpa}
          tone="blue"
          icon={<CalendarDays size={16} />}
          sub={dash?.section ? `Section ${dash.section}` : 'Current standing'}
        />
        <MetricCard
          label="Pending Assignments"
          value={loading ? '—' : pendingAssignments.length}
          tone={pendingAssignments.length > 0 ? 'amber' : 'green'}
          icon={<FileText size={16} />}
          sub={`${assignments.length} total active`}
        />
        <MetricCard
          label="CLPA Archetype"
          value={loading ? '—' : archetype}
          tone="red"
          icon={<Brain size={16} />}
          sub="Adaptive cognitive profile"
        />
      </div>

      {/* Main Content Grid */}
      <div className="scme-grid-main">
        {/* Today's Timetable */}
        <Card>
          <CardHeader
            title="Today's Timetable"
            description="Live schedule synchronized with faculty availability"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(ROUTES.TIMETABLE)}
              >
                Full Week <ArrowRight size={13} />
              </Button>
            }
          />
          <CardContent>
            <WeekStrip />
            {loading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Skeleton height={44} />
                <Skeleton height={44} />
                <Skeleton height={44} />
              </div>
            ) : todaySlots.length === 0 ? (
              <EmptyState
                icon={<Clock size={18} />}
                title="No classes scheduled today"
                description="Your timetable has no active sessions for today."
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {todaySlots.slice(0, 6).map((slot, idx) => (
                  <div
                    key={slot.id || idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: 'var(--bg-muted)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <span
                        className="scme-mono"
                        style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}
                      >
                        {slot.start_time?.slice(0, 5) || slot.time || `P${idx + 1}`}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div className="scme-truncate" style={{ fontSize: 13.5, fontWeight: 600 }}>
                          {slot.subject || slot.subject_name || 'Session'}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          {slot.faculty || slot.faculty_name || 'Faculty'} ·{' '}
                          {slot.room || slot.classroom || 'Room TBA'}
                        </div>
                      </div>
                    </div>
                    <Badge variant={slot.subject === 'Lunch Break' ? 'default' : 'blue'}>
                      {slot.room || 'Active'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Column: Assignments & Learning Recommendations */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <CardHeader
              title="Attendance Health"
              action={
                <Button variant="ghost" size="sm" onClick={() => navigate(ROUTES.ATTENDANCE)}>
                  Details
                </Button>
              }
            />
            <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span style={{ color: 'var(--text-secondary)' }}>Institutional Minimum</span>
                <strong className="tabular-nums">{attPct}% / 75%</strong>
              </div>
              <ProgressBar
                value={Number(attPct)}
                color={Number(attPct) >= 75 ? 'var(--color-green)' : 'var(--brand-red)'}
              />
              {Array.isArray(attendance) && attendance.length > 0 && (
                <CapsuleBars
                  label="Attendance by subject"
                  threshold={75}
                  items={attendance.slice(0, 6).map((r) => ({
                    label: r.subject,
                    value: r.percentage ?? (Number(r.present || 0) / Math.max(1, Number(r.total || 0))) * 100,
                  }))}
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title="Pending Assignments"
              action={
                <Button variant="ghost" size="sm" onClick={() => navigate(ROUTES.ASSIGNMENTS)}>
                  View All
                </Button>
              }
            />
            <CardContent>
              {loading ? (
                <Skeleton height={60} />
              ) : pendingAssignments.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  All caught up — no pending submissions.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {pendingAssignments.slice(0, 4).map((a) => (
                    <div
                      key={a.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-muted)',
                        fontSize: 13,
                      }}
                    >
                      <span className="scme-truncate" style={{ fontWeight: 500 }}>
                        {a.title}
                      </span>
                      <Badge variant="amber">{a.due_date?.slice(0, 10) || 'Due'}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
