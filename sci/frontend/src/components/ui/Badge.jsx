import React from 'react';
import './ui.css';

export function Badge({ children, variant = 'default', dot = false, className = '' }) {
  return (
    <span className={`ui-badge ui-badge--${variant} ${className}`}>
      {dot && <span className="ui-badge-dot" />}
      <span className="ui-badge-label">{children}</span>
    </span>
  );
}

export default Badge;
