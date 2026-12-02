'use client';

import { FaCircle } from 'react-icons/fa';

const TONES = {
  Active: 'success',
  Completed: 'success',
  Paid: 'success',
  'Fully Paid': 'success',
  Accepted: 'success',
  Approved: 'success',
  Renewed: 'success',
  Resolved: 'success',
  Converted: 'success',
  'Converted to Client': 'success',
  Closed: 'muted',
  Cancelled: 'danger',
  Failed: 'danger',
  Expired: 'danger',
  Overdue: 'danger',
  Lost: 'danger',
  Rejected: 'danger',
  'Not Interested': 'danger',
  'On Hold': 'warning',
  'Waiting for Client': 'warning',
  Pending: 'warning',
  'Partially Paid': 'warning',
  Unpaid: 'warning',
  Draft: 'muted',
  New: 'info',
  Planning: 'info',
  'In Progress': 'info',
  'Under Review': 'info',
  Sent: 'info',
  'To Do': 'muted',
  Blocked: 'danger',
  Open: 'warning',
  Potential: 'gold',
  Inactive: 'muted',
  Urgent: 'danger',
  High: 'warning',
  Medium: 'info',
  Low: 'muted',
  'Expiring Soon': 'warning',
};

export function toneFor(status) {
  if (!status) return 'muted';
  const key = String(status).trim();
  return TONES[key] || 'muted';
}

export default function Badge({ status, tone, dot = true, className = '' }) {
  const resolved = tone || toneFor(status);
  return (
    <span className={`bm-badge bm-badge-${resolved} ${className}`}>
      {dot ? <span className="dot" /> : null}
      {status || '—'}
    </span>
  );
}

const SOURCE_TONE = {
  'Personal Reference': 'gold',
  'Existing Client Reference': 'gold',
  'Friend / Family Reference': 'gold',
  'Business Partner Reference': 'gold',
  'LinkedIn Outreach': 'info',
  'Instagram Outreach': 'info',
  'Facebook Outreach': 'info',
  'Website Enquiry': 'success',
  'Google Search': 'success',
  'Google Business Profile': 'success',
  'Direct Approach / Cold Outreach': 'warning',
  'Walk-in / Direct Meeting': 'warning',
  'WhatsApp Enquiry': 'warning',
  'Freelance Marketplace': 'muted',
  Advertisement: 'muted',
  Other: 'muted',
};

const SOURCE_SHORT = {
  'Personal Reference': 'Personal Ref',
  'Existing Client Reference': 'Existing Client',
  'Friend / Family Reference': 'Friend / Family',
  'Business Partner Reference': 'Business Partner',
  'LinkedIn Outreach': 'LinkedIn',
  'Instagram Outreach': 'Instagram',
  'Facebook Outreach': 'Facebook',
  'Website Enquiry': 'Website',
  'Google Search': 'Google',
  'Google Business Profile': 'GBP',
  'Direct Approach / Cold Outreach': 'Direct Outreach',
  'Walk-in / Direct Meeting': 'Walk-in',
  'WhatsApp Enquiry': 'WhatsApp',
  'Freelance Marketplace': 'Marketplace',
};

export function SourceBadge({ source, full = false }) {
  if (!source) return <span className="bm-badge bm-badge-muted">Not tracked</span>;
  const tone = SOURCE_TONE[source] || 'muted';
  const label = full ? source : SOURCE_SHORT[source] || source;
  return (
    <span className={`bm-badge bm-badge-${tone}`}>
      <FaCircle style={{ fontSize: 5 }} />
      {label}
    </span>
  );
}

export function ToneDot({ tone = 'muted' }) {
  const colors = {
    success: '#198754',
    warning: '#F0AD4E',
    danger: '#DC3545',
    info: '#0D6EFD',
    gold: '#D4AF37',
    muted: '#B5B5B0',
  };
  return <span style={{ color: colors[tone] || colors.muted }}>●</span>;
}
