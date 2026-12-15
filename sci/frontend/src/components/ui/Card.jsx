import React from 'react';
import './ui.css';

export function Card({ children, interactive = false, className = '', ...props }) {
  return (
    <div
      className={`ui-card ${interactive ? 'ui-card--interactive' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action, children, className = '' }) {
  return (
    <div className={`ui-card-header ${className}`}>
      <div>
        {title && <h3 className="ui-card-title">{title}</h3>}
        {description && <p className="ui-card-desc">{description}</p>}
        {children}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

export function CardContent({ children, className = '', style, ...rest }) {
  return (
    <div className={`ui-card-content ${className}`} style={style} {...rest}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className = '' }) {
  return <div className={`ui-card-footer ${className}`}>{children}</div>;
}
