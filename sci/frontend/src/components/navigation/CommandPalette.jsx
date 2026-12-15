import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getNavForRole } from '../../constants/navigation';
import './shell.css';

export function CommandPalette({ open, onClose }) {
  const [query, setQuery] = useState('');
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onClose('toggle');
      } else if (e.key === 'Escape' && open) {
        onClose(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const allItems = useMemo(() => {
    const sections = getNavForRole(user?.role);
    return sections.flatMap((sec) =>
      sec.items.map((item) => ({ ...item, category: sec.category }))
    );
  }, [user?.role]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (it) =>
        it.label.toLowerCase().includes(q) || it.category.toLowerCase().includes(q)
    );
  }, [allItems, query]);

  if (!open) return null;

  return (
    <div className="cmd-overlay" onClick={() => onClose(false)}>
      <div className="cmd-box" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-input-row">
          <Search size={16} style={{ color: 'var(--text-muted)' }} />
          <input
            autoFocus
            className="cmd-input"
            placeholder="Type a command or page name..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className="shell-kbd">ESC</span>
        </div>
        <div className="cmd-list">
          {filtered.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              No matching pages
            </div>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    navigate(item.path);
                    setQuery('');
                    onClose(false);
                  }}
                >
                  <Icon size={15} />
                  <span style={{ flex: 1, fontWeight: 500, color: 'var(--text-primary)' }}>
                    {item.label}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.category}</span>
                  <ArrowRight size={13} />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
