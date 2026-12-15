import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import authApi from '../../services/api/authApi';
import { AuthLayout } from '../../layouts/AuthLayout';
import { Button, Input } from '../../components/ui';
import { ROUTES } from '../../constants/routes';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      await authApi.forgotPassword({ email: email.trim() });
      setSent(true);
      toast.success('Reset instructions sent if account exists.');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Unable to process request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>Reset password</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            Enter your institutional email to receive recovery instructions.
          </p>
        </div>

        {sent ? (
          <div
            style={{
              padding: 14,
              borderRadius: 8,
              background: 'var(--color-green-soft)',
              color: 'var(--color-green)',
              fontSize: 13,
            }}
          >
            Recovery instructions have been dispatched to <strong>{email}</strong>.
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Input
              label="Institutional Email"
              type="email"
              placeholder="name@campus.com"
              icon={<Mail size={15} />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" size="lg" loading={loading} style={{ width: '100%' }}>
              Send Reset Link
            </Button>
          </form>
        )}

        <Link
          to={ROUTES.LOGIN}
          className="touch-link"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 13,
            color: 'var(--text-secondary)',
          }}
        >
          <ArrowLeft size={14} /> Back to sign in
        </Link>
      </div>
    </AuthLayout>
  );
}
