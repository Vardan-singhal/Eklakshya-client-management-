'use client';

import { useState } from 'react';
import { FaChevronDown, FaFileUpload, FaTimes } from 'react-icons/fa';

export function FormGrid({ cols = 2, children, className = '' }) {
  return <div className={`form-grid cols-${cols} ${className}`}>{children}</div>;
}

export function Field({ label, required, error, hint, children, className = '' }) {
  return (
    <div className={className}>
      {label ? (
        <label className="form-label">
          {label}
          {required ? <span className="req">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? <div className="form-error">{error}</div> : hint ? <div className="form-hint">{hint}</div> : null}
    </div>
  );
}

export function TextInput({ label, required, error, hint, className = '', wrapClass = '', ...props }) {
  return (
    <div className={wrapClass}>
      {label ? (
        <label className="form-label">
          {label}
          {required ? <span className="req">*</span> : null}
        </label>
      ) : null}
      <input className={`bm-input ${error ? 'is-invalid' : ''}`} {...props} />
      {error ? <div className="form-error">{error}</div> : hint ? <div className="form-hint">{hint}</div> : null}
    </div>
  );
}

export function SelectInput({ label, required, error, hint, options = [], placeholder, className = '', wrapClass = '', ...props }) {
  return (
    <div className={wrapClass}>
      {label ? (
        <label className="form-label">
          {label}
          {required ? <span className="req">*</span> : null}
        </label>
      ) : null}
      <select className={`bm-select ${error ? 'is-invalid' : ''}`} {...props}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => {
          const value = typeof option === 'object' ? option.value : option;
          const label = typeof option === 'object' ? option.label : option;
          return (
            <option key={value} value={value}>
              {label}
            </option>
          );
        })}
      </select>
      {error ? <div className="form-error">{error}</div> : hint ? <div className="form-hint">{hint}</div> : null}
    </div>
  );
}

export function TextArea({ label, required, error, hint, className = '', wrapClass = '', ...props }) {
  return (
    <div className={wrapClass}>
      {label ? (
        <label className="form-label">
          {label}
          {required ? <span className="req">*</span> : null}
        </label>
      ) : null}
      <textarea className={`bm-textarea ${error ? 'is-invalid' : ''}`} {...props} />
      {error ? <div className="form-error">{error}</div> : hint ? <div className="form-hint">{hint}</div> : null}
    </div>
  );
}

export function Checkbox({ label, ...props }) {
  return (
    <label className="check-row">
      <input type="checkbox" {...props} />
      <span>{label}</span>
    </label>
  );
}

export function FormSection({ title, description, icon, children, defaultOpen = true, collapsible = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`form-section ${open ? '' : 'collapsed'}`}>
      <div
        className={`form-section-head ${open ? '' : 'collapsed'}`}
        onClick={() => collapsible && setOpen((v) => !v)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (collapsible && (e.key === 'Enter' || e.key === ' ')) setOpen((v) => !v);
        }}
      >
        {icon ? <span className="fs-icon">{icon}</span> : null}
        <div>
          <div className="fs-title">{title}</div>
          {description ? <div className="fs-desc">{description}</div> : null}
        </div>
        {collapsible ? <FaChevronDown className="fs-chevron" /> : null}
      </div>
      <div className="form-section-body">{children}</div>
    </div>
  );
}

export function TagsInput({ label, value = [], onChange, placeholder = 'Add tag and press Enter', suggestions = [] }) {
  const [draft, setDraft] = useState('');
  const add = (raw) => {
    const tag = String(raw || '').trim();
    if (!tag) return;
    if (value.some((t) => t.toLowerCase() === tag.toLowerCase())) return;
    onChange([...value, tag]);
    setDraft('');
  };
  return (
    <div>
      {label ? <label className="form-label">{label}</label> : null}
      <div
        className="bm-input"
        style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', height: 'auto', minHeight: 38, padding: '5px 8px' }}
        onClick={(e) => e.currentTarget.querySelector('input')?.focus()}
      >
        {value.map((tag) => (
          <span className="tag-chip" key={tag}>
            {tag}
            <button type="button" onClick={() => onChange(value.filter((t) => t !== tag))} aria-label={`Remove ${tag}`}>
              <FaTimes />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(draft);
            }
            if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
          }}
          placeholder={value.length ? '' : placeholder}
          style={{ border: 'none', outline: 'none', flex: '1 1 90px', minWidth: 90, fontSize: 13, background: 'transparent' }}
        />
      </div>
      {suggestions.length ? (
        <div className="tag-list" style={{ marginTop: 8 }}>
          {suggestions
            .filter((s) => !value.includes(s))
            .slice(0, 8)
            .map((s) => (
              <button key={s} type="button" className="tag-chip" style={{ cursor: 'pointer' }} onClick={() => add(s)}>
                + {s}
              </button>
            ))}
        </div>
      ) : null}
    </div>
  );
}

export function FileField({ label, fileName, onSelect, hint = 'Files are referenced locally for now; storage moves server-side later.' }) {
  return (
    <div>
      {label ? <label className="form-label">{label}</label> : null}
      <label
        className="bm-input"
        style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', height: 40 }}
      >
        <FaFileUpload style={{ color: 'var(--gold-hover)' }} />
        <span style={{ fontSize: 13, color: fileName ? 'var(--text)' : 'var(--muted-2)' }}>
          {fileName || 'Choose a file'}
        </span>
        <input
          type="file"
          style={{ display: 'none' }}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onSelect?.(file);
          }}
        />
      </label>
      <div className="form-hint">{hint}</div>
    </div>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="bm-tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={active === tab.key}
          className={`bm-tab ${active === tab.key ? 'active' : ''}`}
          onClick={() => onChange(tab.key)}
        >
          {tab.icon ? <span>{tab.icon}</span> : null}
          {tab.label}
          {tab.count !== undefined && tab.count !== null ? <span className="tab-count">{tab.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Segmented({ options = [], value, onChange, className = '' }) {
  return (
    <div className={`segment ${className}`}>
      {options.map((option) => {
        const val = typeof option === 'object' ? option.value : option;
        const label = typeof option === 'object' ? option.label : option;
        return (
          <button
            key={val}
            type="button"
            className={value === val ? 'active' : ''}
            onClick={() => onChange(val)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
