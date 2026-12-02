'use client';

import { FaArrowRight, FaInbox } from 'react-icons/fa';

export function Panel({ title, subtitle, icon, actions, children, className = '', bodyClass = '', flush = false }) {
  return (
    <section className={`bm-panel ${className}`}>
      {title || actions ? (
        <header className="bm-panel-head">
          <div>
            <h3 className="bm-panel-title">
              {icon ? <span className="pt-icon">{icon}</span> : null}
              {title}
            </h3>
            {subtitle ? <div className="bm-panel-sub">{subtitle}</div> : null}
          </div>
          {actions ? <div className="d-flex align-items-center gap-2 flex-wrap">{actions}</div> : null}
        </header>
      ) : null}
      <div className={`bm-panel-body ${flush ? 'flush' : ''} ${bodyClass}`}>{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  icon,
  foot,
  trend,
  trendTone = 'flat',
  onClick,
  tone = 'gold',
  progress,
  badge,
}) {
  const iconColors = {
    gold: { background: 'var(--gold-soft)', color: '#9a7a17' },
    success: { background: 'var(--success-soft)', color: 'var(--success)' },
    warning: { background: 'var(--warning-soft)', color: '#b4761a' },
    danger: { background: 'var(--danger-soft)', color: 'var(--danger)' },
    info: { background: 'var(--info-soft)', color: 'var(--info)' },
    muted: { background: 'var(--surface-sunken)', color: 'var(--muted)' },
  };
  const barColors = {
    gold: 'var(--gold)',
    success: 'var(--success)',
    warning: 'var(--warning)',
    danger: 'var(--danger)',
    info: 'var(--info)',
    muted: '#b5b5ae',
  };
  const palette = iconColors[tone] || iconColors.gold;
  const accentColor = barColors[tone] || barColors.gold;
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      className={`stat-card stat-tone-${tone} ${onClick ? 'is-clickable' : ''}`}
      onClick={onClick}
      type={onClick ? 'button' : undefined}
    >
      <span className="sc-accent" style={{ background: accentColor }} aria-hidden="true" />
      <div className="sc-top">
        <div className="stat-label" style={{ marginTop: 0 }}>
          {label}
        </div>
        {icon ? (
          <div className="stat-icon" style={palette}>
            {icon}
          </div>
        ) : null}
      </div>
      <div className="sc-mid">
        <div className="stat-value">{value}</div>
        {badge ? <span className={`sc-pill sc-pill-${tone}`}>{badge}</span> : null}
      </div>
      {progress !== undefined && progress !== null ? (
        <div className="sc-progress" aria-hidden="true">
          <div
            className="sc-progress-fill"
            style={{ width: `${Math.min(100, Math.max(0, Number(progress) || 0))}%`, background: accentColor }}
          />
        </div>
      ) : null}
      {foot || trend || onClick ? (
        <div className="stat-foot">
          {trend ? <span className={`stat-trend ${trendTone}`}>{trend}</span> : null}
          {foot ? <span className="sc-foot-text">{foot}</span> : null}
          {onClick ? <FaArrowRight className="sc-go" aria-hidden="true" /> : null}
        </div>
      ) : null}
    </Tag>
  );
}

export function EmptyState({ icon, title = 'Nothing here yet', message = '', action = null, compact = false }) {
  return (
    <div className="empty-state" style={compact ? { padding: '28px 16px' } : undefined}>
      <div className="empty-icon">{icon || <FaInbox />}</div>
      <h4>{title}</h4>
      {message ? <p>{message}</p> : null}
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, breadcrumb, actions }) {
  return (
    <div className="page-head">
      <div>
        {breadcrumb ? <div className="breadcrumb-line mb-1">{breadcrumb}</div> : null}
        <h1 className="page-title">{title}</h1>
        {subtitle ? <div className="page-subtitle mt-1">{subtitle}</div> : null}
      </div>
      {actions ? <div className="page-head-actions">{actions}</div> : null}
    </div>
  );
}

export function ProgressBar({ value = 0, tone = 'gold' }) {
  const colors = {
    gold: 'var(--gold)',
    success: 'var(--success)',
    warning: 'var(--warning)',
    danger: 'var(--danger)',
    info: 'var(--info)',
  };
  return (
    <div className="progress-thin">
      <div className="pt-fill" style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: colors[tone] || colors.gold }} />
    </div>
  );
}

export function DescriptionList({ items, columns = 3, className = '' }) {
  return (
    <div className={`dl-grid ${columns === 2 ? 'cols-2' : ''} ${className}`}>
      {items.map((item) => (
        <div className="dl-item" key={item.label}>
          <div className="dl-label">{item.label}</div>
          <div className={`dl-value ${item.value ? '' : 'empty'}`}>{item.value || item.emptyText || 'Not recorded'}</div>
        </div>
      ))}
    </div>
  );
}
