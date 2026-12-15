import React, { useEffect, useState } from 'react';
import { Sparkles, Send, Trash2, Plus, MessageSquare } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { Badge, Button, Card, CardContent, CardHeader, PageHeader } from '../../components/ui';

const SUGGESTED_PROMPTS = [
  'What is my timetable for today?',
  'Summarize my current attendance status and risk areas',
  'Which faculty members are currently available?',
  'Create a 3-day priority revision plan for upcoming exams',
];

export function AICopilotPage() {
  const { user } = useAuth();
  const [history, setHistory] = useState([]);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const loadHistory = async () => {
    try {
      const res = await api.get('/ai/chat-history');
      const d = res.data;
      setHistory(Array.isArray(d) ? d : d?.conversations || d?.history || []);
    } catch {
      /* empty */
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    if (!textOverride) setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setLoading(true);
    try {
      const res = await api.post('/ai/chat', { message: text });
      const reply = res.data?.response || res.data?.reply || res.data?.message || 'No response received.';
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
      loadHistory();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'AI Copilot request failed');
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Unable to reach Gemini 2.5 Flash GACB service.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const deleteConv = async (id) => {
    try {
      await api.delete(`/ai/chat-history/${id}`);
      loadHistory();
    } catch {
      /* empty */
    }
  };

  return (
    <div className="scme-page">
      <PageHeader
        title="GACB AI Copilot"
        subtitle={`Context-bound Gemini 2.5 Flash assistant · Role-scoped for ${user?.role?.toUpperCase() || 'USER'}`}
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={<Plus size={14} />}
            onClick={() => setMessages([])}
          >
            New Chat
          </Button>
        }
      />

      <div className="scme-grid-main">
        {/* Chat Workspace */}
        <Card style={{ minHeight: 540 }}>
          <CardHeader
            title="Live Context-Bound Conversation"
            action={<Badge variant="red" dot>Gemini 2.5 Flash</Badge>}
          />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 14, height: 480 }}>
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                paddingRight: 4,
              }}
            >
              {messages.length === 0 ? (
                <div style={{ margin: 'auto', textAlign: 'center', maxWidth: 460 }}>
                  <Sparkles size={28} style={{ color: 'var(--brand-red)', marginBottom: 10 }} />
                  <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>
                    Ask anything about your live campus state
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
                    GACB compiles your real-time timetable, attendance, faculty availability, and notices in &lt;25 ms.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                    {SUGGESTED_PROMPTS.map((p) => (
                      <Button key={p} variant="outline" size="sm" onClick={() => sendMessage(p)}>
                        {p}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={idx}
                    style={{
                      alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                      maxWidth: '82%',
                      padding: '10px 14px',
                      borderRadius: 10,
                      fontSize: 13.5,
                      lineHeight: 1.55,
                      background: m.role === 'user' ? 'var(--brand-red)' : 'var(--bg-muted)',
                      color: m.role === 'user' ? '#FFFFFF' : 'var(--text-primary)',
                      border: m.role === 'user' ? 'none' : '1px solid var(--border-default)',
                    }}
                  >
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                  </div>
                ))
              )}
              {loading && (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Compiling live SQL context &amp; querying Gemini 2.5 Flash...
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              style={{ display: 'flex', gap: 8, paddingTop: 10, borderTop: '1px solid var(--border-default)' }}
            >
              <input
                className="ui-input"
                placeholder="Ask about timetable, attendance, faculty, or study roadmaps..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <Button type="submit" loading={loading} icon={<Send size={14} />}>
                Send
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Conversation History */}
        <Card>
          <CardHeader title="Recent Conversations" />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {history.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No saved conversations yet.</div>
            ) : (
              history.slice(0, 10).map((h, idx) => (
                <div
                  key={h.id || idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--bg-muted)',
                    fontSize: 12.5,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <MessageSquare size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    <span className="scme-truncate">{h.title || h.preview || h.message || `Session #${idx + 1}`}</span>
                  </div>
                  {h.id && (
                    <Button variant="ghost" size="icon" onClick={() => deleteConv(h.id)}>
                      <Trash2 size={13} />
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
