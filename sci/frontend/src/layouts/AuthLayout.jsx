import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Button } from '../components/ui';

export function AuthLayout({ children }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '24px 20px',
        background: 'var(--bg-canvas)',
        position: 'relative',
      }}
    >
      <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 10 }}>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </Button>
      </div>

      <div style={{ width: '100%', maxWidth: 400, margin: 'auto 0' }}>
        {/* Minimal Brand Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 24,
            justifyContent: 'center',
          }}
        >
          <img
            src="/logo.png"
            alt="Smart Campus"
            style={{
              width: 32,
              height: 32,
              objectFit: 'contain',
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
            }}
          >
            Smart Campus
          </span>
        </div>

        {/* Centered Auth Card */}
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-default)',
            borderRadius: 'var(--radius-xl)',
            boxShadow: 'var(--shadow-md)',
            padding: '28px',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
