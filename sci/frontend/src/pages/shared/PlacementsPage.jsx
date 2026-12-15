import React, { useEffect, useState } from 'react';
import { Briefcase, Sparkles, Building2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { Badge, Button, Card, CardContent, CardHeader, EmptyState, PageHeader, Tabs } from '../../components/ui';

export function PlacementsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('drives');
  const [drives, setDrives] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [matchResult, setMatchResult] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [dRes, cRes] = await Promise.allSettled([
        api.get('/placements'),
        api.get('/placements/companies'),
      ]);
      if (!active) return;
      if (dRes.status === 'fulfilled') {
        const d = dRes.value.data;
        setDrives(Array.isArray(d) ? d : d?.drives || d?.placements || []);
      }
      if (cRes.status === 'fulfilled') {
        const c = cRes.value.data;
        setCompanies(Array.isArray(c) ? c : c?.companies || []);
      }
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const checkMatch = async (id) => {
    try {
      const res = await api.get(`/placements-ai/${id}/match-score`);
      setMatchResult((prev) => ({ ...prev, [id]: res.data }));
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Matchmaker unavailable');
    }
  };

  const applyDrive = async (id) => {
    try {
      await api.post(`/placements/${id}/apply`);
      toast.success('Application submitted!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Application failed');
    }
  };

  return (
    <div className="scme-page">
      <PageHeader
        title="Placements & DSEA Skill Matchmaker"
        subtitle="Campus recruitment drives, company profiles, and fuzzy bigram skill alignment"
        actions={
          <Tabs
            tabs={[
              { id: 'drives', label: 'Active Drives' },
              { id: 'companies', label: 'Companies' },
            ]}
            activeTab={tab}
            onChange={setTab}
          />
        }
      />

      {loading ? (
        <Card><CardContent>Loading placement drives...</CardContent></Card>
      ) : tab === 'drives' ? (
        drives.length === 0 ? (
          <Card>
            <CardContent>
              <EmptyState icon={<Briefcase size={20} />} title="No placement drives" description="No active drives posted yet." />
            </CardContent>
          </Card>
        ) : (
          <div className="scme-grid-3">
            {drives.map((d) => {
              const match = matchResult[d.id];
              return (
                <Card key={d.id} interactive>
                  <CardHeader
                    title={d.company_name || d.title}
                    description={d.role || d.job_role || 'Software Engineer'}
                    action={<Badge variant="green">{d.package || d.ctc || 'CTC TBA'}</Badge>}
                  />
                  <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {d.description || 'Campus recruitment drive.'}
                    </div>
                    {match && (
                      <div style={{ padding: 8, borderRadius: 8, background: 'var(--bg-muted)', fontSize: 12.5 }}>
                        DSEA Match Score: <strong>{match.match_score ?? match.score ?? '—'}%</strong>
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                      <Button variant="outline" size="sm" icon={<Sparkles size={13} />} onClick={() => checkMatch(d.id)}>
                        DSEA Match
                      </Button>
                      {user?.role === 'student' && (
                        <Button size="sm" onClick={() => applyDrive(d.id)}>
                          Apply
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <div className="scme-grid-3">
          {companies.map((c) => (
            <Card key={c.id} interactive>
              <CardHeader
                title={c.name}
                description={c.industry || 'Technology'}
                action={<Building2 size={16} style={{ color: 'var(--text-muted)' }} />}
              />
              <CardContent style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {c.description || 'Recruiting partner.'}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
