import React, { useState } from 'react';
import { Sparkles, X, Send, Maximize2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import api from '../../services/api/client';
import { ROUTES } from '../../constants/routes';
import { Button } from '../../components/ui';

export function FloatingCopilot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const sendMessage = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setLoading(true);
    try {
      const res = await api.post('/ai/chat', { message: text });
      const reply = res.data?.response || res.data?.reply || res.data?.message || 'No response received.';
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err.response?.data?.detail || 'Unable to reach GACB AI Copilot right now.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Copilot"
          style={{
            position: 'fixed',
            right: 22,
            bottom: 22,
            height: 44,
            padding: '0 16px',
            borderRadius: 9999,
            background: 'var(--brand-red)',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
            fontWeight: 600,
            boxShadow: 'var(--shadow-lg)',
            zIndex: 'var(--z-sticky)',
          }}
        >
          <Sparkles size={15} />
          AI Copilot
        </button>
      )}

      {open && (
        <div
          style={{
            position: 'fixed',
            right: 20,
            bottom: 20,
            width: 380,
            maxWidth: 'calc(100vw - 32px)',
            height: 500,
            maxHeight: 'calc(100vh - 90px)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-default)',
            borderRadius: 14,
            boxShadow: 'var(--shadow-lg)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            zIndex: 'var(--z-modal)',
          }}
        >
          <div
            style={{
              padding: '12px 14px',
              borderBottom: '1px solid var(--border-default)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={15} style={{ color: 'var(--brand-red)' }} />
              <span style={{ fontSize: 13.5, fontWeight: 600 }}>GACB AI Copilot</span>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <Button
                variant="ghost"
                size="icon"
                title="Open full screen"
                onClick={() => {
                  setOpen(false);
                  navigate(ROUTES.AI_ASSISTANT);
                }}
              >
                <Maximize2 size={14} />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setOpen(false)}>
                <X size={15} />
              </Button>
            </div>
          </div>

          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            {messages.length === 0 && (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '20px 8px', textAlign: 'center' }}>
                Ask about your timetable, attendance, faculty availability, or study roadmap.
              </div>
            )}
            {messages.map((m, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  padding: '9px 12px',
                  borderRadius: 10,
                  fontSize: 13,
                  lineHeight: 1.5,
                  background: m.role === 'user' ? 'var(--brand-red)' : 'var(--bg-muted)',
                  color: m.role === 'user' ? '#FFFFFF' : 'var(--text-primary)',
                  border: m.role === 'user' ? 'none' : '1px solid var(--border-default)',
                }}
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
              </div>
            ))}
            {loading && (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Thinking with live context...</div>
            )}
          </div>

          <form
            onSubmit={sendMessage}
            style={{
              padding: 10,
              borderTop: '1px solid var(--border-default)',
              display: 'flex',
              gap: 8,
            }}
          >
            <input
              className="ui-input"
              placeholder="Ask Smart Campus AI..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <Button type="submit" size="icon" loading={loading} aria-label="Send">
              <Send size={14} />
            </Button>
          </form>
        </div>
      )}
    </>
  );
}
