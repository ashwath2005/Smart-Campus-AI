import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AuthLayout } from '../../layouts/AuthLayout';
import { Button, Input } from '../../components/ui';
import { ROLE_DEFAULT_REDIRECTS } from '../../constants/roles';
import { ROUTES } from '../../constants/routes';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const submitCredentials = async (targetEmail, targetPassword) => {
    setError('');
    if (!targetEmail || !targetPassword) {
      setError('Please enter both your email address and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await login({ email: targetEmail, password: targetPassword });
      const loggedUser = res?.user || res;
      const dest = ROLE_DEFAULT_REDIRECTS[loggedUser?.role] || ROUTES.STUDENT_DASHBOARD;
      navigate(dest, { replace: true });
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail.map((d) => d.msg || JSON.stringify(d)).join(', ')
        : typeof detail === 'string'
        ? detail
        : 'Invalid email or password.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitCredentials(email.trim(), password);
  };

  return (
    <AuthLayout>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.02em' }}>
            Sign in
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
            Enter your institutional credentials to continue.
          </p>
        </div>

        {error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 8,
              background: 'var(--brand-red-soft)',
              border: '1px solid var(--brand-red-border)',
              color: 'var(--brand-red)',
              fontSize: 13,
            }}
          >
            <AlertCircle size={15} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Input
            id="login-email"
            label="Institutional Email"
            type="email"
            placeholder="name@campus.com"
            icon={<Mail size={15} />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />

          <Input
            id="login-password"
            label="Password"
            type="password"
            placeholder="Enter your password"
            icon={<Lock size={15} />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Link
              to={ROUTES.FORGOT_PASSWORD}
              className="touch-link"
              style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}
            >
              Forgot password?
            </Link>
            <Link
              to={ROUTES.REGISTER}
              className="touch-link"
              style={{ fontSize: 12.5, color: 'var(--brand-red)', fontWeight: 500 }}
            >
              Create account
            </Link>
          </div>

          <Button type="submit" size="lg" loading={loading} style={{ width: '100%' }}>
            Sign In <ArrowRight size={15} />
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
