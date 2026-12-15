import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import authApi from '../../services/api/authApi';
import { useAuth } from '../../context/AuthContext';
import { Button, Card, CardContent, CardHeader, Input, PageHeader } from '../../components/ui';

export function ChangePasswordPage() {
  const { logout } = useAuth();
  const [form, setForm] = useState({ old_password: '', new_password: '', confirm: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.new_password !== form.confirm) {
      toast.error('New passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await authApi.changePassword({
        old_password: form.old_password,
        new_password: form.new_password,
      });
      toast.success('Password updated. Please sign in with your new password.');
      // The server has ended every session of this account, this one included.
      await logout();
    } catch (err) {
      const detail = err.response?.data?.detail;
      toast.error(typeof detail === 'string' ? detail : 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="scme-page">
      <PageHeader title="Change Password" subtitle="Update your account security credentials" />
      <Card style={{ maxWidth: 480 }}>
        <CardHeader title="Security Credentials" />
        <CardContent>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Input
              label="Current Password"
              type="password"
              autoComplete="current-password"
              required
              icon={<Lock size={15} />}
              value={form.old_password}
              onChange={(e) => setForm({ ...form, old_password: e.target.value })}
            />
            <Input
              label="New Password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              icon={<Lock size={15} />}
              value={form.new_password}
              onChange={(e) => setForm({ ...form, new_password: e.target.value })}
            />
            <Input
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              required
              icon={<Lock size={15} />}
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            />
            <Button type="submit" loading={loading}>
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
