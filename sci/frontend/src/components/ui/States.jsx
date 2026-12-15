import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import './ui.css';

export function Skeleton({ width = '100%', height = 18, style = {} }) {
  return <div className="scme-skeleton" style={{ width, height, ...style }} />;
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <div className="ui-state">
      {icon && <div className="ui-state-icon">{icon}</div>}
      <div className="ui-state-title">{title}</div>
      {description && <div className="ui-state-desc">{description}</div>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Unable to load data', description, onRetry }) {
  return (
    <div className="ui-state">
      <div className="ui-state-icon" style={{ color: 'var(--brand-red)', borderColor: 'var(--brand-red-border)' }}>
        <AlertCircle size={20} />
      </div>
      <div className="ui-state-title">{title}</div>
      {description && <div className="ui-state-desc">{description}</div>}
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} icon={<RefreshCw size={14} />}>
          Retry
        </Button>
      )}
    </div>
  );
}

/**
 * Page title block. `hero` turns it into the large dashboard banner; `accent` sets the part
 * of the title that is shown in the serif italic.
 */
export function PageHeader({ title, subtitle, actions, hero = false, accent }) {
  const at = accent ? title.lastIndexOf(accent) : -1;
  return (
    <div className={`scme-page-header ${hero ? 'scme-page-header--hero' : ''}`}>
      <div>
        <h1 className="scme-page-title">
          {at < 0 ? (
            title
          ) : (
            <>
              {title.slice(0, at)}
              <em className="scme-title-accent">{accent}</em>
              {title.slice(at + accent.length)}
            </>
          )}
        </h1>
        {subtitle && <p className="scme-page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="scme-actions">{actions}</div>}
    </div>
  );
}
