import React from 'react';
import './ui.css';

/**
 * Rounded capsule columns for a small set of percentages.
 * Values under `threshold` use the alert colour; every value is also printed.
 */
export function CapsuleBars({ items, threshold = 0, label }) {
  return (
    <ul className="ui-capsules" aria-label={label}>
      {items.map((item, i) => {
        const pct = Math.max(0, Math.min(100, Number(item.value) || 0));
        return (
          <li key={item.label} className="ui-capsule">
            <span className="ui-capsule-value tabular-nums">{Math.round(pct)}%</span>
            <div className="ui-capsule-track">
              <div
                className={`ui-capsule-fill ${pct < threshold ? 'ui-capsule-fill--low' : ''}`}
                style={{ height: `${pct}%`, animationDelay: `${200 + i * 60}ms` }}
              />
            </div>
            <span className="ui-capsule-label" title={item.label}>{item.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

export default CapsuleBars;
