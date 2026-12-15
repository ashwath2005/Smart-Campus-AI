import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button } from './Button';
import './ui.css';

export function Modal({ open, onClose, title, size = 'md', children, footer }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  // Rendered on <body> so animated or clipped page blocks cannot trap the fixed overlay.
  return createPortal(
    <div className="ui-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className={`ui-modal ${size === 'lg' ? 'ui-modal--lg' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ui-modal-handle" aria-hidden="true" />
        <div className="ui-modal-header">
          <h3 className="ui-card-title">{title}</h3>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </Button>
        </div>
        <div className="ui-modal-body">{children}</div>
        {footer && <div className="ui-modal-footer">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
