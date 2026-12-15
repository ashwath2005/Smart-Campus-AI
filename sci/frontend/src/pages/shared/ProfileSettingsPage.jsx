import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Sun, Moon, Lock, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { ROLE_LABELS } from '../../constants/roles';
import { ROUTES } from '../../constants/routes';
import { Badge, Button, Card, CardContent, CardHeader, PageHeader } from '../../components/ui';

export function ProfileSettingsPage() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  return (
    <div className="scme-page">
      <PageHeader
        title="Profile & Preferences"
        subtitle="Account identity, theme appearance, and security settings"
      />

      <div className="scme-grid-2">
        <Card>
          <CardHeader
            title="Account Identity"
            action={<Badge variant="red">{ROLE_LABELS[user?.role] || user?.role}</Badge>}
          />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13.5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <User size={16} style={{ color: 'var(--text-muted)' }} />
              <strong>{user?.name || 'Campus User'}</strong>
            </div>
            <div>Email: <span className="scme-mono">{user?.email}</span></div>
            <div>Department: <strong>{user?.department || '—'}</strong></div>
            <div>
              <Button
                variant="outline"
                size="sm"
                icon={<Lock size={14} />}
                onClick={() => navigate(ROUTES.CHANGE_PASSWORD)}
              >
                Change Password
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Appearance Theme" description="Switch between Dark and Light enterprise themes" />
          <CardContent style={{ display: 'flex', gap: 10 }}>
            <Button
              variant={theme === 'dark' ? 'primary' : 'outline'}
              icon={<Moon size={14} />}
              onClick={() => setTheme('dark')}
            >
              Dark Mode
            </Button>
            <Button
              variant={theme === 'light' ? 'primary' : 'outline'}
              icon={<Sun size={14} />}
              onClick={() => setTheme('light')}
            >
              Light Mode
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div
      style={{
        minHeight: '70vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        textAlign: 'center',
      }}
    >
      <div className="scme-mono" style={{ fontSize: 44, fontWeight: 700, color: 'var(--brand-red)' }}>
        404
      </div>
      <h2 style={{ fontSize: 20, fontWeight: 600 }}>Page not found</h2>
      <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
        The requested workspace route does not exist.
      </p>
      <Button onClick={() => navigate('/')}>Return Home</Button>
    </div>
  );
}
