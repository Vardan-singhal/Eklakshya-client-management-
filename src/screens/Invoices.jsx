'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaPen, FaPlus, FaPrint, FaReceipt, FaTrash } from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import DataTable from '../components/ui/DataTable';
import { PageHeader, StatCard } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { SelectInput } from '../components/ui/Form';
import Badge from '../components/ui/Badge';
import InvoiceForm from '../components/forms/InvoiceForm';
import { buildInvoiceHtml, printDocument } from '../lib/pdf';
import { clientLabel, documentTotals, invoiceState } from '../services/selectors';
import { downloadCSV, formatCurrency, formatDate } from '../lib/format';
import { INVOICE_STATUSES } from '../lib/constants';

export default function Invoices() {
  const { data, settings, create, update, remove } = useStore();
  const { toast, confirm } = useUi();
  const [params, setParams] = useSearchParams();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [clientFilter, setClientFilter] = useState('All');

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
      data.invoices.map((inv) => {
        const totals = documentTotals(inv.items || []);
        const state = invoiceState(inv, data.payments);
        const client = data.clients.find((c) => c.id === inv.clientId);
        const project = data.projects.find((p) => p.id === inv.projectId);
        return {
          ...inv,
          totals,
          clientName: clientLabel(client),
          projectName: project?.name || '—',
          paid: state.paid,
          outstanding: state.outstanding,
          computedStatus: state.status,
        };
      }),
    [data.invoices, data.payments, data.clients, data.projects],
  );

  const filtered = rows.filter(
    (row) => (statusFilter === 'All' || row.computedStatus === statusFilter) && (clientFilter === 'All' || row.clientId === clientFilter),
  );

  const stats = useMemo(() => {
    const billed = rows.reduce((acc, r) => acc + r.totals.grandTotal, 0);
    const paid = rows.reduce((acc, r) => acc + r.paid, 0);
    const outstanding = rows.reduce((acc, r) => acc + r.outstanding, 0);
    const overdue = rows.filter((r) => r.computedStatus === 'Overdue');
    return {
      count: rows.length,
      billed,
      paid,
      outstanding,
      overdue: overdue.length,
      overdueAmount: overdue.reduce((acc, r) => acc + r.outstanding, 0),
    };
  }, [rows]);

  const handleSubmit = (values) => {
    if (editing) {
      update('invoices', editing.id, values);
      toast('success', 'Invoice updated', editing.invoiceId);
    } else {
      const created = create('invoices', values, {
        activityTitle: 'Invoice generated',
        activityDescription: `${values.issueDate ? 'Invoice' : 'Invoice'} for ${values.clientId}.`,
      });
      toast('success', 'Invoice created', created.id);
    }
    setFormOpen(false);
    setEditing(null);
  };

  const handleDelete = async (inv) => {
    const ok = await confirm({ title: 'Delete invoice?', message: `${inv.invoiceId} will be permanently removed.`, confirmText: 'Delete' });
    if (!ok) return;
    remove('invoices', inv.id);
    toast('info', 'Invoice deleted', inv.invoiceId);
  };

  const downloadPDF = (inv) => {
    const client = data.clients.find((c) => c.id === inv.clientId);
    const project = data.projects.find((p) => p.id === inv.projectId);
    const ok = printDocument({
      title: `Invoice ${inv.invoiceId}`,
      body: buildInvoiceHtml({ invoice: inv, client, project, totals: inv.totals, amountPaid: inv.paid, settings }),
    });
    if (!ok) toast('error', 'Unable to open document', 'Allow pop-ups to download the invoice PDF.');
  };

  const exportCSV = () => {
    downloadCSV(
      `invoices-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Invoice ID', value: (r) => r.invoiceId || r.id },
        { label: 'Client', value: (r) => r.clientName },
        { label: 'Project', value: (r) => r.projectName },
        { label: 'Invoice Date', value: (r) => r.issueDate },
        { label: 'Due Date', value: (r) => r.dueDate },
        { label: 'Subtotal', value: (r) => r.totals.subtotal },
        { label: 'Tax', value: (r) => r.totals.taxTotal },
        { label: 'Grand Total', value: (r) => r.totals.grandTotal },
        { label: 'Amount Paid', value: (r) => r.paid },
        { label: 'Outstanding', value: (r) => r.outstanding },
        { label: 'Status', value: (r) => r.computedStatus },
      ],
      filtered,
    );
    toast('success', 'Export ready', 'Invoices exported to CSV.');
  };

  const columns = [
    { key: 'invoiceId', header: 'Invoice #', className: 'id-cell', width: 130 },
    { key: 'clientName', header: 'Client' },
    { key: 'projectName', header: 'Project' },
    { key: 'issueDate', header: 'Issued', nowrap: true, render: (row) => formatDate(row.issueDate) },
    { key: 'dueDate', header: 'Due', nowrap: true, render: (row) => formatDate(row.dueDate) },
    { key: 'totals.grandTotal', header: 'Total', align: 'right', className: 'cell-num', render: (row) => formatCurrency(row.totals.grandTotal) },
    { key: 'paid', header: 'Paid', align: 'right', className: 'cell-num', render: (row) => formatCurrency(row.paid) },
    {
      key: 'outstanding',
      header: 'Outstanding',
      align: 'right',
      className: 'cell-num',
      render: (row) => (
        <span style={{ color: row.outstanding > 0 ? 'var(--danger)' : 'var(--muted-2)', fontWeight: row.outstanding > 0 ? 600 : 400 }}>
          {formatCurrency(row.outstanding)}
        </span>
      ),
    },
    { key: 'computedStatus', header: 'Status', render: (row) => <Badge status={row.computedStatus} /> },
  ];

  return (
    <>
      <PageHeader
        title="Invoices"
        subtitle="Billing documents linked to clients, projects and payments"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Invoices</span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-outline-soft" onClick={exportCSV}>
              Export CSV
            </button>
            <button type="button" className="btn btn-gold" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <FaPlus /> New Invoice
            </button>
          </>
        }
      />

      <div className="grid-cards g-4 mb-3">
        <StatCard label="Invoices" value={stats.count} icon={<FaReceipt />} />
        <StatCard label="Total Billed" value={formatCurrency(stats.billed)} icon={<FaReceipt />} tone="info" />
        <StatCard label="Collected" value={formatCurrency(stats.paid)} icon={<FaReceipt />} tone="success" />
        <StatCard label="Outstanding" value={formatCurrency(stats.outstanding)} foot={`${stats.overdue} overdue · ${formatCurrency(stats.overdueAmount)}`} icon={<FaReceipt />} tone="danger" />
      </div>

      <div className="filter-bar">
        <FaReceipt style={{ color: 'var(--gold-hover)' }} />
        <div style={{ minWidth: 170 }}>
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[{ value: 'All', label: 'All statuses' }, ...INVOICE_STATUSES.map((s) => ({ value: s, label: s }))]}
          />
        </div>
        <div style={{ minWidth: 200 }}>
          <SelectInput
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            options={[{ value: 'All', label: 'All clients' }, ...data.clients.map((c) => ({ value: c.id, label: c.company || c.name }))]}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        searchText={(row) => `${row.invoiceId} ${row.clientName} ${row.projectName} ${row.notes}`}
        searchPlaceholder="Search invoices…"
        pageSize={10}
        initialSort={{ key: 'issueDate', dir: 'desc' }}
        onExport={exportCSV}
        actions={(row) => (
          <>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Download PDF" onClick={() => downloadPDF(row)}>
              <FaPrint />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-icon btn-quiet"
              title="Edit invoice"
              onClick={() => {
                setEditing(row);
                setFormOpen(true);
              }}
            >
              <FaPen />
            </button>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete invoice" onClick={() => handleDelete(row)}>
              <FaTrash style={{ color: 'var(--danger)' }} />
            </button>
          </>
        )}
        emptyState={{
          icon: <FaReceipt />,
          title: 'No invoices yet',
          message: 'Generate an invoice to bill a client for project work.',
          action: (
            <button type="button" className="btn btn-gold" onClick={() => setFormOpen(true)}>
              <FaPlus /> New Invoice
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
        title={editing ? `Edit ${editing.invoiceId}` : 'New Invoice'}
        size="xwide"
        footer={null}
      >
        <InvoiceForm
          invoice={editing}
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
