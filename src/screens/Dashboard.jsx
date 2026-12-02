'use client';

import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaArrowRight,
  FaBell,
  FaBullhorn,
  FaChartBar,
  FaChartLine,
  FaChartPie,
  FaCheck,
  FaCheckCircle,
  FaClock,
  FaCoins,
  FaExclamationCircle,
  FaExclamationTriangle,
  FaFileAlt,
  FaFileInvoiceDollar,
  FaFolderOpen,
  FaGlobe,
  FaHandshake,
  FaLayerGroup,
  FaPlus,
  FaProjectDiagram,
  FaReceipt,
  FaRocket,
  FaServer,
  FaShareAlt,
  FaTable,
  FaTools,
  FaUserPlus,
  FaUsers,
  FaWallet,
} from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { Panel, ProgressBar, StatCard } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { BarChart, ChartLegend, DoughnutChart, LineChart, PALETTE } from '../components/ui/Charts';
import Badge, { SourceBadge } from '../components/ui/Badge';
import {
  acquisitionAnalytics,
  clientLabel,
  computeProjectTotal,
  dashboardStats,
  expenseBreakdown,
  monthlyRevenueSeries,
  projectPaymentState,
  projectProfitability,
  referencePerformance,
  serviceCategoryBreakdown,
  statusBreakdown,
} from '../services/selectors';
import {
  daysUntil,
  formatCurrency,
  formatDate,
  formatDateTime,
  initials,
  monthLabel,
  round2,
  sum,
} from '../lib/format';

const STATUS_COLORS = {
  Completed: '#198754',
  'In Progress': '#D4AF37',
  'Under Review': '#0D6EFD',
  Planning: '#6C7A89',
  'Waiting for Client': '#F0AD4E',
  'On Hold': '#C08552',
  New: '#7E9BB5',
  Cancelled: '#DC3545',
};

const ACTIVITY_META = {
  client_created: { icon: <FaUserPlus />, tone: 'gold', group: 'crm' },
  project_created: { icon: <FaProjectDiagram />, tone: 'info', group: 'crm' },
  project_completed: { icon: <FaCheckCircle />, tone: 'success', group: 'crm' },
  payment_received: { icon: <FaWallet />, tone: 'success', group: 'finance' },
  invoice_generated: { icon: <FaReceipt />, tone: 'info', group: 'finance' },
  quotation_sent: { icon: <FaFileInvoiceDollar />, tone: 'gold', group: 'finance' },
  expense_recorded: { icon: <FaCoins />, tone: 'warning', group: 'finance' },
  domain_renewed: { icon: <FaGlobe />, tone: 'gold', group: 'ops' },
  document_uploaded: { icon: <FaFolderOpen />, tone: 'muted', group: 'ops' },
};

function resolveActivityLink(activity) {
  if (!activity) return '/dashboard';
  const type = String(activity.entityType || '');
  if ((type === 'client' || type === 'clients') && activity.entityId) return `/clients/${activity.entityId}`;
  if ((type === 'project' || type === 'projects') && activity.entityId) return `/projects/${activity.entityId}`;
  if (activity.projectId && activity.type === 'project_completed') return `/projects/${activity.projectId}`;
  if (type.startsWith('payment')) return '/payments';
  if (type.startsWith('invoice')) return '/invoices';
  if (type.startsWith('quotation')) return '/quotations';
  if (type.startsWith('domain') || type.startsWith('hosting')) return '/domains';
  if (type.startsWith('expense')) return '/expenses';
  if (type.startsWith('document')) return '/documents';
  if (activity.projectId) return `/projects/${activity.projectId}`;
  if (activity.clientId) return `/clients/${activity.clientId}`;
  return '/master-data';
}

function formatDayBadge(days, pastLabel = 'overdue') {
  if (days === null || days === undefined) return '—';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days > 1) return `In ${days}d`;
  return `${Math.abs(days)}d ${pastLabel}`;
}

function RadarWidget({ title, subtitle, icon, tone = 'gold', count, countTone, rows, emptyText, footSummary, actionLabel = 'View all', onAction }) {
  const badgeTone = count === 0 ? 'clear' : countTone || tone;
  return (
    <article className="radar-card">
      <header className="radar-head">
        <div className="radar-head-left">
          <span className={`radar-icon ${count === 0 ? 'success' : tone}`}>{icon}</span>
          <div style={{ minWidth: 0 }}>
            <div className="radar-title">{title}</div>
            {subtitle ? <div className="radar-sub">{subtitle}</div> : null}
          </div>
        </div>
        <span className={`radar-count ${badgeTone}`}>{count}</span>
      </header>

      <div className="radar-body">
        {rows.length > 0 ? (
          rows.slice(0, 5).map((row) => (
            <button key={row.key} type="button" className="radar-row" onClick={row.onClick}>
              <div className="radar-row-main">
                <div className="radar-row-title">{row.title}</div>
                <div className="radar-row-meta">{row.meta}</div>
              </div>
              <div className="radar-row-right">
                {row.value ? (
                  <span className="radar-row-val" style={row.valueColor ? { color: row.valueColor } : undefined}>
                    {row.value}
                  </span>
                ) : null}
                {row.tag ? <span className={`radar-tag ${row.tagTone || 'muted'}`}>{row.tag}</span> : null}
              </div>
            </button>
          ))
        ) : (
          <div className="radar-empty">
            <span className="re-check">
              <FaCheck />
            </span>
            <span>{emptyText}</span>
          </div>
        )}
      </div>

      <footer className="radar-foot">
        <span className="radar-foot-summary">{footSummary || (count > 5 ? `+${count - 5} more` : `${count} record(s)`)}</span>
        <button type="button" className="radar-foot-btn" onClick={onAction}>
          {actionLabel} <FaArrowRight style={{ fontSize: 10 }} />
        </button>
      </footer>
    </article>
  );
}

export default function Dashboard() {
  const { data, settings } = useStore();
  const { user } = useAuth();
  const navigate = useNavigate();
  const radarRef = useRef(null);

  const [periodMonths, setPeriodMonths] = useState(6);
  const [serviceMetric, setServiceMetric] = useState('value');
  const [radarTab, setRadarTab] = useState('all');
  const [pipelineFilter, setPipelineFilter] = useState('active');
  const [activityFilter, setActivityFilter] = useState('all');
  const [selectedRef, setSelectedRef] = useState(null);

  const clientMap = useMemo(() => {
    const map = {};
    (data.clients || []).forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [data.clients]);

  const stats = useMemo(() => dashboardStats(data), [data]);
  const monthly = useMemo(() => monthlyRevenueSeries(data, periodMonths), [data, periodMonths]);
  const services = useMemo(() => serviceCategoryBreakdown(data), [data]);
  const statuses = useMemo(() => statusBreakdown(data), [data]);
  const expensesByCat = useMemo(() => expenseBreakdown(data), [data]);
  const acquisition = useMemo(() => acquisitionAnalytics(data), [data]);
  const references = useMemo(() => referencePerformance(data), [data]);
  const profitability = useMemo(() => projectProfitability(data), [data]);

  const periodTotals = useMemo(
    () => ({
      billed: round2(sum(monthly, (m) => m.billed)),
      received: round2(sum(monthly, (m) => m.received)),
      expenses: round2(sum(monthly, (m) => m.expenses)),
      netCash: round2(sum(monthly, (m) => m.netCash)),
    }),
    [monthly],
  );

  const upcoming = useMemo(() => {
    const live = (data.projects || []).filter((p) => !['Completed', 'Cancelled'].includes(p.status));

    const deliveries = live
      .filter((p) => p.expectedDeliveryDate)
      .map((p) => ({ ...p, days: daysUntil(p.expectedDeliveryDate) }))
      .filter((p) => p.days !== null && p.days >= 0 && p.days <= 30)
      .sort((a, b) => a.days - b.days);

    const overdueDeliveries = live
      .filter((p) => p.expectedDeliveryDate)
      .map((p) => ({ ...p, days: daysUntil(p.expectedDeliveryDate) }))
      .filter((p) => p.days !== null && p.days < 0)
      .sort((a, b) => a.days - b.days);

    const allPayable = (data.projects || [])
      .filter((p) => p.status !== 'Cancelled')
      .map((p) => ({ ...p, state: projectPaymentState(p, data.payments) }))
      .filter((p) => p.state.pending > 0.5)
      .sort((a, b) => b.state.pending - a.state.pending);

    const overduePayments = allPayable.filter((p) => p.state.overdue);
    const pendingPayments = allPayable.filter((p) => !p.state.overdue);

    const domainExpiries = (data.domains || [])
      .filter((d) => d.status !== 'Cancelled')
      .map((d) => ({ ...d, days: daysUntil(d.expiryDate) }))
      .filter((d) => d.days !== null && d.days <= 90)
      .sort((a, b) => a.days - b.days);

    const hostingExpiries = (data.hosting || [])
      .filter((h) => h.status !== 'Cancelled')
      .map((h) => ({
        ...h,
        days: daysUntil(h.expiryDate),
        sslDays: daysUntil(h.sslExpiryDate),
      }))
      .filter((h) => (h.days !== null && h.days <= 90) || (h.sslDays !== null && h.sslDays <= 45))
      .sort((a, b) => Math.min(a.days ?? 999, a.sslDays ?? 999) - Math.min(b.days ?? 999, b.sslDays ?? 999));

    const amcRenewals = (data.maintenanceContracts || [])
      .filter((a) => a.renewalStatus !== 'Cancelled')
      .map((a) => ({ ...a, days: daysUntil(a.nextRenewalDate || a.endDate) }))
      .filter((a) => a.days !== null && a.days <= 90)
      .sort((a, b) => a.days - b.days);

    const followUps = (data.followups || [])
      .filter((f) => f.status === 'Pending')
      .map((f) => ({ ...f, days: daysUntil(f.nextDate || f.date) }))
      .filter((f) => f.days !== null && f.days <= 14)
      .sort((a, b) => a.days - b.days);

    return {
      deliveries,
      overdueDeliveries,
      pendingPayments,
      overduePayments,
      domainExpiries,
      hostingExpiries,
      amcRenewals,
      followUps,
    };
  }, [data]);

  const urgentItemsCount = useMemo(() => {
    const expiredDom = upcoming.domainExpiries.filter((d) => d.days <= 7).length;
    const expiredHost = upcoming.hostingExpiries.filter((h) => (h.days !== null && h.days <= 7) || (h.sslDays !== null && h.sslDays <= 7)).length;
    const overdueAmc = upcoming.amcRenewals.filter((a) => a.days <= 7).length;
    const overdueFu = upcoming.followUps.filter((f) => f.days <= 0).length;
    return (
      upcoming.overdueDeliveries.length +
      upcoming.overduePayments.length +
      expiredDom +
      expiredHost +
      overdueAmc +
      overdueFu
    );
  }, [upcoming]);

  const acceptedQuotesCount = useMemo(
    () => (data.quotations || []).filter((q) => q.status === 'Accepted').length,
    [data.quotations],
  );
  const activeAmcCount = useMemo(
    () => (data.maintenanceContracts || []).filter((a) => a.renewalStatus === 'Active').length,
    [data.maintenanceContracts],
  );

  const pipelineRows = useMemo(() => {
    const enriched = profitability.map((row) => ({
      ...row,
      payState: projectPaymentState(row.project, data.payments),
    }));
    if (pipelineFilter === 'active') {
      return enriched.filter((r) => !['Completed', 'Cancelled'].includes(r.project.status));
    }
    if (pipelineFilter === 'owing') {
      return enriched.filter((r) => r.payState.pending > 0.5).sort((a, b) => b.payState.pending - a.payState.pending);
    }
    if (pipelineFilter === 'profit') {
      return [...enriched].sort((a, b) => b.profit - a.profit);
    }
    return enriched;
  }, [profitability, pipelineFilter, data.payments]);

  const filteredActivities = useMemo(() => {
    const list = [...(data.activities || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (activityFilter === 'all') return list.slice(0, 9);
    return list
      .filter((act) => (ACTIVITY_META[act.type]?.group || 'ops') === activityFilter)
      .slice(0, 9);
  }, [data.activities, activityFilter]);

  const radarWidgets = useMemo(() => {
    const cName = (id) => clientLabel(clientMap[id]);
    return [
      {
        id: 'upcoming-deliveries',
        group: 'delivery',
        urgent: upcoming.deliveries.some((p) => p.days <= 7),
        title: 'Upcoming Project Deliveries',
        subtitle: 'Due within the next 30 days',
        icon: <FaClock />,
        tone: 'info',
        count: upcoming.deliveries.length,
        countTone: upcoming.deliveries.some((p) => p.days <= 7) ? 'warning' : 'info',
        emptyText: 'No project deliveries scheduled in the next 30 days.',
        footSummary: upcoming.deliveries.length
          ? `Next due: ${formatDate(upcoming.deliveries[0].expectedDeliveryDate)}`
          : 'Schedule clear',
        actionLabel: 'Pipeline',
        onAction: () => navigate('/projects'),
        rows: upcoming.deliveries.map((p) => ({
          key: p.id,
          title: p.name,
          meta: `${cName(p.clientId)} · ${p.progress || 0}% complete`,
          value: formatDate(p.expectedDeliveryDate),
          tag: formatDayBadge(p.days),
          tagTone: p.days <= 7 ? 'warning' : 'info',
          onClick: () => navigate(`/projects/${p.id}`),
        })),
      },
      {
        id: 'overdue-deliveries',
        group: 'delivery',
        urgent: upcoming.overdueDeliveries.length > 0,
        title: 'Overdue Project Deliveries',
        subtitle: 'Past expected delivery date',
        icon: <FaExclamationTriangle />,
        tone: 'danger',
        count: upcoming.overdueDeliveries.length,
        countTone: 'danger',
        emptyText: 'Zero overdue deliveries — every active project is on schedule.',
        footSummary: upcoming.overdueDeliveries.length
          ? `${upcoming.overdueDeliveries.length} project(s) need attention`
          : '100% on time',
        actionLabel: 'Review',
        onAction: () => navigate('/projects'),
        rows: upcoming.overdueDeliveries.map((p) => ({
          key: p.id,
          title: p.name,
          meta: `${cName(p.clientId)} · ${p.priority || 'Medium'} priority`,
          value: `${Math.abs(p.days)}d late`,
          valueColor: 'var(--danger)',
          tag: `Due ${formatDate(p.expectedDeliveryDate)}`,
          tagTone: 'danger',
          onClick: () => navigate(`/projects/${p.id}`),
        })),
      },
      {
        id: 'pending-payments',
        group: 'delivery',
        urgent: false,
        title: 'Pending Payments',
        subtitle: 'Active receivables not yet overdue',
        icon: <FaWallet />,
        tone: 'gold',
        count: upcoming.pendingPayments.length,
        countTone: 'gold',
        emptyText: 'No open pending balances on current projects.',
        footSummary: `${formatCurrency(sum(upcoming.pendingPayments, (p) => p.state.pending))} receivable`,
        actionLabel: 'Payments',
        onAction: () => navigate('/payments'),
        rows: upcoming.pendingPayments.map((p) => ({
          key: p.id,
          title: cName(p.clientId),
          meta: p.name,
          value: formatCurrency(p.state.pending),
          tag: p.state.received > 0 ? 'Partial' : 'Unpaid',
          tagTone: 'warning',
          onClick: () => navigate(`/projects/${p.id}`),
        })),
      },
      {
        id: 'overdue-payments',
        group: 'delivery',
        urgent: upcoming.overduePayments.length > 0,
        title: 'Overdue Payments',
        subtitle: 'Past delivery / payment due date',
        icon: <FaExclamationCircle />,
        tone: 'danger',
        count: upcoming.overduePayments.length,
        countTone: 'danger',
        emptyText: 'No overdue client balances right now.',
        footSummary: upcoming.overduePayments.length
          ? `${formatCurrency(sum(upcoming.overduePayments, (p) => p.state.pending))} past due`
          : '₹0 overdue',
        actionLabel: 'Collect',
        onAction: () => navigate('/payments'),
        rows: upcoming.overduePayments.map((p) => ({
          key: p.id,
          title: cName(p.clientId),
          meta: p.name,
          value: formatCurrency(p.state.pending),
          valueColor: 'var(--danger)',
          tag: 'Overdue',
          tagTone: 'danger',
          onClick: () => navigate(`/projects/${p.id}`),
        })),
      },
      {
        id: 'domain-expirations',
        group: 'infra',
        urgent: upcoming.domainExpiries.some((d) => d.days <= 15),
        title: 'Domain Expirations',
        subtitle: '90-day window & expired domains',
        icon: <FaGlobe />,
        tone: 'warning',
        count: upcoming.domainExpiries.length,
        countTone: upcoming.domainExpiries.some((d) => d.days < 0) ? 'danger' : 'warning',
        emptyText: 'No domains expiring within the next 90 days.',
        footSummary: `${formatCurrency(sum(upcoming.domainExpiries, (d) => d.renewalCost))} renewal value`,
        actionLabel: 'Domains',
        onAction: () => navigate('/domains'),
        rows: upcoming.domainExpiries.map((d) => ({
          key: d.id,
          title: d.domainName,
          meta: `${cName(d.clientId)} · ${d.registrar || 'Registrar'}`,
          value: formatCurrency(d.renewalCost),
          tag: d.days < 0 ? `Expired ${Math.abs(d.days)}d` : `${d.days}d left`,
          tagTone: d.days < 0 ? 'danger' : d.days <= 15 ? 'warning' : 'info',
          onClick: () => navigate('/domains'),
        })),
      },
      {
        id: 'hosting-expirations',
        group: 'infra',
        urgent: upcoming.hostingExpiries.some((h) => (h.days !== null && h.days <= 15) || (h.sslDays !== null && h.sslDays <= 15)),
        title: 'Server & Hosting Expirations',
        subtitle: 'Servers (90d) & SSL certificates (45d)',
        icon: <FaServer />,
        tone: 'warning',
        count: upcoming.hostingExpiries.length,
        countTone: upcoming.hostingExpiries.some((h) => (h.days ?? 99) < 0 || (h.sslDays ?? 99) < 0) ? 'danger' : 'warning',
        emptyText: 'All servers and SSL certificates are healthy.',
        footSummary: `${formatCurrency(sum(upcoming.hostingExpiries, (h) => h.renewalCost))} renewal cost`,
        actionLabel: 'Hosting',
        onAction: () => navigate('/domains'),
        rows: upcoming.hostingExpiries.map((h) => {
          const sslSoon = h.sslDays !== null && (h.days === null || h.sslDays < h.days);
          const effectiveDays = sslSoon ? h.sslDays : h.days;
          const prefix = sslSoon ? 'SSL ' : '';
          return {
            key: h.id,
            title: `${h.provider}${h.plan ? ` · ${h.plan}` : ''}`,
            meta: `${cName(h.clientId)} · ${h.serverType || 'Server'}`,
            value: formatCurrency(h.renewalCost),
            tag:
              effectiveDays < 0
                ? `${prefix}Expired ${Math.abs(effectiveDays)}d`
                : `${prefix}${effectiveDays}d left`,
            tagTone: effectiveDays < 0 ? 'danger' : effectiveDays <= 15 ? 'warning' : 'info',
            onClick: () => navigate('/domains'),
          };
        }),
      },
      {
        id: 'amc-renewals',
        group: 'infra',
        urgent: upcoming.amcRenewals.some((a) => a.days <= 15),
        title: 'Upcoming AMC Renewals',
        subtitle: 'Contracts renewing in 90d or lapsed',
        icon: <FaTools />,
        tone: 'gold',
        count: upcoming.amcRenewals.length,
        countTone: upcoming.amcRenewals.some((a) => a.days < 0) ? 'danger' : 'gold',
        emptyText: 'No AMC renewals due within 90 days.',
        footSummary: `${formatCurrency(sum(upcoming.amcRenewals, (a) => a.amount))} contract value`,
        actionLabel: 'AMC & Support',
        onAction: () => navigate('/maintenance'),
        rows: upcoming.amcRenewals.map((a) => ({
          key: a.id,
          title: a.serviceType,
          meta: `${cName(a.clientId)} · ${a.billingFrequency || 'Annual'}`,
          value: formatCurrency(a.amount),
          tag: a.days < 0 ? `Lapsed ${Math.abs(a.days)}d` : formatDayBadge(a.days),
          tagTone: a.days < 0 ? 'danger' : a.days <= 15 ? 'warning' : 'info',
          onClick: () => navigate('/maintenance'),
        })),
      },
      {
        id: 'client-followups',
        group: 'infra',
        urgent: upcoming.followUps.some((f) => f.days <= 0),
        title: 'Upcoming Client Follow-ups',
        subtitle: 'Overdue & next 14 days',
        icon: <FaBell />,
        tone: 'info',
        count: upcoming.followUps.length,
        countTone: upcoming.followUps.some((f) => f.days < 0) ? 'danger' : 'warning',
        emptyText: 'No pending follow-ups in the next 14 days.',
        footSummary: `${upcoming.followUps.filter((f) => f.days < 0).length} overdue · ${upcoming.followUps.filter((f) => f.days >= 0).length} upcoming`,
        actionLabel: 'Follow-ups',
        onAction: () => navigate('/follow-ups'),
        rows: upcoming.followUps.map((f) => ({
          key: f.id,
          title: cName(f.clientId),
          meta: `${f.type} · via ${f.method || 'Call'}`,
          value: formatDate(f.nextDate || f.date),
          tag: formatDayBadge(f.days),
          tagTone: f.days < 0 ? 'danger' : f.days <= 2 ? 'warning' : 'info',
          onClick: () => navigate('/follow-ups'),
        })),
      },
    ];
  }, [upcoming, clientMap, navigate]);

  const visibleRadarWidgets = useMemo(() => {
    if (radarTab === 'urgent') return radarWidgets.filter((w) => w.urgent && w.count > 0);
    if (radarTab === 'delivery') return radarWidgets.filter((w) => w.group === 'delivery');
    if (radarTab === 'infra') return radarWidgets.filter((w) => w.group === 'infra');
    return radarWidgets;
  }, [radarWidgets, radarTab]);

  const acqSourcesTop = acquisition.bySource.slice(0, 6);
  const totalTrackedClients = data.clients.length || 1;
  const groupShare = (count) => `${Math.round((count / totalTrackedClients) * 100)}% of clients`;
  const groupRev = (groupLabel) => {
    const found = acquisition.byGroup.find((g) => g.label === groupLabel);
    return found ? found.revenue : 0;
  };
  const overallConversionRate = data.clients.length
    ? Math.round(
        (data.clients.filter((c) => c.leadStatus === 'Converted to Client').length / data.clients.length) * 100,
      )
    : 0;

  return (
    <>
      {/* ==================== EXECUTIVE COMMAND HEADER ==================== */}
      <section className="dash-hero">
        <div className="dash-hero-top">
          <div>
            <div className="dash-eyebrow">
              <span className="dash-live-dot" />
              <span>{settings.business?.name || 'Eklakshya Solutions'}</span>
              <span>·</span>
              <span>FY {settings.app?.financialYear || '2025-26'}</span>
              <span>·</span>
              <span>{formatDate(new Date())}</span>
            </div>
            <h1 className="dash-hero-title">
              Executive Command Center{user?.name ? ` — ${user.name}` : ''}
            </h1>
            <div className="dash-hero-sub">
              Real-time visibility across clients, delivery milestones, receivables, infrastructure renewals, expenses &amp; acquisition ROI.
            </div>
          </div>

          <div className="dash-hero-actions">
            <button type="button" className="btn btn-outline-soft" onClick={() => navigate('/master-data')}>
              <FaTable /> Master Data
            </button>
            <button type="button" className="btn btn-outline-soft" onClick={() => navigate('/quotations?new=1')}>
              <FaFileAlt /> + Quotation
            </button>
            <button type="button" className="btn btn-outline-soft" onClick={() => navigate('/payments?new=1')}>
              <FaWallet /> + Payment
            </button>
            <button type="button" className="btn btn-outline-soft" onClick={() => navigate('/projects?new=1')}>
              <FaProjectDiagram /> + Project
            </button>
            <button type="button" className="btn btn-gold" onClick={() => navigate('/clients?new=1')}>
              <FaPlus /> New Client
            </button>
          </div>
        </div>

        <div className="dash-pulse-strip">
          <button type="button" className="dash-pulse-item" onClick={() => navigate('/payments')}>
            <div>
              <div className="dash-pulse-lbl">Collection Rate</div>
              <div className="dash-pulse-val">{stats.collectionRate}%</div>
              <div className="dash-pulse-sub">{formatCurrency(stats.amountReceived, { compact: true })} collected</div>
            </div>
            <span className="sc-pill sc-pill-success">Cash In</span>
          </button>

          <button type="button" className="dash-pulse-item" onClick={() => navigate('/expenses')}>
            <div>
              <div className="dash-pulse-lbl">Overall Cash Profit</div>
              <div className="dash-pulse-val" style={{ color: stats.netProfit < 0 ? 'var(--danger)' : undefined }}>
                {formatCurrency(stats.netProfit)}
              </div>
              <div className="dash-pulse-sub">Received minus all expenses ({stats.businessMargin}%)</div>
            </div>
            <span className={`sc-pill ${stats.netProfit >= 0 ? 'sc-pill-gold' : 'sc-pill-danger'}`}>Net Cash</span>
          </button>

          <button type="button" className="dash-pulse-item" onClick={() => navigate('/maintenance')}>
            <div>
              <div className="dash-pulse-lbl">Active AMC Book</div>
              <div className="dash-pulse-val">{formatCurrency(stats.amcRecurringValue)}</div>
              <div className="dash-pulse-sub">
                {activeAmcCount} active contract(s) · {stats.openTickets} open ticket(s)
              </div>
            </div>
            <span className="sc-pill sc-pill-info">Recurring</span>
          </button>

          <button type="button" className="dash-pulse-item" onClick={() => navigate('/reports')}>
            <div>
              <div className="dash-pulse-lbl">This Month Flow</div>
              <div className="dash-pulse-val">{formatCurrency(stats.paymentsThisMonth)}</div>
              <div className="dash-pulse-sub">Outflow: {formatCurrency(stats.expensesThisMonth)} this month</div>
            </div>
            <span className="sc-pill sc-pill-muted">MTD</span>
          </button>

          <button
            type="button"
            className="dash-pulse-item"
            onClick={() => radarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            <div>
              <div className="dash-pulse-lbl">Immediate Attention</div>
              <div className="dash-pulse-val" style={{ color: urgentItemsCount > 0 ? 'var(--danger)' : 'var(--success)' }}>
                {urgentItemsCount} {urgentItemsCount === 1 ? 'Alert' : 'Alerts'}
              </div>
              <div className="dash-pulse-sub">
                {upcoming.overdueDeliveries.length} late · {upcoming.overduePayments.length} overdue pay
              </div>
            </div>
            <span className={`sc-pill ${urgentItemsCount > 0 ? 'sc-pill-danger' : 'sc-pill-success'}`}>
              {urgentItemsCount > 0 ? 'Review' : 'Clear'}
            </span>
          </button>
        </div>
      </section>

      {/* ==================== 8 SUMMARY KPI CARDS ==================== */}
      <div className="grid-cards g-4">
        <StatCard
          label="Total Clients"
          value={stats.totalClients}
          badge={`${stats.activeClients} active`}
          progress={stats.totalClients ? Math.round((stats.activeClients / stats.totalClients) * 100) : 0}
          foot={`${stats.potentialClients} potential · ${stats.newClients30d} added in 30d`}
          icon={<FaUsers />}
          tone="gold"
          onClick={() => navigate('/clients')}
        />
        <StatCard
          label="Active Projects"
          value={stats.activeProjects}
          badge={upcoming.overdueDeliveries.length ? `${upcoming.overdueDeliveries.length} overdue` : 'On schedule'}
          progress={stats.totalProjects ? Math.round((stats.activeProjects / stats.totalProjects) * 100) : 0}
          foot={`In delivery across ${stats.totalProjects} total projects`}
          icon={<FaProjectDiagram />}
          tone="info"
          onClick={() => navigate('/projects')}
        />
        <StatCard
          label="Completed Projects"
          value={stats.completedProjects}
          badge={`${stats.totalProjects ? Math.round((stats.completedProjects / stats.totalProjects) * 100) : 0}% closed`}
          progress={stats.totalProjects ? Math.round((stats.completedProjects / stats.totalProjects) * 100) : 0}
          foot="Successfully delivered to clients"
          icon={<FaCheckCircle />}
          tone="success"
          onClick={() => navigate('/projects')}
        />
        <StatCard
          label="Total Revenue"
          value={formatCurrency(stats.totalRevenue)}
          badge={`${acceptedQuotesCount} quotes won`}
          progress={100}
          foot="Contracted value (incl. applicable GST)"
          icon={<FaFileInvoiceDollar />}
          tone="gold"
          onClick={() => navigate('/reports')}
        />
        <StatCard
          label="Amount Received"
          value={formatCurrency(stats.amountReceived)}
          badge={`${stats.collectionRate}% collected`}
          progress={stats.collectionRate}
          foot={`Net of refunds · ${formatCurrency(stats.paymentsThisMonth)} this month`}
          icon={<FaWallet />}
          tone="success"
          onClick={() => navigate('/payments')}
        />
        <StatCard
          label="Pending Payments"
          value={formatCurrency(stats.pendingPayments)}
          badge={stats.overdueCount > 0 ? `${stats.overdueCount} overdue` : 'Within terms'}
          progress={100 - stats.collectionRate}
          foot={
            stats.overdueAmount > 0
              ? `${formatCurrency(stats.overdueAmount)} past due date`
              : `${upcoming.pendingPayments.length} project(s) with open balance`
          }
          icon={<FaExclamationCircle />}
          tone={stats.overdueCount > 0 ? 'danger' : 'warning'}
          onClick={() => navigate('/payments')}
        />
        <StatCard
          label="Total Expenses"
          value={formatCurrency(stats.totalExpenses)}
          badge={
            stats.totalExpenses
              ? `${Math.round((stats.directExpenses / stats.totalExpenses) * 100)}% project direct`
              : '₹0 spend'
          }
          progress={stats.totalExpenses ? Math.round((stats.directExpenses / stats.totalExpenses) * 100) : 0}
          foot={`${formatCurrency(stats.directExpenses)} direct · ${formatCurrency(stats.overheadExpenses)} overhead`}
          icon={<FaCoins />}
          tone="danger"
          onClick={() => navigate('/expenses')}
        />
        <StatCard
          label="Net Project Profit"
          value={formatCurrency(stats.projectProfit)}
          badge={`${stats.projectMargin}% margin`}
          progress={Math.max(0, stats.projectMargin)}
          foot="Contracted revenue minus direct project spend"
          icon={<FaChartLine />}
          tone={stats.projectProfit >= 0 ? 'gold' : 'danger'}
          onClick={() => navigate('/expenses')}
        />
      </div>

      {/* ==================== 5 CORE BUSINESS CHARTS ==================== */}
      <section className="dash-section">
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">Financial Performance &amp; Service Pipeline</h2>
            <div className="dash-section-sub">
              Revenue trajectory, receivables collection, service mix, delivery stages and monthly operating spend
            </div>
          </div>
          <div className="segment">
            <button type="button" className={periodMonths === 6 ? 'active' : ''} onClick={() => setPeriodMonths(6)}>
              Last 6 Months
            </button>
            <button type="button" className={periodMonths === 12 ? 'active' : ''} onClick={() => setPeriodMonths(12)}>
              Last 12 Months
            </button>
          </div>
        </div>

        <div className="grid-cards g-2 mb-3">
          <Panel
            title="Monthly Revenue & Cash Collection"
            subtitle={`Contracted value vs payments received (${periodMonths}-month window)`}
            icon={<FaChartLine />}
            actions={
              <button type="button" className="btn btn-sm btn-quiet" onClick={() => navigate('/reports')}>
                Revenue report
              </button>
            }
          >
            <div className="chart-kpi-strip">
              <div className="chart-kpi-box">
                <div className="ckb-lbl">Contracted ({periodMonths}M)</div>
                <div className="ckb-val">{formatCurrency(periodTotals.billed)}</div>
              </div>
              <div className="chart-kpi-box">
                <div className="ckb-lbl">Received ({periodMonths}M)</div>
                <div className="ckb-val" style={{ color: 'var(--success)' }}>
                  {formatCurrency(periodTotals.received)}
                </div>
              </div>
              <div className="chart-kpi-box">
                <div className="ckb-lbl">Net Cash ({periodMonths}M)</div>
                <div className="ckb-val">{formatCurrency(periodTotals.netCash)}</div>
              </div>
            </div>
            <LineChart
              labels={monthly.map((m) => monthLabel(m.key))}
              datasets={[
                { label: 'Payments Received', data: monthly.map((m) => m.received), borderColor: '#D4AF37' },
                {
                  label: 'Contracted Value',
                  data: monthly.map((m) => m.billed),
                  borderColor: '#1F1F1F',
                  backgroundColor: 'rgba(31,31,31,0.04)',
                },
                {
                  label: 'Net Cash (In − Out)',
                  data: monthly.map((m) => m.netCash),
                  borderColor: '#198754',
                  borderDash: [4, 4],
                  fill: false,
                },
              ]}
              formatValue={(v) => formatCurrency(v)}
              tickFormat={(v) => formatCurrency(v, { compact: true })}
              height={245}
            />
            <ChartLegend
              items={[
                { label: 'Payments Received', color: '#D4AF37' },
                { label: 'Contracted Value', color: '#1F1F1F' },
                { label: 'Net Cash Flow', color: '#198754' },
              ]}
            />
          </Panel>

          <Panel
            title="Payments Received vs Pending"
            subtitle="Monthly cash collected vs uncollected project value"
            icon={<FaWallet />}
            actions={
              <button type="button" className="btn btn-sm btn-quiet" onClick={() => navigate('/payments')}>
                Open ledger
              </button>
            }
          >
            <div className="chart-kpi-strip">
              <div className="chart-kpi-box">
                <div className="ckb-lbl">Total Received</div>
                <div className="ckb-val" style={{ color: 'var(--success)' }}>
                  {formatCurrency(stats.amountReceived)}
                </div>
              </div>
              <div className="chart-kpi-box">
                <div className="ckb-lbl">Total Pending</div>
                <div className="ckb-val" style={{ color: '#a96d12' }}>
                  {formatCurrency(stats.pendingPayments)}
                </div>
              </div>
              <div className="chart-kpi-box">
                <div className="ckb-lbl">Overdue Portion</div>
                <div className="ckb-val" style={{ color: stats.overdueAmount > 0 ? 'var(--danger)' : undefined }}>
                  {formatCurrency(stats.overdueAmount)}
                </div>
              </div>
            </div>
            <BarChart
              labels={monthly.map((m) => monthLabel(m.key))}
              datasets={[
                { label: 'Received', data: monthly.map((m) => m.received), backgroundColor: '#D4AF37' },
                {
                  label: 'Uncollected / Pending',
                  data: monthly.map((m) => Math.max(0, round2(m.billed - m.received))),
                  backgroundColor: '#2B2B2B',
                },
              ]}
              stacked
              formatValue={(v) => formatCurrency(v)}
              tickFormat={(v) => formatCurrency(v, { compact: true })}
              height={245}
            />
            <ChartLegend
              items={[
                { label: 'Received', value: `${stats.collectionRate}%`, color: '#D4AF37' },
                { label: 'Pending Balance', value: `${100 - stats.collectionRate}%`, color: '#2B2B2B' },
              ]}
            />
          </Panel>
        </div>

        <div className="grid-cards g-3">
          <Panel
            title="Projects by Service Category"
            subtitle={serviceMetric === 'value' ? 'Contracted revenue per service line' : 'Project volume per service line'}
            icon={<FaLayerGroup />}
            actions={
              <div className="segment">
                <button
                  type="button"
                  className={serviceMetric === 'value' ? 'active' : ''}
                  onClick={() => setServiceMetric('value')}
                >
                  Value ₹
                </button>
                <button
                  type="button"
                  className={serviceMetric === 'count' ? 'active' : ''}
                  onClick={() => setServiceMetric('count')}
                >
                  Count
                </button>
              </div>
            }
          >
            <BarChart
              labels={services.map((s) => s.label)}
              datasets={[
                {
                  label: serviceMetric === 'value' ? 'Contracted Value' : 'Projects',
                  data: services.map((s) => (serviceMetric === 'value' ? s.value : s.count)),
                  backgroundColor: '#D4AF37',
                },
              ]}
              horizontal
              formatValue={(v) => (serviceMetric === 'value' ? formatCurrency(v) : `${v} project(s)`)}
              tickFormat={(v) => (serviceMetric === 'value' ? formatCurrency(v, { compact: true }) : v)}
              height={240}
            />
            <ChartLegend
              items={services.slice(0, 4).map((s, idx) => ({
                label: s.label,
                value: serviceMetric === 'value' ? formatCurrency(s.value, { compact: true }) : s.count,
                color: PALETTE[idx % PALETTE.length],
              }))}
            />
          </Panel>

          <Panel
            title="Project Status Distribution"
            subtitle="Live breakdown across delivery stages"
            icon={<FaChartPie />}
            actions={
              <button type="button" className="btn btn-sm btn-quiet" onClick={() => navigate('/projects')}>
                All projects
              </button>
            }
          >
            <DoughnutChart
              labels={statuses.map((s) => s.label)}
              values={statuses.map((s) => s.value)}
              colors={statuses.map((s, i) => STATUS_COLORS[s.label] || PALETTE[i % PALETTE.length])}
              centerValue={stats.totalProjects}
              centerLabel="Projects"
              formatValue={(v) => `${v} project(s)`}
              height={225}
            />
            <ChartLegend
              items={statuses.map((s, idx) => ({
                label: s.label,
                value: s.value,
                color: STATUS_COLORS[s.label] || PALETTE[idx % PALETTE.length],
              }))}
            />
          </Panel>

          <Panel
            title="Monthly Expenses"
            subtitle={`Direct project spend vs overhead (${periodMonths}M)`}
            icon={<FaChartBar />}
            actions={
              <button type="button" className="btn btn-sm btn-quiet" onClick={() => navigate('/expenses')}>
                Expenses
              </button>
            }
          >
            <BarChart
              labels={monthly.map((m) => monthLabel(m.key))}
              datasets={[
                {
                  label: 'Direct Project Spend',
                  data: monthly.map((m) => m.directExpenses),
                  backgroundColor: '#C08552',
                },
                {
                  label: 'Business Overhead',
                  data: monthly.map((m) => m.overheadExpenses),
                  backgroundColor: '#2F2F2F',
                },
              ]}
              stacked
              formatValue={(v) => formatCurrency(v)}
              tickFormat={(v) => formatCurrency(v, { compact: true })}
              height={225}
            />
            <ChartLegend
              items={[
                { label: 'Direct to Projects', value: formatCurrency(stats.directExpenses, { compact: true }), color: '#C08552' },
                { label: 'Overhead', value: formatCurrency(stats.overheadExpenses, { compact: true }), color: '#2F2F2F' },
                ...(expensesByCat[0]
                  ? [{ label: `Top: ${expensesByCat[0].label}`, value: formatCurrency(expensesByCat[0].value, { compact: true }), color: '#D4AF37' }]
                  : []),
              ]}
            />
          </Panel>
        </div>
      </section>

      {/* ==================== 8 DEDICATED UPCOMING & OVERDUE RADAR SECTIONS ==================== */}
      <section className="dash-section" ref={radarRef}>
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">Operational Radar &amp; Renewal Watch</h2>
            <div className="dash-section-sub">
              Dedicated trackers for project deliveries, client receivables, domain &amp; server expirations, AMC contracts and follow-ups
            </div>
          </div>
          <div className="segment">
            <button type="button" className={radarTab === 'all' ? 'active' : ''} onClick={() => setRadarTab('all')}>
              All 8 Trackers
            </button>
            <button type="button" className={radarTab === 'urgent' ? 'active' : ''} onClick={() => setRadarTab('urgent')}>
              Urgent Only ({radarWidgets.filter((w) => w.urgent && w.count > 0).length})
            </button>
            <button type="button" className={radarTab === 'delivery' ? 'active' : ''} onClick={() => setRadarTab('delivery')}>
              Deliveries &amp; Dues
            </button>
            <button type="button" className={radarTab === 'infra' ? 'active' : ''} onClick={() => setRadarTab('infra')}>
              Domains, Hosting &amp; AMC
            </button>
          </div>
        </div>

        {visibleRadarWidgets.length > 0 ? (
          <div className="grid-cards g-4">
            {visibleRadarWidgets.map((widget) => (
              <RadarWidget key={widget.id} {...widget} />
            ))}
          </div>
        ) : (
          <Panel>
            <div className="radar-empty" style={{ padding: '28px 16px' }}>
              <span className="re-check">
                <FaCheck />
              </span>
              <strong style={{ color: 'var(--text)' }}>No urgent alerts right now</strong>
              <span>Switch back to “All 8 Trackers” to inspect upcoming schedules and 90-day renewals.</span>
            </div>
          </Panel>
        )}
      </section>

      {/* ==================== CLIENT ACQUISITION ANALYTICS ==================== */}
      <section className="dash-section">
        <div className="dash-section-head">
          <div>
            <h2 className="dash-section-title">Client Acquisition Analytics</h2>
            <div className="dash-section-sub">
              Where clients come from, which outreach channels convert, and which referrers generate the highest revenue
            </div>
          </div>
          <button type="button" className="btn btn-sm btn-outline-soft" onClick={() => navigate('/acquisition')}>
            Full acquisition workspace <FaArrowRight style={{ fontSize: 10 }} />
          </button>
        </div>

        <div className="grid-cards g-4 mb-3">
          <StatCard
            label="Via References"
            value={acquisition.referenceClients}
            badge={groupShare(acquisition.referenceClients)}
            progress={Math.round((acquisition.referenceClients / totalTrackedClients) * 100)}
            foot={`${formatCurrency(groupRev('References'))} contracted value`}
            icon={<FaHandshake />}
            tone="gold"
            onClick={() => navigate('/acquisition')}
          />
          <StatCard
            label="Via Direct Outreach"
            value={acquisition.outreachClients}
            badge={groupShare(acquisition.outreachClients)}
            progress={Math.round((acquisition.outreachClients / totalTrackedClients) * 100)}
            foot={`${formatCurrency(groupRev('Direct Outreach'))} contracted value`}
            icon={<FaBullhorn />}
            tone="warning"
            onClick={() => navigate('/acquisition')}
          />
          <StatCard
            label="Via Social Media"
            value={acquisition.socialClients}
            badge={groupShare(acquisition.socialClients)}
            progress={Math.round((acquisition.socialClients / totalTrackedClients) * 100)}
            foot={`${formatCurrency(groupRev('Social Media'))} contracted value`}
            icon={<FaShareAlt />}
            tone="info"
            onClick={() => navigate('/acquisition')}
          />
          <StatCard
            label="Via Website & Search"
            value={acquisition.websiteClients}
            badge={groupShare(acquisition.websiteClients)}
            progress={Math.round((acquisition.websiteClients / totalTrackedClients) * 100)}
            foot={`${formatCurrency(groupRev('Website'))} contracted value`}
            icon={<FaGlobe />}
            tone="success"
            onClick={() => navigate('/acquisition')}
          />
        </div>

        <div className="grid-cards g-3 mb-3">
          <Panel
            title="Total Clients by Acquisition Source"
            subtitle={`${data.clients.length} tracked client(s) · ${acquisition.leads} open lead(s)`}
            icon={<FaChartPie />}
          >
            <DoughnutChart
              labels={acquisition.bySource.map((s) => s.label)}
              values={acquisition.bySource.map((s) => s.clients)}
              centerValue={data.clients.length}
              centerLabel="Clients"
              formatValue={(v) => `${v} client(s)`}
              height={225}
            />
            <ChartLegend
              items={acquisition.bySource.slice(0, 5).map((s, idx) => ({
                label: s.label,
                value: s.clients,
                color: PALETTE[idx % PALETTE.length],
              }))}
            />
          </Panel>

          <Panel
            title="Revenue by Acquisition Source"
            subtitle="Contracted project value vs cash received"
            icon={<FaChartBar />}
          >
            <BarChart
              labels={acqSourcesTop.map((s) => s.label)}
              datasets={[
                { label: 'Contracted Value', data: acqSourcesTop.map((s) => s.revenue), backgroundColor: '#D4AF37' },
                { label: 'Cash Received', data: acqSourcesTop.map((s) => s.received), backgroundColor: '#1F1F1F' },
              ]}
              horizontal
              formatValue={(v) => formatCurrency(v)}
              tickFormat={(v) => formatCurrency(v, { compact: true })}
              height={225}
            />
            <ChartLegend
              items={[
                { label: 'Contracted Value', color: '#D4AF37' },
                { label: 'Cash Received', color: '#1F1F1F' },
              ]}
            />
          </Panel>

          <Panel
            title="Client Conversion by Source"
            subtitle={`Overall lead-to-client conversion: ${overallConversionRate}%`}
            icon={<FaRocket />}
          >
            <BarChart
              labels={acqSourcesTop.map((s) => s.label)}
              datasets={[
                {
                  label: 'Conversion Rate',
                  data: acqSourcesTop.map((s) => s.conversion),
                  backgroundColor: '#198754',
                },
              ]}
              horizontal
              formatValue={(v) => `${v}% converted`}
              tickFormat={(v) => `${v}%`}
              height={225}
            />
            <ChartLegend
              items={[
                { label: `Converted (${overallConversionRate}% avg)`, color: '#198754' },
              ]}
            />
          </Panel>
        </div>

        <div className="grid-cards g-2">
          <Panel
            title="Top Referral Sources"
            subtitle="Click any referrer to inspect all clients they introduced"
            icon={<FaHandshake />}
            actions={
              <button type="button" className="btn btn-sm btn-quiet" onClick={() => navigate('/acquisition')}>
                Manage referrers
              </button>
            }
          >
            {references.length > 0 ? (
              <div>
                {references.slice(0, 5).map((row, index) => (
                  <button
                    key={row.reference.id}
                    type="button"
                    className="ref-leader-row"
                    onClick={() => setSelectedRef(row)}
                  >
                    <span className="ref-rank">#{index + 1}</span>
                    <div className="detail-avatar" style={{ width: 34, height: 34, fontSize: 12, borderRadius: 9 }}>
                      {initials(row.reference.name)}
                    </div>
                    <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                      <div className="cell-strong" style={{ fontSize: 13.5 }}>
                        {row.reference.name}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        {row.reference.company || row.reference.relationship || 'Referrer'} · {row.total} referred ·{' '}
                        {row.converted} converted
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div className="cell-num" style={{ fontWeight: 700, fontSize: 13.5 }}>
                        {formatCurrency(row.projectValue)}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--success)' }}>
                        {formatCurrency(row.revenue)} received
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="radar-empty">
                <span>No reference people recorded yet.</span>
              </div>
            )}
          </Panel>

          <Panel
            title="Channel Performance Breakdown"
            subtitle="Clients, conversion rate and revenue generated by source"
            icon={<FaChartLine />}
            flush
          >
            <div className="table-wrap">
              <table className="bm-table">
                <thead>
                  <tr>
                    <th>Acquisition Source</th>
                    <th className="text-right">Clients</th>
                    <th className="text-right">Conv.</th>
                    <th className="text-right">Revenue</th>
                    <th className="text-right">Received</th>
                  </tr>
                </thead>
                <tbody>
                  {acquisition.bySource.slice(0, 6).map((row) => (
                    <tr key={row.label} onClick={() => navigate('/clients')} style={{ cursor: 'pointer' }}>
                      <td>
                        <SourceBadge source={row.label} />
                      </td>
                      <td className="text-right cell-num">{row.clients}</td>
                      <td className="text-right cell-num">{row.conversion}%</td>
                      <td className="text-right cell-num cell-strong">{formatCurrency(row.revenue)}</td>
                      <td className="text-right cell-num" style={{ color: 'var(--success)' }}>
                        {formatCurrency(row.received)}
                      </td>
                    </tr>
                  ))}
                  {acquisition.bySource.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--muted)', padding: 20 }}>
                        Add clients to see source attribution.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </section>

      {/* ==================== PROFITABILITY LEDGER & RECENT ACTIVITY ==================== */}
      <section className="dash-section">
        <div className="grid-cards g-2-1">
          <Panel
            title="Active Pipeline & Project Profitability"
            subtitle="Project-level revenue, collections, direct costs and net margins"
            icon={<FaProjectDiagram />}
            flush
            actions={
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <div className="segment">
                  <button
                    type="button"
                    className={pipelineFilter === 'active' ? 'active' : ''}
                    onClick={() => setPipelineFilter('active')}
                  >
                    Active ({stats.activeProjects})
                  </button>
                  <button
                    type="button"
                    className={pipelineFilter === 'owing' ? 'active' : ''}
                    onClick={() => setPipelineFilter('owing')}
                  >
                    Owing Balance
                  </button>
                  <button
                    type="button"
                    className={pipelineFilter === 'profit' ? 'active' : ''}
                    onClick={() => setPipelineFilter('profit')}
                  >
                    Top Profit
                  </button>
                  <button
                    type="button"
                    className={pipelineFilter === 'all' ? 'active' : ''}
                    onClick={() => setPipelineFilter('all')}
                  >
                    All
                  </button>
                </div>
              </div>
            }
          >
            <div className="profit-compare-bar">
              <div className="profit-compare-box">
                <div>
                  <div className="pcb-lbl">Net Project Profit</div>
                  <div className="pcb-formula">Project Revenue − Direct Project Expenses</div>
                </div>
                <div className="pcb-val" style={{ color: '#8a6f16' }}>
                  {formatCurrency(stats.projectProfit)}
                </div>
              </div>
              <div className="profit-compare-box">
                <div>
                  <div className="pcb-lbl">Overall Business Profit</div>
                  <div className="pcb-formula">Cash Received − All Expenses (incl. Overhead)</div>
                </div>
                <div className="pcb-val" style={{ color: stats.netProfit >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                  {formatCurrency(stats.netProfit)}
                </div>
              </div>
            </div>

            <div className="table-wrap">
              <table className="bm-table dash-profit-table">
                <thead>
                  <tr>
                    <th>Project &amp; Client</th>
                    <th style={{ minWidth: 122 }}>Stage &amp; Progress</th>
                    <th className="text-right">Revenue</th>
                    <th className="text-right">Pending</th>
                    <th className="text-right">Direct Spend</th>
                    <th className="text-right">Net Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {pipelineRows.slice(0, 8).map((row) => (
                    <tr
                      key={row.project.id}
                      onClick={() => navigate(`/projects/${row.project.id}`)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td className="dash-profit-project">
                        <div className="cell-strong" title={row.project.name}>{row.project.name}</div>
                        <div className="dpp-sub">
                          {clientLabel(clientMap[row.project.clientId])} · {row.project.serviceCategory}
                        </div>
                      </td>
                      <td>
                        <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                          <Badge status={row.project.status} />
                          <span className="cell-num" style={{ fontSize: 11, color: 'var(--muted)' }}>
                            {row.project.progress || 0}%
                          </span>
                        </div>
                        <ProgressBar
                          value={row.project.progress || 0}
                          tone={row.project.status === 'Completed' ? 'success' : 'gold'}
                        />
                      </td>
                      <td className="text-right cell-num">{formatCurrency(row.revenue)}</td>
                      <td
                        className="text-right cell-num"
                        style={{
                          color: row.payState.overdue
                            ? 'var(--danger)'
                            : row.payState.pending > 0.5
                              ? '#a96d12'
                              : 'var(--muted-2)',
                          fontWeight: row.payState.pending > 0.5 ? 600 : 400,
                        }}
                      >
                        {row.payState.pending > 0.5 ? formatCurrency(row.payState.pending) : 'Paid'}
                      </td>
                      <td className="text-right cell-num">{formatCurrency(row.expenses)}</td>
                      <td className="text-right cell-num">
                        <span
                          className="cell-strong"
                          style={{ color: row.profit >= 0 ? 'var(--success)' : 'var(--danger)' }}
                        >
                          {formatCurrency(row.profit)}
                        </span>
                        <span style={{ fontSize: 11, color: 'var(--muted-2)', marginLeft: 4 }}>({row.margin}%)</span>
                      </td>
                    </tr>
                  ))}
                  {pipelineRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>
                        No projects match this filter.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <div className="table-footer">
              <span>Showing {Math.min(8, pipelineRows.length)} of {pipelineRows.length} project(s)</span>
              <div className="d-flex gap-2">
                <button type="button" className="btn btn-sm btn-outline-soft" onClick={() => navigate('/master-data')}>
                  <FaTable /> Complete Master Data
                </button>
                <button type="button" className="btn btn-sm btn-gold" onClick={() => navigate('/projects')}>
                  All Projects <FaArrowRight style={{ fontSize: 10 }} />
                </button>
              </div>
            </div>
          </Panel>

          <Panel
            title="Recent Business Activity"
            subtitle="Click any event to jump to its record"
            icon={<FaClock />}
            flush
            actions={
              <div className="segment">
                <button
                  type="button"
                  className={activityFilter === 'all' ? 'active' : ''}
                  onClick={() => setActivityFilter('all')}
                >
                  All
                </button>
                <button
                  type="button"
                  className={activityFilter === 'crm' ? 'active' : ''}
                  onClick={() => setActivityFilter('crm')}
                >
                  CRM
                </button>
                <button
                  type="button"
                  className={activityFilter === 'finance' ? 'active' : ''}
                  onClick={() => setActivityFilter('finance')}
                >
                  Finance
                </button>
                <button
                  type="button"
                  className={activityFilter === 'ops' ? 'active' : ''}
                  onClick={() => setActivityFilter('ops')}
                >
                  Ops
                </button>
              </div>
            }
          >
            <div className="dash-activity-list">
              {filteredActivities.map((activity) => {
                const meta = ACTIVITY_META[activity.type] || { icon: <FaClock />, tone: 'muted' };
                return (
                  <button
                    key={activity.id}
                    type="button"
                    className="dash-activity-item"
                    onClick={() => navigate(resolveActivityLink(activity))}
                  >
                    <span className={`dash-act-icon radar-icon ${meta.tone}`}>{meta.icon}</span>
                    <div className="dash-act-main">
                      <div className="dash-act-top">
                        <span className="dash-act-title">{activity.title}</span>
                        <span className="dash-act-time">{formatDateTime(activity.date)}</span>
                      </div>
                      <div className="dash-act-desc">{activity.description}</div>
                    </div>
                  </button>
                );
              })}
              {filteredActivities.length === 0 ? (
                <div className="radar-empty" style={{ padding: '32px 16px' }}>
                  <span>No activity recorded in this category yet.</span>
                </div>
              ) : null}
            </div>
            <div className="radar-foot">
              <span className="radar-foot-summary">{(data.activities || []).length} total logged events</span>
              <button type="button" className="radar-foot-btn" onClick={() => navigate('/master-data')}>
                Full audit log <FaArrowRight style={{ fontSize: 10 }} />
              </button>
            </div>
          </Panel>
        </div>
      </section>

      {/* ==================== REFERRER DRILL-DOWN MODAL ==================== */}
      <Modal
        open={Boolean(selectedRef)}
        onClose={() => setSelectedRef(null)}
        size="wide"
        title={selectedRef ? `Clients Referred by ${selectedRef.reference.name}` : ''}
        subtitle={
          selectedRef
            ? `${selectedRef.total} referred · ${selectedRef.converted} converted · ${formatCurrency(selectedRef.projectValue)} project value · ${formatCurrency(selectedRef.revenue)} received`
            : ''
        }
        footer={
          <div className="d-flex justify-content-between w-100">
            <button
              type="button"
              className="btn btn-outline-soft"
              onClick={() => {
                setSelectedRef(null);
                navigate('/acquisition');
              }}
            >
              Open Acquisition Module
            </button>
            <button type="button" className="btn btn-gold" onClick={() => setSelectedRef(null)}>
              Done
            </button>
          </div>
        }
      >
        {selectedRef && selectedRef.clients.length > 0 ? (
          <div className="table-wrap">
            <table className="bm-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Acquisition Source</th>
                  <th>Lead Status</th>
                  <th className="text-right">Contracted Value</th>
                </tr>
              </thead>
              <tbody>
                {selectedRef.clients.map((client) => {
                  const clientVal = round2(
                    sum(
                      (data.projects || []).filter((p) => p.clientId === client.id && p.status !== 'Cancelled'),
                      (p) => computeProjectTotal(p).total,
                    ),
                  );
                  return (
                    <tr
                      key={client.id}
                      onClick={() => {
                        setSelectedRef(null);
                        navigate(`/clients/${client.id}`);
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <td style={{ minWidth: 185 }}>
                        <div className="cell-strong">{client.company || client.name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                          {client.name} · {client.id}
                        </div>
                      </td>
                      <td>
                        <SourceBadge source={client.acquisitionSource} />
                      </td>
                      <td>
                        <Badge status={client.leadStatus || client.status} />
                      </td>
                      <td className="text-right cell-num cell-strong">{formatCurrency(clientVal)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ color: 'var(--muted)', fontSize: 13 }}>No clients linked to this reference person yet.</div>
        )}
      </Modal>
    </>
  );
}
