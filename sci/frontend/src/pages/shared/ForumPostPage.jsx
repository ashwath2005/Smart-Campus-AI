import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { Button, Card, CardContent, CardHeader, PageHeader, Textarea } from '../../components/ui';

export function ForumPostPage() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [comment, setComment] = useState('');

  const load = async () => {
    try {
      const res = await api.get(`/forum/posts/${postId}`);
      setPost(res.data);
    } catch {
      /* empty */
    }
  };

  useEffect(() => {
    load();
  }, [postId]);

  const addComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    try {
      await api.post(`/forum/posts/${postId}/replies`, { body: comment.trim() });
      setComment('');
      toast.success('Reply added');
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to reply');
    }
  };

  return (
    <div className="scme-page">
      <PageHeader
        title={post?.title || 'Forum Thread'}
        actions={
          <Button variant="outline" size="sm" icon={<ArrowLeft size={14} />} onClick={() => navigate('/forum')}>
            Back to Forum
          </Button>
        }
      />
      {post && (
        <>
          <Card>
            <CardHeader title={post.title} description={`Posted by ${post.author_name || 'Member'}`} />
            <CardContent style={{ fontSize: 14, lineHeight: 1.6 }}>{post.body || post.content}</CardContent>
          </Card>

          <Card>
            <CardHeader title={`Replies (${post.replies?.length || 0})`} />
            <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(post.replies || []).map((c, idx) => (
                <div
                  key={c.id || idx}
                  style={{ padding: 12, borderRadius: 8, background: 'var(--bg-muted)', fontSize: 13.5 }}
                >
                  <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 4 }}>{c.author_name || 'Member'}</div>
                  <div>{c.body}</div>
                </div>
              ))}
              <form onSubmit={addComment} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Textarea placeholder="Write a reply..." value={comment} onChange={(e) => setComment(e.target.value)} />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button type="submit" size="sm" icon={<Send size={13} />}>Reply</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
