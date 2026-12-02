'use client';

import { Fragment, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaChevronDown,
  FaChevronLeft,
  FaChevronRight,
  FaDatabase,
  FaDownload,
  FaExternalLinkAlt,
  FaSearch,
} from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import { PageHeader, Panel, StatCard } from '../components/ui/Card';
import { SelectInput, TextInput } from '../components/ui/Form';
import Badge from '../components/ui/Badge';
import {
  clientLabel,
  computeProjectTotal,
  documentTotals,
  invoiceState,
  paymentNet,
  projectPaymentState,
} from '../services/selectors';
import { downloadCSV, formatCurrency, formatDate } from '../lib/format';

const TYPE_ORDER = [
  ['clients', 'Client'],
  ['projects', 'Project'],
  ['projectTasks', 'Task'],
  ['payments', 'Payment'],
  ['quotations', 'Quotation'],
  ['invoices', 'Invoice'],
  ['domains', 'Domain'],
  ['hosting', 'Hosting'],
  ['maintenanceContracts', 'AMC Contract'],
  ['supportTickets', 'Support Ticket'],
  ['expenses', 'Expense'],
  ['followups', 'Follow-up'],
  ['documents', 'Document'],
  ['referencePersons', 'Reference Person'],
  ['activities', 'Activity'],
];

const TYPE_TONE = {
  clients: 'gold',
  projects: 'info',
  projectTasks: 'muted',
  payments: 'success',
  quotations: 'warning',
  invoices: 'info',
  domains: 'gold',
  hosting: 'warning',
  maintenanceContracts: 'success',
  supportTickets: 'danger',
  expenses: 'danger',
  followups: 'warning',
  documents: 'muted',
  referencePersons: 'gold',
  activities: 'muted',
};

const HIDDEN_KEYS = new Set(['createdAt', 'updatedAt', 'fileData', 'id']);

function buildRows(data) {
  const rows = [];
  const clientName = (id) => {
    const client = data.clients.find((c) => c.id === id);
    return client ? clientLabel(client) : '';
  };
  const projectName = (id) => data.projects.find((p) => p.id === id)?.name || '';
  const clientValue = (id) =>
    data.projects
      .filter((p) => p.clientId === id && p.status !== 'Cancelled')
      .reduce((acc, p) => acc + computeProjectTotal(p).total, 0);

  const push = (typeKey, type, record, extra) => {
    rows.push({
      typeKey,
      type,
      id: record.id,
      title: extra.title || record.name || record.title || record.id,
      client: extra.client || '',
      project: extra.project || '',
      status: extra.status || '',
      amount: extra.amount ?? null,
      date: extra.date || '',
      summary: extra.summary || '',
      link: extra.link || '',
      raw: record,
    });
  };

  data.clients.forEach((c) =>
    push('clients', 'Client', c, {
      title: c.company || c.name,
      client: c.company || c.name,
      status: c.status,
      amount: clientValue(c.id),
      date: c.registrationDate,
      summary: [c.name, c.phone, c.email, c.city, c.acquisitionSource].filter(Boolean).join(' · '),
      link: `/clients/${c.id}`,
    }),
  );

  data.projects.forEach((p) => {
    const state = projectPaymentState(p, data.payments);
    push('projects', 'Project', p, {
      title: p.name,
      client: clientName(p.clientId),
      status: p.status,
      amount: state.total,
      date: p.expectedDeliveryDate || p.startDate,
      summary: [p.serviceCategory, `${p.progress || 0}% complete`, `Pending ${formatCurrency(state.pending)}`]
        .filter(Boolean)
        .join(' · '),
      link: `/projects/${p.id}`,
    });
  });

  data.projectTasks.forEach((t) =>
    push('projectTasks', 'Task', t, {
      title: t.name,
      project: projectName(t.projectId),
      status: t.status,
      date: t.dueDate,
      summary: [t.description, t.priority, `${t.completion || 0}%`].filter(Boolean).join(' · '),
      link: t.projectId ? `/projects/${t.projectId}` : '/projects',
    }),
  );

  data.payments.forEach((pay) =>
    push('payments', 'Payment', pay, {
      title: `${pay.type} payment`,
      client: clientName(pay.clientId),
      project: projectName(pay.projectId),
      status: pay.status,
      amount: paymentNet(pay) || pay.amount,
      date: pay.date,
      summary: [pay.mode, pay.transactionId, pay.referenceNumber, pay.notes].filter(Boolean).join(' · '),
      link: '/payments',
    }),
  );

  data.quotations.forEach((q) => {
    const totals = documentTotals(q.items || []);
    push('quotations', 'Quotation', q, {
      title: `Quotation ${q.quotationId || q.id}`,
      client: clientName(q.clientId),
      project: projectName(q.projectId),
      status: q.status,
      amount: totals.grandTotal,
      date: q.issueDate,
      summary: [`${(q.items || []).length} line item(s)`, `Valid till ${formatDate(q.validityDate)}`, q.paymentTerms]
        .filter(Boolean)
        .join(' · '),
      link: '/quotations',
    });
  });

  data.invoices.forEach((inv) => {
    const state = invoiceState(inv, data.payments);
    push('invoices', 'Invoice', inv, {
      title: `Invoice ${inv.invoiceId || inv.id}`,
      client: clientName(inv.clientId),
      project: projectName(inv.projectId),
      status: state.status,
      amount: state.grandTotal,
      date: inv.issueDate,
      summary: [`Paid ${formatCurrency(state.paid)}`, `Balance ${formatCurrency(state.outstanding)}`, `Due ${formatDate(inv.dueDate)}`]
        .filter(Boolean)
        .join(' · '),
      link: '/invoices',
    });
  });

  data.domains.forEach((d) =>
    push('domains', 'Domain', d, {
      title: d.domainName,
      client: clientName(d.clientId),
      project: projectName(d.projectId),
      status: d.status,
      amount: Number(d.renewalCost) || 0,
      date: d.expiryDate,
      summary: [d.registrar, `Renewal by ${d.renewalResponsibility || '—'}`, `Auto-renew ${d.autoRenewal || 'No'}`]
        .filter(Boolean)
        .join(' · '),
      link: '/domains',
    }),
  );

  data.hosting.forEach((h) =>
    push('hosting', 'Hosting', h, {
      title: `${h.provider}${h.plan ? ` — ${h.plan}` : ''}`,
      client: clientName(h.clientId),
      project: projectName(h.projectId),
      status: h.status,
      amount: Number(h.renewalCost) || 0,
      date: h.expiryDate,
      summary: [h.serverType, h.serverIp, `SSL ${formatDate(h.sslExpiryDate)}`].filter(Boolean).join(' · '),
      link: '/domains',
    }),
  );

  data.maintenanceContracts.forEach((a) =>
    push('maintenanceContracts', 'AMC Contract', a, {
      title: a.serviceType,
      client: clientName(a.clientId),
      project: projectName(a.projectId),
      status: a.renewalStatus,
      amount: Number(a.amount) || 0,
      date: a.nextRenewalDate || a.endDate,
      summary: [a.billingFrequency, a.supportScope].filter(Boolean).join(' · '),
      link: '/maintenance',
    }),
  );

  data.supportTickets.forEach((t) =>
    push('supportTickets', 'Support Ticket', t, {
      title: t.title,
      client: clientName(t.clientId),
      project: projectName(t.projectId),
      status: t.status,
      date: t.createdDate,
      summary: [t.priority, t.description].filter(Boolean).join(' · '),
      link: '/maintenance',
    }),
  );

  data.expenses.forEach((e) =>
    push('expenses', 'Expense', e, {
      title: e.title,
      client: e.clientId ? clientName(e.clientId) : '',
      project: projectName(e.projectId),
      status: e.category,
      amount: Number(e.amount) || 0,
      date: e.date,
      summary: [e.vendor, e.paymentMode, e.notes].filter(Boolean).join(' · '),
      link: '/expenses',
    }),
  );

  data.followups.forEach((f) =>
    push('followups', 'Follow-up', f, {
      title: f.type,
      client: clientName(f.clientId),
      project: projectName(f.projectId),
      status: f.status,
      date: f.nextDate || f.date,
      summary: [f.method, f.notes].filter(Boolean).join(' · '),
      link: '/follow-ups',
    }),
  );

  data.documents.forEach((doc) =>
    push('documents', 'Document', doc, {
      title: doc.name,
      client: doc.clientId ? clientName(doc.clientId) : '',
      project: projectName(doc.projectId),
      status: doc.category,
      date: doc.uploadDate,
      summary: [doc.fileType, doc.fileRef, doc.notes].filter(Boolean).join(' · '),
      link: '/documents',
    }),
  );

  data.referencePersons.forEach((ref) =>
    push('referencePersons', 'Reference Person', ref, {
      title: ref.name,
      status: ref.relationship,
      date: (ref.createdAt || '').slice(0, 10),
      summary: [ref.company, ref.contactNumber, ref.email].filter(Boolean).join(' · '),
      link: '/acquisition',
    }),
  );

  data.activities.forEach((act) =>
    push('activities', 'Activity', act, {
      title: act.title,
      client: act.clientId ? clientName(act.clientId) : '',
      project: projectName(act.projectId),
      date: (act.date || '').slice(0, 10),
      summary: act.description,
      link: '/dashboard',
    }),
  );

  return rows;
}

function rawFields(record) {
  return Object.entries(record || {}).filter(
    ([key, value]) => !HIDDEN_KEYS.has(key) && value !== '' && value !== null && value !== undefined,
  );
}

function fieldValue(value) {
  if (Array.isArray(value)) {
    if (!value.length) return '';
    if (typeof value[0] === 'object') {
      return value
        .map((item) =>
          Object.entries(item)
            .filter(([k]) => k !== 'id')
            .map(([k, v]) => `${k}: ${v}`)
            .join(', '),
        )
        .join(' | ');
    }
    return value.join(', ');
  }
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

const SORT_KEYS = [
  { key: 'type', label: 'Type' },
  { key: 'id', label: 'ID' },
  { key: 'title', label: 'Title' },
  { key: 'status', label: 'Status' },
  { key: 'amount', label: 'Amount' },
  { key: 'date', label: 'Date' },
];

export default function MasterData() {
  const { data } = useStore();
  const { toast } = useUi();
  const navigate = useNavigate();

  const [typeFilter, setTypeFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sort, setSort] = useState({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [expanded, setExpanded] = useState(null);

  const allRows = useMemo(() => buildRows(data), [data]);

  const counts = useMemo(() => {
    const map = {};
    allRows.forEach((row) => {
      map[row.typeKey] = (map[row.typeKey] || 0) + 1;
    });
    return map;
  }, [allRows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allRows.filter((row) => {
      if (typeFilter !== 'All' && row.typeKey !== typeFilter) return false;
      if (fromDate && row.date && row.date < fromDate) return false;
      if (toDate && row.date && row.date > toDate) return false;
      if (q) {
        const hay = `${row.type} ${row.id} ${row.title} ${row.client} ${row.project} ${row.status} ${row.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av === bv) return 0;
      if (av === '' || av === null || av === undefined) return 1;
      if (bv === '' || bv === null || bv === undefined) return -1;
      if (sort.key === 'amount') return (Number(av) - Number(bv)) * dir;
      return String(av).localeCompare(String(bv), undefined, { numeric: true }) * dir;
    });
  }, [allRows, typeFilter, query, fromDate, toDate, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const totals = useMemo(() => {
    const amount = filtered.reduce((acc, row) => acc + (Number(row.amount) || 0), 0);
    const withAmount = filtered.filter((row) => row.amount !== null && row.amount !== '').length;
    return { amount, withAmount };
  }, [filtered]);

  const toggleSort = (key) => {
    setPage(1);
    setSort((prev) => {
      if (prev.key !== key) return { key, dir: 'asc' };
      return { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' };
    });
  };

  const exportCSV = () => {
    downloadCSV(
      `master-data-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Record Type', value: (r) => r.type },
        { label: 'Record ID', value: (r) => r.id },
        { label: 'Title', value: (r) => r.title },
        { label: 'Client', value: (r) => r.client },
        { label: 'Project', value: (r) => r.project },
        { label: 'Status', value: (r) => r.status },
        { label: 'Amount', value: (r) => (r.amount === null ? '' : r.amount) },
        { label: 'Date', value: (r) => r.date },
        { label: 'Summary', value: (r) => r.summary },
        { label: 'All Fields', value: (r) => rawFields(r.raw).map(([k, v]) => `${k}: ${fieldValue(v)}`).join(' | ') },
      ],
      filtered,
    );
    toast('success', 'Master export ready', `${filtered.length} records exported to CSV.`);
  };

  return (
    <>
      <PageHeader
        title="Master Data"
        subtitle="Every record from every module in one searchable table"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Master Data</span>
          </>
        }
        actions={
          <button type="button" className="btn btn-gold" onClick={exportCSV}>
            <FaDownload /> Export everything (CSV)
          </button>
        }
      />

      <div className="grid-cards g-4 mb-3">
        <StatCard label="Total Records" value={allRows.length} foot="Across all modules" icon={<FaDatabase />} />
        <StatCard label="Matching Filters" value={filtered.length} foot="In the table below" icon={<FaSearch />} tone="info" />
        <StatCard label="Clients" value={counts.clients || 0} foot={`${counts.projects || 0} projects · ${counts.payments || 0} payments`} icon={<FaDatabase />} tone="gold" />
        <StatCard
          label="Amount in View"
          value={formatCurrency(totals.amount)}
          foot={`${totals.withAmount} records carry a value`}
          icon={<FaDatabase />}
          tone="success"
        />
      </div>

      <div className="filter-bar">
        <FaDatabase style={{ color: 'var(--gold-hover)' }} />
        <div className="toolbar-search" style={{ flex: '1 1 260px', maxWidth: 380 }}>
          <FaSearch className="ts-icon" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search every field: names, IDs, amounts, notes…"
          />
        </div>
        <div style={{ minWidth: 190 }}>
          <SelectInput
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'All', label: `All record types (${allRows.length})` },
              ...TYPE_ORDER.map(([key, label]) => ({ value: key, label: `${label} (${counts[key] || 0})` })),
            ]}
          />
        </div>
        <div>
          <TextInput
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            aria-label="From date"
          />
        </div>
        <div>
          <TextInput
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            aria-label="To date"
          />
        </div>
        <div style={{ width: 110 }}>
          <SelectInput
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            options={[
              { value: 25, label: '25 / page' },
              { value: 50, label: '50 / page' },
              { value: 100, label: '100 / page' },
            ]}
          />
        </div>
        {(query || typeFilter !== 'All' || fromDate || toDate) ? (
          <button
            type="button"
            className="btn btn-sm btn-quiet"
            onClick={() => {
              setQuery('');
              setTypeFilter('All');
              setFromDate('');
              setToDate('');
              setPage(1);
            }}
          >
            Reset
          </button>
        ) : null}
      </div>

      <Panel flush>
        <div className="table-wrap">
          <table className="bm-table master-table">
            <thead>
              <tr>
                <th style={{ width: 44 }} />
                <th style={{ width: 130 }} className="sortable" onClick={() => toggleSort('type')}>
                  Type
                </th>
                <th style={{ width: 120 }} className="sortable" onClick={() => toggleSort('id')}>
                  ID
                </th>
                <th className="sortable" onClick={() => toggleSort('title')}>
                  Title / Name
                </th>
                <th>Client</th>
                <th>Project</th>
                <th className="sortable" onClick={() => toggleSort('status')}>
                  Status
                </th>
                <th className="text-right sortable" onClick={() => toggleSort('amount')}>
                  Amount
                </th>
                <th className="sortable" onClick={() => toggleSort('date')}>
                  Date
                </th>
                <th className="cell-actions" style={{ width: 90 }}>
                  Open
                </th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => {
                const key = `${row.typeKey}:${row.id}`;
                const isOpen = expanded === key;
                return (
                  <Fragment key={key}>
                    <tr className={isOpen ? 'expanded-row' : ''}>
                      <td onClick={() => setExpanded(isOpen ? null : key)} style={{ cursor: 'pointer', color: 'var(--muted-2)' }}>
                        {isOpen ? <FaChevronDown /> : <FaChevronRight />}
                      </td>
                      <td>
                        <Badge status={row.type} tone={TYPE_TONE[row.typeKey] || 'muted'} dot={false} />
                      </td>
                      <td className="id-cell">{row.id}</td>
                      <td>
                        <div className="cell-strong">{row.title}</div>
                        {row.summary ? (
                          <div style={{ fontSize: 11.5, color: 'var(--muted-2)', maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {row.summary}
                          </div>
                        ) : null}
                      </td>
                      <td>{row.client || '—'}</td>
                      <td>{row.project || '—'}</td>
                      <td>{row.status ? <Badge status={row.status} /> : '—'}</td>
                      <td className="text-right cell-num">
                        {row.amount === null || row.amount === '' ? '—' : formatCurrency(row.amount)}
                      </td>
                      <td className="nowrap">{row.date ? formatDate(row.date) : '—'}</td>
                      <td className="cell-actions">
                        {row.link ? (
                          <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Open record" onClick={() => navigate(row.link)}>
                            <FaExternalLinkAlt />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                    {isOpen ? (
                      <tr className="detail-row">
                        <td colSpan={10}>
                          <div className="master-detail">
                            <div className="form-section-title">All stored fields — {row.type} {row.id}</div>
                            <div className="dl-grid">
                              {rawFields(row.raw).map(([field, value]) => (
                                <div className="dl-item" key={field}>
                                  <div className="dl-label">{field.replace(/([A-Z])/g, ' $1').trim()}</div>
                                  <div className="dl-value">{fieldValue(value)}</div>
                                </div>
                              ))}
                            </div>
                            {row.link ? (
                              <div className="mt-3">
                                <button type="button" className="btn btn-sm btn-outline-soft" onClick={() => navigate(row.link)}>
                                  <FaExternalLinkAlt /> Open in its module
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: 34, color: 'var(--muted)' }}>
                    No records match the current filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={7} style={{ textAlign: 'right' }}>
                  {filtered.length} record(s) in view
                </td>
                <td className="text-right">{formatCurrency(totals.amount)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="table-footer">
          <span>
            Showing {filtered.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–
            {Math.min(currentPage * pageSize, filtered.length)} of {filtered.length} records
          </span>
          <div className="pagination">
            <button type="button" className="page-btn" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>
              <FaChevronLeft />
            </button>
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              const pageNo = totalPages <= 7 ? i + 1 : Math.max(1, Math.min(totalPages - 6, currentPage - 3)) + i;
              if (pageNo > totalPages) return null;
              return (
                <button
                  key={pageNo}
                  type="button"
                  className={`page-btn ${pageNo === currentPage ? 'active' : ''}`}
                  onClick={() => setPage(pageNo)}
                >
                  {pageNo}
                </button>
              );
            })}
            <button type="button" className="page-btn" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>
              <FaChevronRight />
            </button>
          </div>
        </div>
      </Panel>

      <div className="form-hint mt-2">
        Click any row to reveal every stored field for that record. Sorting, filters and the CSV export apply to the whole
        workspace, not just the visible page.
      </div>
    </>
  );
}
