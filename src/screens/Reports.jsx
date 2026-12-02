'use client';

import { useMemo, useState } from 'react';
import { FaChartLine, FaDownload, FaFileContract, FaGlobe, FaServer, FaTools, FaUsers } from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import { PageHeader, Panel, StatCard } from '../components/ui/Card';
import { BarChart, ChartLegend, DoughnutChart, LineChart } from '../components/ui/Charts';
import { Segmented } from '../components/ui/Form';
import { clientLabel, computeProjectTotal, expenseBreakdown, paymentNet, projectPaymentState, serviceCategoryBreakdown, statusBreakdown } from '../services/selectors';
import { downloadCSV, formatCurrency, formatDate, monthLabel, toDateInput } from '../lib/format';

const PRESETS = ['Today', 'This Week', 'This Month', 'Last Month', 'This Quarter', 'This Year', 'Custom'];

function rangeFor(preset) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (preset) {
    case 'Today':
      return { from: toDateInput(start), to: toDateInput(end) };
    case 'This Week': {
      const day = (start.getDay() + 6) % 7;
      const from = new Date(start);
      from.setDate(from.getDate() - day);
      return { from: toDateInput(from), to: toDateInput(end) };
    }
    case 'This Month':
      return { from: toDateInput(new Date(now.getFullYear(), now.getMonth(), 1)), to: toDateInput(end) };
    case 'Last Month': {
      const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const to = new Date(now.getFullYear(), now.getMonth(), 0);
      return { from: toDateInput(from), to: toDateInput(to) };
    }
    case 'This Quarter': {
      const quarter = Math.floor(now.getMonth() / 3) * 3;
      return { from: toDateInput(new Date(now.getFullYear(), quarter, 1)), to: toDateInput(end) };
    }
    case 'This Year':
      return { from: toDateInput(new Date(now.getFullYear(), 0, 1)), to: toDateInput(end) };
    default:
      return null;
  }
}

export default function Reports() {
  const { data } = useStore();
  const { toast } = useUi();
  const [preset, setPreset] = useState('This Month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const range = useMemo(() => {
    if (preset === 'Custom') {
      return { from: customFrom, to: customTo };
    }
    return rangeFor(preset) || { from: '', to: '' };
  }, [preset, customFrom, customTo]);

  const inRange = (date) => {
    if (!date) return false;
    if (range.from && date < range.from) return false;
    if (range.to && date > range.to) return false;
    return true;
  };

  const report = useMemo(() => {
    const clients = data.clients;
    const newClients = clients.filter((c) => inRange(c.registrationDate || c.createdAt));
    const projects = data.projects;
    const newProjects = projects.filter((p) => inRange(p.startDate || p.createdAt));
    const payments = data.payments.filter((p) => inRange(p.date));
    const received = payments.filter((p) => p.status === 'Success').reduce((acc, p) => acc + paymentNet(p), 0);
    const expenses = data.expenses.filter((e) => inRange(e.date));
    const expenseTotal = expenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    const revenue = projects.filter((p) => p.status !== 'Cancelled').reduce((acc, p) => acc + computeProjectTotal(p).total, 0);
    const outstanding = projects
      .map((p) => ({ project: p, state: projectPaymentState(p, data.payments) }))
      .filter((row) => row.state.pending > 0.5)
      .sort((a, b) => b.state.pending - a.state.pending);
    const profitability = projects
      .filter((p) => p.status !== 'Cancelled')
      .map((p) => {
        const directExpenses = data.expenses.filter((e) => e.projectId === p.id).reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
        const total = computeProjectTotal(p).total;
        return { project: p, revenue: total, expenses: directExpenses, profit: total - directExpenses };
      })
      .sort((a, b) => b.profit - a.profit);
    const domainExpiry = data.domains.filter((d) => inRange(d.expiryDate)).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    const hostingExpiry = data.hosting.filter((h) => inRange(h.expiryDate)).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    const amcRenewal = data.maintenanceContracts
      .filter((a) => inRange(a.nextRenewalDate || a.endDate))
      .sort((a, b) => (a.nextRenewalDate || a.endDate).localeCompare(b.nextRenewalDate || b.endDate));
    const byMonth = {};
    payments
      .filter((p) => p.status === 'Success')
      .forEach((p) => {
        const key = (p.date || '').slice(0, 7);
        if (!key) return;
        byMonth[key] = byMonth[key] || { received: 0, expense: 0 };
        byMonth[key].received += paymentNet(p);
      });
    expenses.forEach((e) => {
      const key = (e.date || '').slice(0, 7);
      if (!key) return;
      byMonth[key] = byMonth[key] || { received: 0, expense: 0 };
      byMonth[key].expense += Number(e.amount) || 0;
    });
    const months = Object.keys(byMonth).sort();
    return {
      clients,
      newClients,
      newProjects,
      received,
      revenue,
      expenseTotal,
      outstanding,
      profitability,
      domainExpiry,
      hostingExpiry,
      amcRenewal,
      months: months.map((m) => ({ key: m, ...byMonth[m] })),
    };
  }, [data, range.from, range.to]);

  const services = useMemo(() => serviceCategoryBreakdown(data), [data]);
  const statuses = useMemo(() => statusBreakdown(data), [data]);
  const categories = useMemo(() => expenseBreakdown(data), [data]);

  const exportRows = (filename, headers, rows) => {
    downloadCSV(filename, headers, rows);
    toast('success', 'Export ready', `${filename} downloaded.`);
  };

  return (
    <>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Period-based reporting across clients, projects, revenue and renewals"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Reports</span>
          </>
        }
      />

      <div className="filter-bar">
        <FaChartLine style={{ color: 'var(--gold-hover)' }} />
        <Segmented value={preset} onChange={setPreset} options={PRESETS} />
        {preset === 'Custom' ? (
          <>
            <input className="bm-input" style={{ width: 150 }} type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            <input className="bm-input" style={{ width: 150 }} type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
          </>
        ) : null}
        <div className="ms-auto" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
          {range.from ? `${formatDate(range.from)} — ${formatDate(range.to)}` : 'All time'}
        </div>
      </div>

      <div className="grid-cards g-4 mb-3">
        <StatCard label="Clients" value={report.clients.length} foot={`${report.newClients.length} new in period`} icon={<FaUsers />} />
        <StatCard label="Revenue (all projects)" value={formatCurrency(report.revenue)} foot={`${formatCurrency(report.received)} received in period`} icon={<FaChartLine />} tone="info" />
        <StatCard label="Expenses in Period" value={formatCurrency(report.expenseTotal)} icon={<FaChartLine />} tone="danger" />
        <StatCard label="Outstanding" value={formatCurrency(report.outstanding.reduce((acc, r) => acc + r.state.pending, 0))} foot={`${report.outstanding.length} project(s)`} icon={<FaFileContract />} tone="warning" />
      </div>

      <div className="grid-cards g-2 mb-3">
        <Panel
          title="Revenue vs expenses"
          subtitle="Monthly performance in the selected period"
          icon={<FaChartLine />}
          actions={
            <button
              type="button"
              className="btn btn-sm btn-outline-soft"
              onClick={() =>
                exportRows(
                  `revenue-report-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    { label: 'Month', value: (r) => r.key },
                    { label: 'Received', value: (r) => r.received },
                    { label: 'Expenses', value: (r) => r.expense },
                    { label: 'Net', value: (r) => r.received - r.expense },
                  ],
                  report.months,
                )
              }
            >
              <FaDownload /> CSV
            </button>
          }
        >
          {report.months.length ? (
            <BarChart
              labels={report.months.map((m) => monthLabel(`${m.key}-01`))}
              datasets={[
                { label: 'Received', data: report.months.map((m) => m.received), backgroundColor: '#D4AF37' },
                { label: 'Expenses', data: report.months.map((m) => m.expense), backgroundColor: '#C08552' },
              ]}
              formatValue={(v) => formatCurrency(v)}
              height={250}
            />
          ) : (
            <div style={{ color: 'var(--muted)', fontSize: 13 }}>No activity in the selected period.</div>
          )}
        </Panel>

        <Panel title="Expense breakdown" subtitle="Spend by category" icon={<FaChartLine />}>
          <DoughnutChart labels={categories.map((c) => c.label)} values={categories.map((c) => c.value)} height={250} />
          <ChartLegend items={categories.slice(0, 6).map((c, i) => ({ label: c.label, value: formatCurrency(c.value), color: ['#D4AF37', '#2F2F2F', '#8FA98F', '#7E9BB5', '#C08552', '#B9A88C'][i % 6] }))} />
        </Panel>
      </div>

      <div className="grid-cards g-2 mb-3">
        <Panel title="Project status report" subtitle="All projects by status" icon={<FaFileContract />}>
          <div className="table-wrap">
            <table className="bm-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th className="text-right">Projects</th>
                </tr>
              </thead>
              <tbody>
                {statuses.map((s) => (
                  <tr key={s.label}>
                    <td className="cell-strong">{s.label}</td>
                    <td className="text-right cell-num">{s.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Service category report" subtitle="Projects and value per service" icon={<FaFileContract />}>
          <div className="table-wrap">
            <table className="bm-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th className="text-right">Projects</th>
                  <th className="text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {services.map((s) => (
                  <tr key={s.label}>
                    <td className="cell-strong">{s.label}</td>
                    <td className="text-right cell-num">{s.count}</td>
                    <td className="text-right cell-num">{formatCurrency(s.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Panel
        title="Outstanding payment report"
        subtitle="Clients with money due"
        icon={<FaFileContract />}
        className="mb-3"
        actions={
          <button
            type="button"
            className="btn btn-sm btn-outline-soft"
            onClick={() =>
              exportRows(
                `outstanding-${new Date().toISOString().slice(0, 10)}.csv`,
                [
                  { label: 'Client', value: (r) => clientLabel(data.clients.find((c) => c.id === r.project.clientId)) },
                  { label: 'Project', value: (r) => r.project.name },
                  { label: 'Project Total', value: (r) => r.state.total },
                  { label: 'Received', value: (r) => r.state.received },
                  { label: 'Outstanding', value: (r) => r.state.pending },
                  { label: 'Overdue', value: (r) => (r.state.overdue ? 'Yes' : 'No') },
                  { label: 'Delivery Date', value: (r) => r.project.expectedDeliveryDate },
                ],
                report.outstanding,
              )
            }
          >
            <FaDownload /> CSV
          </button>
        }
      >
        <div className="table-wrap">
          <table className="bm-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Project</th>
                <th className="text-right">Total</th>
                <th className="text-right">Received</th>
                <th className="text-right">Outstanding</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {report.outstanding.slice(0, 15).map((row) => (
                <tr key={row.project.id}>
                  <td className="cell-strong">{clientLabel(data.clients.find((c) => c.id === row.project.clientId))}</td>
                  <td>{row.project.name}</td>
                  <td className="text-right cell-num">{formatCurrency(row.state.total)}</td>
                  <td className="text-right cell-num">{formatCurrency(row.state.received)}</td>
                  <td className="text-right cell-num" style={{ color: 'var(--danger)', fontWeight: 600 }}>
                    {formatCurrency(row.state.pending)}
                  </td>
                  <td>{row.state.overdue ? <span className="bm-badge bm-badge-danger">Overdue</span> : <span className="bm-badge bm-badge-warning">Pending</span>}</td>
                </tr>
              ))}
              {report.outstanding.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: 20 }}>
                    Nothing outstanding. All invoices are settled.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Project profitability report"
        subtitle="Revenue minus direct project expenses"
        icon={<FaChartLine />}
        className="mb-3"
        actions={
          <button
            type="button"
            className="btn btn-sm btn-outline-soft"
            onClick={() =>
              exportRows(
                `profitability-${new Date().toISOString().slice(0, 10)}.csv`,
                [
                  { label: 'Project', value: (r) => r.project.name },
                  { label: 'Client', value: (r) => clientLabel(data.clients.find((c) => c.id === r.project.clientId)) },
                  { label: 'Service', value: (r) => r.project.serviceCategory },
                  { label: 'Revenue', value: (r) => r.revenue },
                  { label: 'Direct Expenses', value: (r) => r.expenses },
                  { label: 'Profit', value: (r) => r.profit },
                ],
                report.profitability,
              )
            }
          >
            <FaDownload /> CSV
          </button>
        }
      >
        <div className="table-wrap">
          <table className="bm-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Service</th>
                <th className="text-right">Revenue</th>
                <th className="text-right">Expenses</th>
                <th className="text-right">Profit</th>
              </tr>
            </thead>
            <tbody>
              {report.profitability.slice(0, 15).map((row) => (
                <tr key={row.project.id}>
                  <td className="cell-strong">{row.project.name}</td>
                  <td>{row.project.serviceCategory}</td>
                  <td className="text-right cell-num">{formatCurrency(row.revenue)}</td>
                    <td className="text-right cell-num">{formatCurrency(row.expenses)}</td>
                  <td className="text-right cell-num" style={{ color: row.profit >= 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                    {formatCurrency(row.profit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid-cards g-3">
        <Panel
          title="Domain expiry report"
          subtitle="Expiring in the selected period"
          icon={<FaGlobe />}
          actions={
            <button
              type="button"
              className="btn btn-sm btn-icon btn-quiet"
              onClick={() =>
                exportRows(
                  `domain-expiry-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    { label: 'Domain', value: (r) => r.domainName },
                    { label: 'Client', value: (r) => clientLabel(data.clients.find((c) => c.id === r.clientId)) },
                    { label: 'Expiry', value: (r) => r.expiryDate },
                    { label: 'Renewal Cost', value: (r) => r.renewalCost },
                  ],
                  report.domainExpiry,
                )
              }
            >
              <FaDownload />
            </button>
          }
        >
          <div className="mini-list">
            {report.domainExpiry.slice(0, 8).map((d) => (
              <div className="mini-row" key={d.id}>
                <div className="mr-main">
                  <div className="mr-title">{d.domainName}</div>
                  <div className="mr-sub">{clientLabel(data.clients.find((c) => c.id === d.clientId))}</div>
                </div>
                <div className="mr-right">
                  <div className="mr-amount" style={{ fontSize: 12 }}>{formatDate(d.expiryDate)}</div>
                </div>
              </div>
            ))}
            {report.domainExpiry.length === 0 ? <div style={{ color: 'var(--muted)', fontSize: 13 }}>No domain expiries in this period.</div> : null}
          </div>
        </Panel>

        <Panel
          title="Hosting expiry report"
          subtitle="Servers expiring in the selected period"
          icon={<FaServer />}
          actions={
            <button
              type="button"
              className="btn btn-sm btn-icon btn-quiet"
              onClick={() =>
                exportRows(
                  `hosting-expiry-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    { label: 'Provider', value: (r) => r.provider },
                    { label: 'Plan', value: (r) => r.plan },
                    { label: 'Client', value: (r) => clientLabel(data.clients.find((c) => c.id === r.clientId)) },
                    { label: 'Expiry', value: (r) => r.expiryDate },
                    { label: 'Renewal Cost', value: (r) => r.renewalCost },
                  ],
                  report.hostingExpiry,
                )
              }
            >
              <FaDownload />
            </button>
          }
        >
          <div className="mini-list">
            {report.hostingExpiry.slice(0, 8).map((h) => (
              <div className="mini-row" key={h.id}>
                <div className="mr-main">
                  <div className="mr-title">{h.provider}</div>
                  <div className="mr-sub">
                    {h.plan} · {clientLabel(data.clients.find((c) => c.id === h.clientId))}
                  </div>
                </div>
                <div className="mr-right">
                  <div className="mr-amount" style={{ fontSize: 12 }}>{formatDate(h.expiryDate)}</div>
                </div>
              </div>
            ))}
            {report.hostingExpiry.length === 0 ? <div style={{ color: 'var(--muted)', fontSize: 13 }}>No hosting expiries in this period.</div> : null}
          </div>
        </Panel>

        <Panel
          title="AMC renewal report"
          subtitle="Maintenance renewals in the selected period"
          icon={<FaTools />}
          actions={
            <button
              type="button"
              className="btn btn-sm btn-icon btn-quiet"
              onClick={() =>
                exportRows(
                  `amc-renewal-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    { label: 'AMC ID', value: (r) => r.id },
                    { label: 'Client', value: (r) => clientLabel(data.clients.find((c) => c.id === r.clientId)) },
                    { label: 'Service', value: (r) => r.serviceType },
                    { label: 'Next Renewal', value: (r) => r.nextRenewalDate },
                    { label: 'Amount', value: (r) => r.amount },
                  ],
                  report.amcRenewal,
                )
              }
            >
              <FaDownload />
            </button>
          }
        >
          <div className="mini-list">
            {report.amcRenewal.slice(0, 8).map((a) => (
              <div className="mini-row" key={a.id}>
                <div className="mr-main">
                  <div className="mr-title">{a.serviceType}</div>
                  <div className="mr-sub">{clientLabel(data.clients.find((c) => c.id === a.clientId))}</div>
                </div>
                <div className="mr-right">
                  <div className="mr-amount" style={{ fontSize: 12 }}>{formatDate(a.nextRenewalDate)}</div>
                </div>
              </div>
            ))}
            {report.amcRenewal.length === 0 ? <div style={{ color: 'var(--muted)', fontSize: 13 }}>No AMC renewals in this period.</div> : null}
          </div>
        </Panel>
      </div>
    </>
  );
}
