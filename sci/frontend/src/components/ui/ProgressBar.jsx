import React from 'react';
import './ui.css';

export function ProgressBar({ value = 0, max = 100, color = 'var(--brand-red)', className = '' }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={`ui-progress ${className}`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="ui-progress-fill" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export default ProgressBar;
