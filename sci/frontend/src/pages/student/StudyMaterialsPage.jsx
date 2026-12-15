import React, { useEffect, useState } from 'react';
import { BookOpen, Search, ExternalLink } from 'lucide-react';
import api from '../../services/api/client';
import { Badge, Button, Card, CardContent, EmptyState, Input, PageHeader } from '../../components/ui';

export function StudyMaterialsPage() {
  const [materials, setMaterials] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get('/study-materials')
      .then((res) => {
        if (!active) return;
        const d = res.data;
        setMaterials(Array.isArray(d) ? d : d?.materials || []);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const filtered = materials.filter((m) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      (m.title || '').toLowerCase().includes(q) ||
      (m.subject || '').toLowerCase().includes(q) ||
      (m.description || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="scme-page">
      <PageHeader
        title="Course Study Materials"
        subtitle="Faculty handouts, lecture notes, and syllabus resources"
        actions={
          <div style={{ width: 260 }}>
            <Input
              placeholder="Search materials..."
              icon={<Search size={14} />}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        }
      />

      {loading ? (
        <Card><CardContent>Loading study materials...</CardContent></Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={<BookOpen size={20} />}
              title="No materials found"
              description="No course handouts match your filter."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="scme-grid-3">
          {filtered.map((m) => (
            <Card key={m.id} interactive>
              <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <Badge variant="blue">{m.subject || 'Course'}</Badge>
                  <Badge variant="default">{m.file_type || 'PDF'}</Badge>
                </div>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{m.title}</div>
                <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', flex: 1 }}>
                  {m.description || 'Official course reference material.'}
                </p>
                {m.file_url && (
                  <a href={m.file_url} target="_blank" rel="noreferrer">
                    <Button variant="outline" size="sm" style={{ width: '100%' }} icon={<ExternalLink size={13} />}>
                      Open Resource
                    </Button>
                  </a>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
