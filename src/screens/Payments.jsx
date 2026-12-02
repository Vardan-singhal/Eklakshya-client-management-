'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaPen, FaPlus, FaPrint, FaTrash, FaWallet } from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import DataTable from '../components/ui/DataTable';
import { PageHeader, Panel, StatCard } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { SelectInput, TextInput } from '../components/ui/Form';
import Badge from '../components/ui/Badge';
import PaymentForm from '../components/forms/PaymentForm';
import { buildReceiptHtml, printDocument } from '../lib/pdf';
import { clientLabel, computeProjectTotal, paymentNet, projectPaymentState } from '../services/selectors';
import { downloadCSV, formatCurrency, formatDate, monthKey } from '../lib/format';
import { PAYMENT_MODES, PAYMENT_STATUSES, PAYMENT_TYPES } from '../lib/constants';

export default function Payments() {
  const { data, settings, create, update, remove } = useStore();
  const { toast, confirm } = useUi();
  const [params, setParams] = useSearchParams();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [defaultClientId, setDefaultClientId] = useState('');
  const [defaultProjectId, setDefaultProjectId] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [modeFilter, setModeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  useEffect(() => {
    if (params.get('new')) {
      setEditing(null);
      setDefaultClientId(params.get('client') || '');
      setDefaultProjectId(params.get('project') || '');
      setFormOpen(true);
      params.delete('new');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const rows = useMemo(
    () =>
      data.payments.map((payment) => {
        const client = data.clients.find((c) => c.id === payment.clientId);
        const project = data.projects.find((p) => p.id === payment.projectId);
        const net = paymentNet(payment);
        return {
          ...payment,
          clientName: clientLabel(client),
          projectName: project?.name || '—',
          serviceCategory: project?.serviceCategory || '—',
          net,
        };
      }),
    [data.payments, data.clients, data.projects],
  );

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (typeFilter !== 'All' && row.type !== typeFilter) return false;
        if (modeFilter !== 'All' && row.mode !== modeFilter) return false;
        if (statusFilter !== 'All' && row.status !== statusFilter) return false;
        if (fromDate && row.date < fromDate) return false;
        if (toDate && row.date > toDate) return false;
        return true;
      }),
    [rows, typeFilter, modeFilter, statusFilter, fromDate, toDate],
  );

  const totals = useMemo(() => {
    const revenue = data.projects
      .filter((p) => p.status !== 'Cancelled')
      .reduce((acc, p) => acc + computeProjectTotal(p).total, 0);
    const received = rows.filter((r) => r.status === 'Success').reduce((acc, r) => acc + r.net, 0);
    const outstanding = revenue - received;
    const overdue = data.projects.filter((p) => {
      const state = projectPaymentState(p, data.payments);
      return state.overdue;
    });
    const thisMonth = rows
      .filter((r) => r.status === 'Success' && monthKey(r.date) === monthKey(new Date()))
      .reduce((acc, r) => acc + r.net, 0);
    return { revenue, received, outstanding, overdue, overdueAmount: overdue.reduce((acc, p) => acc + projectPaymentState(p, data.payments).pending, 0), thisMonth };
  }, [data.projects, data.payments, rows]);

  const handleSubmit = (values) => {
    if (editing) {
      update('payments', editing.id, values);
      toast('success', 'Payment updated', `${values.id}`);
    } else {
      const created = create('payments', values, {
        activityTitle: 'Payment received',
        activityDescription: `${formatCurrency(values.amount)} received for ${values.projectId}.`,
      });
      toast('success', 'Payment recorded', `${created.id} — ${formatCurrency(values.amount)}.`);
    }
    setFormOpen(false);
    setEditing(null);
  };

  const handleDelete = async (payment) => {
    const ok = await confirm({
      title: 'Delete payment?',
      message: `${payment.id} of ${formatCurrency(payment.amount)} will be removed and project balances recalculated.`,
      confirmText: 'Delete payment',
    });
    if (!ok) return;
    remove('payments', payment.id);
    toast('info', 'Payment deleted', payment.id);
  };

  const downloadReceipt = (payment) => {
    const client = data.clients.find((c) => c.id === payment.clientId);
    const project = data.projects.find((p) => p.id === payment.projectId);
    const ok = printDocument({
      title: `Receipt ${payment.id}`,
      body: buildReceiptHtml({ payment, client, project, settings }),
    });
    if (!ok) toast('error', 'Unable to open receipt', 'Allow pop-ups for this site to print receipts.');
  };

  const exportCSV = () => {
    downloadCSV(
      `payments-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Payment ID', value: (r) => r.id },
        { label: 'Date', value: (r) => r.date },
        { label: 'Client', value: (r) => r.clientName },
        { label: 'Project', value: (r) => r.projectName },
        { label: 'Type', value: (r) => r.type },
        { label: 'Amount', value: (r) => r.amount },
        { label: 'Net Contribution', value: (r) => r.net },
        { label: 'Mode', value: (r) => r.mode },
        { label: 'Transaction ID', value: (r) => r.transactionId },
        { label: 'Reference', value: (r) => r.referenceNumber },
        { label: 'Status', value: (r) => r.status },
        { label: 'Notes', value: (r) => r.notes },
      ],
      filtered,
    );
    toast('success', 'Export ready', 'Payment history exported to CSV.');
  };

  const columns = [
    { key: 'id', header: 'Payment ID', className: 'id-cell', width: 120 },
    { key: 'date', header: 'Date', nowrap: true, render: (row) => formatDate(row.date) },
    { key: 'clientName', header: 'Client' },
    { key: 'projectName', header: 'Project' },
    { key: 'type', header: 'Type', render: (row) => <Badge status={row.type} tone={row.type === 'Refund' ? 'danger' : 'muted'} /> },
    { key: 'mode', header: 'Mode' },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      className: 'cell-num',
      render: (row) => (
        <span style={{ color: row.net < 0 ? 'var(--danger)' : undefined, fontWeight: 600 }}>{formatCurrency(row.amount)}</span>
      ),
    },
    { key: 'transactionId', header: 'Transaction / UTR', className: 'id-cell', render: (row) => row.transactionId || row.referenceNumber || '—' },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge status={row.status} tone={row.status === 'Success' ? 'success' : row.status === 'Failed' ? 'danger' : 'warning'} />,
    },
  ];

  return (
    <>
      <PageHeader
        title="Payments"
        subtitle="Every transaction is tracked individually — advances, instalments, refunds and adjustments"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Payments</span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-outline-soft" onClick={exportCSV}>
              Export CSV
            </button>
            <button
              type="button"
              className="btn btn-gold"
              onClick={() => {
                setEditing(null);
                setDefaultClientId('');
                setDefaultProjectId('');
                setFormOpen(true);
              }}
            >
              <FaPlus /> Record Payment
            </button>
          </>
        }
      />

      <div className="grid-cards g-4 mb-3">
        <StatCard label="Total Revenue" value={formatCurrency(totals.revenue)} foot="Contracted across live projects" icon={<FaWallet />} />
        <StatCard label="Amount Received" value={formatCurrency(totals.received)} foot="Successful transactions only" icon={<FaWallet />} tone="success" />
        <StatCard label="Outstanding" value={formatCurrency(totals.outstanding)} foot="Revenue minus received" icon={<FaWallet />} tone="warning" />
        <StatCard label="Overdue Payments" value={formatCurrency(totals.overdueAmount)} foot={`${totals.overdue.length} project(s) past due`} icon={<FaWallet />} tone="danger" />
      </div>

      <div className="grid-cards g-2 mb-3">
        <StatCard label="Payments This Month" value={formatCurrency(totals.thisMonth)} icon={<FaWallet />} tone="info" />
        <StatCard label="Transactions Recorded" value={data.payments.length} foot={`${filtered.length} in current view`} icon={<FaWallet />} tone="muted" />
      </div>

      <div className="filter-bar">
        <FaWallet style={{ color: 'var(--gold-hover)' }} />
        <div style={{ minWidth: 150 }}>
          <SelectInput
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={[{ value: 'All', label: 'All types' }, ...PAYMENT_TYPES.map((t) => ({ value: t, label: t }))]}
          />
        </div>
        <div style={{ minWidth: 150 }}>
          <SelectInput
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            options={[{ value: 'All', label: 'All modes' }, ...PAYMENT_MODES.map((t) => ({ value: t, label: t }))]}
          />
        </div>
        <div style={{ minWidth: 150 }}>
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[{ value: 'All', label: 'All statuses' }, ...PAYMENT_STATUSES.map((t) => ({ value: t, label: t }))]}
          />
        </div>
        <div>
          <TextInput type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} aria-label="From date" />
        </div>
        <div>
          <TextInput type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} aria-label="To date" />
        </div>
        {(fromDate || toDate) ? (
          <button
            type="button"
            className="btn btn-sm btn-quiet"
            onClick={() => {
              setFromDate('');
              setToDate('');
            }}
          >
            Clear dates
          </button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        searchText={(row) => `${row.id} ${row.clientName} ${row.projectName} ${row.transactionId} ${row.referenceNumber} ${row.notes}`}
        searchPlaceholder="Search payments, clients, UTR…"
        pageSize={12}
        initialSort={{ key: 'date', dir: 'desc' }}
        onExport={exportCSV}
        actions={(row) => (
          <>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Download receipt" onClick={() => downloadReceipt(row)}>
              <FaPrint />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-icon btn-quiet"
              title="Edit payment"
              onClick={() => {
                setEditing(row);
                setFormOpen(true);
              }}
            >
              <FaPen />
            </button>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete payment" onClick={() => handleDelete(row)}>
              <FaTrash style={{ color: 'var(--danger)' }} />
            </button>
          </>
        )}
        renderCard={(row) => (
          <div className="record-card">
            <div className="d-flex justify-content-between align-items-start gap-2">
              <div>
                <div className="rc-title">{formatCurrency(row.amount)}</div>
                <div className="rc-sub">
                  {row.id} · {formatDate(row.date)}
                </div>
              </div>
              <Badge status={row.status} tone={row.status === 'Success' ? 'success' : 'warning'} />
            </div>
            <div className="rc-meta">
              <span>Client <b>{row.clientName}</b></span>
              <span>Type <b>{row.type}</b></span>
              <span>Mode <b>{row.mode}</b></span>
            </div>
            <div className="rc-sub">{row.projectName}</div>
            <div className="rc-actions">
              <button type="button" className="btn btn-sm btn-outline-soft" onClick={() => downloadReceipt(row)}>
                <FaPrint /> Receipt
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-soft"
                onClick={() => {
                  setEditing(row);
                  setFormOpen(true);
                }}
              >
                Edit
              </button>
            </div>
          </div>
        )}
        emptyState={{
          icon: <FaWallet />,
          title: 'No payments recorded',
          message: 'Record the first advance or milestone payment for this project.',
          action: (
            <button type="button" className="btn btn-gold" onClick={() => setFormOpen(true)}>
              <FaPlus /> Record Payment
            </button>
          ),
        }}
      />

      <Panel title="Recent transactions" subtitle="Latest activity across all projects" className="mt-3">
        <div className="mini-list">
          {data.payments.slice(0, 6).map((payment) => {
            const client = data.clients.find((c) => c.id === payment.clientId);
            return (
              <div className="mini-row" key={payment.id}>
                <div className="mr-icon success">
                  <FaWallet />
                </div>
                <div className="mr-main">
                  <div className="mr-title">
                    {clientLabel(client)} · {payment.type}
                  </div>
                  <div className="mr-sub">
                    {payment.id} · {formatDate(payment.date)} · {payment.mode}
                  </div>
                </div>
                <div className="mr-right">
                  <div className="mr-amount">{formatCurrency(payment.amount)}</div>
                </div>
              </div>
            );
          })}
          {data.payments.length === 0 ? <div style={{ color: 'var(--muted)', fontSize: 13 }}>No transactions yet.</div> : null}
        </div>
      </Panel>

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.id}` : 'Record Payment'}
        subtitle="Each transaction is stored separately so balances stay accurate"
        size="wide"
        footer={null}
      >
        <PaymentForm
          payment={editing}
          defaultClientId={defaultClientId}
          defaultProjectId={defaultProjectId}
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
