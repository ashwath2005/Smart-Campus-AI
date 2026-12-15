import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import './ui.css';

export function Input({
  label,
  error,
  icon,
  type = 'text',
  className = '',
  id,
  ...props
}) {
  const autoId = useId();
  id = id || autoId; // ties <label> to the field for screen readers and getByLabel
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className={`ui-field ${className}`}>
      {label && (
        <label className="ui-label" htmlFor={id}>
          {label}
        </label>
      )}
      <div className="ui-input-wrap">
        {icon && <span className="ui-input-icon">{icon}</span>}
        <input
          id={id}
          type={inputType}
          className={`ui-input ${icon ? 'ui-input--with-icon' : ''} ${
            isPassword ? 'ui-input--with-action' : ''
          }`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            className="ui-input-action"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {error && <span className="ui-input-error">{error}</span>}
    </div>
  );
}

export function Select({ label, error, options, children, className = '', id, ...props }) {
  const autoId = useId();
  id = id || autoId;
  return (
    <div className={`ui-field ${className}`}>
      {label && (
        <label className="ui-label" htmlFor={id}>
          {label}
        </label>
      )}
      <select id={id} className="ui-select" {...props}>
        {Array.isArray(options)
          ? options.map((opt) => {
              const val = typeof opt === 'string' ? opt : opt.value;
              const lbl = typeof opt === 'string' ? opt : opt.label;
              return (
                <option key={val} value={val}>
                  {lbl}
                </option>
              );
            })
          : children}
      </select>
      {error && <span className="ui-input-error">{error}</span>}
    </div>
  );
}

export function Textarea({ label, error, className = '', id, ...props }) {
  const autoId = useId();
  id = id || autoId;
  return (
    <div className={`ui-field ${className}`}>
      {label && (
        <label className="ui-label" htmlFor={id}>
          {label}
        </label>
      )}
      <textarea id={id} className="ui-textarea" {...props} />
      {error && <span className="ui-input-error">{error}</span>}
    </div>
  );
}
