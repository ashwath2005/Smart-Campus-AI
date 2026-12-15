import React, { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import './ui.css';

export function Tabs({ tabs, activeTab, onChange, className = '' }) {
  const pillId = useId();
  const reduceMotion = useReducedMotion();
  return (
    <div className={`ui-tabs ${className}`} role="tablist">
      {tabs.map((tab) => {
        const key = typeof tab === 'string' ? tab : tab.id;
        const label = typeof tab === 'string' ? tab : tab.label;
        const isActive = activeTab === key;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(key)}
            className={`ui-tab ${isActive ? 'ui-tab--active' : ''}`}
          >
            {isActive && (
              <motion.span
                layoutId={pillId}
                className="ui-tab-pill"
                transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className="ui-tab-label">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;
