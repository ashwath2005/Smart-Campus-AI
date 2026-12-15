import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, ArrowRight, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import authApi from '../../services/api/authApi';
import { AuthLayout } from '../../layouts/AuthLayout';
import { Button, Input, Select } from '../../components/ui';
import { ROUTES } from '../../constants/routes';

// Must match SELF_REGISTER_ROLES / MIN_PASSWORD_LENGTH in backend app/routes/auth.py.
// Faculty and other staff accounts are created by an administrator.
const MIN_PASSWORD_LENGTH = 8;

export function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name || !form.email || !form.password) {
      setError('All fields are required.');
      return;
    }
    if (form.password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    setLoading(true);
    try {
      await authApi.register(form);
      toast.success('Account created! Please sign in.');
      navigate(ROUTES.LOGIN);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        Array.isArray(detail)
          ? detail.map((d) => (d.msg || '').replace(/^Value error, /, '')).join(' ')
          : detail || 'Registration failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>Create account</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            Register for Smart Campus AI access.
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
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Input
            label="Full Name"
            placeholder="Ashwath S."
            icon={<User size={15} />}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            label="Email"
            type="email"
            placeholder="name@campus.com"
            icon={<Mail size={15} />}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <Input
            label="Password"
            type="password"
            placeholder={`Minimum ${MIN_PASSWORD_LENGTH} characters`}
            icon={<Lock size={15} />}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <Select
            label="Role"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            <option value="student">Student</option>
            <option value="guardian">Guardian</option>
          </Select>

          <Button type="submit" size="lg" loading={loading} style={{ width: '100%' }}>
            Create Account <ArrowRight size={15} />
          </Button>
        </form>

        <div style={{ fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center' }}>
          Already have an account?{' '}
          <Link to={ROUTES.LOGIN} style={{ color: 'var(--brand-red)', fontWeight: 600 }}>
            Sign in
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
