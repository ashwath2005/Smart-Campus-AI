import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { Badge, Button, Card, CardContent, CardHeader, Input, Modal, PageHeader, Textarea } from '../../components/ui';

export function ForumPage() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', category: 'General' });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/forum/posts');
      const d = res.data;
      setPosts(Array.isArray(d) ? d : d?.posts || []);
    } catch {
      /* empty */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createPost = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    try {
      await api.post('/forum/posts', form);
      toast.success('Discussion posted!');
      setOpen(false);
      setForm({ title: '', content: '', category: 'General' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to post');
    }
  };

  return (
    <div className="scme-page">
      <PageHeader
        title="Campus Forum"
        subtitle="Peer Q&A, academic discussions, and technical threads"
        actions={
          <Button size="sm" icon={<Plus size={14} />} onClick={() => setOpen(true)}>
            New Thread
          </Button>
        }
      />

      {loading ? (
        <Card><CardContent>Loading forum threads...</CardContent></Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {posts.map((p) => (
            <Card key={p.id} interactive onClick={() => navigate(`/forum/${p.id}`)} style={{ cursor: 'pointer' }}>
              <CardHeader
                title={p.title}
                description={`By ${p.author_name || 'Campus Member'} · ${p.created_at?.slice(0, 10) || ''}`}
                action={<Badge variant="blue"><MessageSquare size={11} /> {p.category || 'General'}</Badge>}
              />
              <CardContent style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                {p.content?.slice(0, 200)}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Start Discussion Thread">
        <form onSubmit={createPost} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <Textarea label="Content" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} required />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Publish</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
