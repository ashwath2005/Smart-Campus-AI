import React from 'react';
import { Badge } from '../ui';

/**
 * Gate pass lifecycle (backend services/gate_pass_service.py):
 * PENDING_PARENT_OTP -> PENDING_WARDEN_APPROVAL -> APPROVED -> OUT -> RETURNED
 * with REJECTED / CANCELLED / OVERDUE as side exits.
 */
const STATUS_META = {
  PENDING_PARENT_OTP: { label: 'Awaiting Guardian', variant: 'amber' },
  PENDING_WARDEN_APPROVAL: { label: 'Awaiting Warden', variant: 'amber' },
  APPROVED: { label: 'Approved', variant: 'green' },
  OUT: { label: 'Out of Campus', variant: 'blue' },
  RETURNED: { label: 'Returned', variant: 'default' },
  OVERDUE: { label: 'Overdue', variant: 'red' },
  REJECTED: { label: 'Rejected', variant: 'red' },
  CANCELLED: { label: 'Cancelled', variant: 'default' },
};

export function gatePassStatusLabel(status) {
  const key = (status || '').toUpperCase();
  return STATUS_META[key]?.label || key.replace(/_/g, ' ') || 'Unknown';
}

export function GatePassStatusBadge({ status }) {
  const key = (status || '').toUpperCase();
  const meta = STATUS_META[key] || { variant: 'default' };
  return <Badge variant={meta.variant}>{gatePassStatusLabel(key)}</Badge>;
}

export function formatPassTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default GatePassStatusBadge;
