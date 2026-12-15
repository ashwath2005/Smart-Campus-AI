import React from 'react';
import { AnimatedNumber } from './AnimatedNumber';
import './ui.css';

export function MetricCard({ label, value, sub, icon, tone = 'default', className = '' }) {
  return (
    <div className={`ui-metric ${className}`}>
      <div className="ui-metric-top">
        <span className="ui-metric-label">{label}</span>
        {icon && (
          <div className={`ui-metric-icon ${tone !== 'default' ? `ui-metric-icon--${tone}` : ''}`}>
            {icon}
          </div>
        )}
      </div>
      <div className="ui-metric-value">
        <AnimatedNumber value={value} />
      </div>
      {sub && <div className="ui-metric-sub">{sub}</div>}
    </div>
  );
}

export default MetricCard;
