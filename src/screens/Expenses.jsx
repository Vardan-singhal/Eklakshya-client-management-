'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaChartPie, FaPen, FaPlus, FaRupeeSign, FaTrash } from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import DataTable from '../components/ui/DataTable';
import { PageHeader, Panel, StatCard } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { FormGrid, SelectInput, TextArea, TextInput, FileField } from '../components/ui/Form';
import { BarChart, ChartLegend, DoughnutChart, PALETTE } from '../components/ui/Charts';
import { clientLabel, expenseBreakdown, monthlyRevenueSeries, projectProfitability } from '../services/selectors';
import { downloadCSV, formatCurrency, formatDate, lastNMonths, monthLabel, monthKey, todayISO } from '../lib/format';
import { EXPENSE_CATEGORIES, EXPENSE_PAYMENT_MODES } from '../lib/constants';

const emptyExpense = {
  title: '',
  category: 'Other',
  clientId: '',
  projectId: '',
  amount: '',
  date: todayISO(),
  paymentMode: 'UPI',
  vendor: '',
  receiptName: '',
  notes: '',
};

export default function Expenses() {
  const { data, create, update, remove } = useStore();
  const { toast, confirm } = useUi();
  const [params, setParams] = useSearchParams();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');

  useEffect(() => {
    if (params.get('new')) {
      setEditing(null);
      setFormOpen(true);
      params.delete('new');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const rows = useMemo(
    () =>
      data.expenses.map((e) => ({
        ...e,
        clientName: e.clientId ? clientLabel(data.clients.find((c) => c.id === e.clientId)) : '—',
        projectName: e.projectId ? data.projects.find((p) => p.id === e.projectId)?.name || '—' : '—',
      })),
    [data.expenses, data.clients, data.projects],
  );

  const filtered = rows.filter(
    (e) => (categoryFilter === 'All' || e.category === categoryFilter) && (projectFilter === 'All' || e.projectId === projectFilter),
  );

  const stats = useMemo(() => {
    const total = rows.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    const thisMonth = rows.filter((e) => monthKey(e.date) === monthKey(new Date())).reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    const projectExpenses = rows.filter((e) => e.projectId).reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    const businessExpenses = total - projectExpenses;
    return { total, thisMonth, projectExpenses, businessExpenses };
  }, [rows]);

  const breakdown = useMemo(() => expenseBreakdown(data), [data]);
  const monthly = useMemo(() => monthlyRevenueSeries(data, 6), [data]);
  const profitability = useMemo(() => projectProfitability(data).slice(0, 6), [data]);

  const handleSubmit = (values) => {
    if (editing) {
      update('expenses', editing.id, values);
      toast('success', 'Expense updated', values.title);
    } else {
      create('expenses', values, {
        activityTitle: 'Expense recorded',
        activityDescription: `${values.title} — ${formatCurrency(values.amount)}`,
      });
      toast('success', 'Expense recorded', `${values.title} · ${formatCurrency(values.amount)}`);
    }
    setFormOpen(false);
    setEditing(null);
  };

  const handleDelete = async (expense) => {
    const ok = await confirm({
      title: 'Delete expense?',
      message: `${expense.title} (${formatCurrency(expense.amount)}) will be removed.`,
      confirmText: 'Delete',
    });
    if (!ok) return;
    remove('expenses', expense.id);
    toast('info', 'Expense deleted', expense.title);
  };

  const exportCSV = () => {
    downloadCSV(
      `expenses-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Expense ID', value: (r) => r.id },
        { label: 'Title', value: (r) => r.title },
        { label: 'Category', value: (r) => r.category },
        { label: 'Client', value: (r) => r.clientName },
        { label: 'Project', value: (r) => r.projectName },
        { label: 'Amount', value: (r) => r.amount },
        { label: 'Date', value: (r) => r.date },
        { label: 'Payment Mode', value: (r) => r.paymentMode },
        { label: 'Vendor', value: (r) => r.vendor },
        { label: 'Receipt', value: (r) => r.receiptName },
        { label: 'Notes', value: (r) => r.notes },
      ],
      filtered,
    );
    toast('success', 'Export ready', 'Expenses exported to CSV.');
  };

  const columns = [
    { key: 'id', header: 'ID', className: 'id-cell', width: 100 },
    { key: 'title', header: 'Expense', render: (row) => <span className="cell-strong">{row.title}</span> },
    { key: 'category', header: 'Category' },
    { key: 'clientName', header: 'Client' },
    { key: 'projectName', header: 'Project' },
    { key: 'vendor', header: 'Vendor' },
    { key: 'date', header: 'Date', nowrap: true, render: (row) => formatDate(row.date) },
    { key: 'amount', header: 'Amount', align: 'right', className: 'cell-num', render: (row) => formatCurrency(row.amount) },
  ];

  return (
    <>
      <PageHeader
        title="Expenses"
        subtitle="Business spend, direct project costs and profitability impact"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Expenses</span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-outline-soft" onClick={exportCSV}>
              Export CSV
            </button>
            <button type="button" className="btn btn-gold" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <FaPlus /> Add Expense
            </button>
          </>
        }
      />

      <div className="grid-cards g-4 mb-3">
        <StatCard label="Total Expenses" value={formatCurrency(stats.total)} icon={<FaRupeeSign />} tone="danger" />
        <StatCard label="This Month" value={formatCurrency(stats.thisMonth)} icon={<FaRupeeSign />} tone="warning" />
        <StatCard label="Direct Project Costs" value={formatCurrency(stats.projectExpenses)} foot="Attributed to a project" icon={<FaRupeeSign />} tone="info" />
        <StatCard label="General Business Costs" value={formatCurrency(stats.businessExpenses)} foot="Overheads & tools" icon={<FaRupeeSign />} tone="muted" />
      </div>

      <div className="grid-cards g-2 mb-3">
        <Panel title="Expense category breakdown" icon={<FaChartPie />} subtitle="Where the money goes">
          <div className="d-flex align-items-center gap-3 flex-wrap">
            <div style={{ flex: '1 1 220px', minWidth: 220 }}>
              <DoughnutChart labels={breakdown.map((b) => b.label)} values={breakdown.map((b) => b.value)} />
            </div>
            <div style={{ flex: '1 1 220px', minWidth: 200 }}>
              <div className="mini-list">
                {breakdown.map((item, index) => (
                  <div className="mini-row" key={item.label}>
                    <div className="mr-icon" style={{ background: PALETTE[index % PALETTE.length], color: '#fff' }}>
                      <FaRupeeSign />
                    </div>
                    <div className="mr-main">
                      <div className="mr-title">{item.label}</div>
                    </div>
                    <div className="mr-right">
                      <div className="mr-amount">{formatCurrency(item.value)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="Monthly expenses" subtitle="Last 6 months">
          <BarChart
            labels={monthly.map((m) => monthLabel(m.key))}
            datasets={[{ label: 'Expenses', data: monthly.map((m) => m.expenses) }]}
            formatValue={(v) => formatCurrency(v)}
            height={250}
          />
        </Panel>
      </div>

      <Panel title="Project profitability" subtitle="Project revenue minus direct expenses" className="mb-3">
        <div className="table-wrap">
          <table className="bm-table">
            <thead>
              <tr>
                <th>Project</th>
                <th className="text-right">Revenue</th>
                <th className="text-right">Direct expenses</th>
                <th className="text-right">Profit</th>
                <th className="text-right">Margin</th>
              </tr>
            </thead>
            <tbody>
              {profitability.map((row) => (
                <tr key={row.project.id}>
                  <td className="cell-strong">{row.project.name}</td>
                  <td className="text-right cell-num">{formatCurrency(row.revenue)}</td>
                  <td className="text-right cell-num">{formatCurrency(row.expenses)}</td>
                  <td className="text-right cell-num" style={{ color: row.profit >= 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                    {formatCurrency(row.profit)}
                  </td>
                  <td className="text-right cell-num">{row.margin}%</td>
                </tr>
              ))}
              {profitability.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--muted)', padding: 20 }}>
                    No project data available yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="filter-bar">
        <FaRupeeSign style={{ color: 'var(--gold-hover)' }} />
        <div style={{ minWidth: 200 }}>
          <SelectInput
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            options={[{ value: 'All', label: 'All categories' }, ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))]}
          />
        </div>
        <div style={{ minWidth: 220 }}>
          <SelectInput
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            options={[{ value: 'All', label: 'All projects' }, ...data.projects.map((p) => ({ value: p.id, label: p.name }))]}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        searchText={(row) => `${row.id} ${row.title} ${row.category} ${row.vendor} ${row.clientName} ${row.projectName} ${row.notes}`}
        searchPlaceholder="Search expenses…"
        pageSize={10}
        initialSort={{ key: 'date', dir: 'desc' }}
        onExport={exportCSV}
        actions={(row) => (
          <>
            <button
              type="button"
              className="btn btn-sm btn-icon btn-quiet"
              title="Edit expense"
              onClick={() => {
                setEditing(row);
                setFormOpen(true);
              }}
            >
              <FaPen />
            </button>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete expense" onClick={() => handleDelete(row)}>
              <FaTrash style={{ color: 'var(--danger)' }} />
            </button>
          </>
        )}
        emptyState={{
          icon: <FaRupeeSign />,
          title: 'No expenses recorded',
          message: 'Log hosting, software and project costs to see true profitability.',
          action: (
            <button type="button" className="btn btn-gold" onClick={() => setFormOpen(true)}>
              <FaPlus /> Add Expense
            </button>
          ),
        }}
      />

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.id}` : 'Add Expense'}
        size="wide"
        footer={null}
      >
        <ExpenseForm
          value={editing || emptyExpense}
          onSubmit={handleSubmit}
          onCancel={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      </Modal>
    </>
  );
}

function ExpenseForm({ value, onSubmit, onCancel }) {
  const { data } = useStore();
  const [form, setForm] = useState(value);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const clientProjects = data.projects.filter((p) => (form.clientId ? p.clientId === form.clientId : true));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.title.trim()) return;
        onSubmit({ ...form, amount: Number(form.amount) || 0 });
      }}
    >
      <FormGrid cols={2}>
        <TextInput wrapClass="span-2" label="Expense Title" required value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Domain renewal — example.com" />
        <SelectInput label="Category" options={EXPENSE_CATEGORIES} value={form.category} onChange={(e) => set({ category: e.target.value })} />
        <TextInput label="Expense Amount" type="number" min="0" required value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
        <SelectInput
          label="Related Client"
          options={data.clients.map((c) => ({ value: c.id, label: c.company || c.name }))}
          placeholder="Optional"
          value={form.clientId}
          onChange={(e) => set({ clientId: e.target.value, projectId: '' })}
        />
        <SelectInput
          label="Related Project"
          options={clientProjects.map((p) => ({ value: p.id, label: p.name }))}
          placeholder="Optional"
          value={form.projectId}
          onChange={(e) => set({ projectId: e.target.value })}
        />
        <TextInput label="Expense Date" type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
        <SelectInput label="Payment Mode" options={EXPENSE_PAYMENT_MODES} value={form.paymentMode} onChange={(e) => set({ paymentMode: e.target.value })} />
        <TextInput label="Vendor" value={form.vendor} onChange={(e) => set({ vendor: e.target.value })} />
        <FileField
          label="Receipt / Document"
          fileName={form.receiptName}
          onSelect={(file) => set({ receiptName: file.name })}
        />
        <TextArea wrapClass="span-2" label="Notes" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
      </FormGrid>
      <div className="d-flex justify-content-end gap-2 pt-3">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          Save expense
        </button>
      </div>
    </form>
  );
}
