'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaFileInvoiceDollar, FaPen, FaPlus, FaPrint, FaTrash } from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import DataTable from '../components/ui/DataTable';
import { PageHeader, StatCard } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { SelectInput } from '../components/ui/Form';
import Badge from '../components/ui/Badge';
import QuotationForm from '../components/forms/QuotationForm';
import { buildQuotationHtml, printDocument } from '../lib/pdf';
import { clientLabel, documentTotals } from '../services/selectors';
import { downloadCSV, formatCurrency, formatDate } from '../lib/format';
import { QUOTATION_STATUSES } from '../lib/constants';

export default function Quotations() {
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
      data.quotations.map((q) => {
        const totals = documentTotals(q.items || []);
        const client = data.clients.find((c) => c.id === q.clientId);
        const project = data.projects.find((p) => p.id === q.projectId);
        return { ...q, totals, clientName: clientLabel(client), projectName: project?.name || '—' };
      }),
    [data.quotations, data.clients, data.projects],
  );

  const filtered = rows.filter(
    (q) => (statusFilter === 'All' || q.status === statusFilter) && (clientFilter === 'All' || q.clientId === clientFilter),
  );

  const stats = useMemo(() => {
    const value = rows.reduce((acc, q) => acc + q.totals.grandTotal, 0);
    const accepted = rows.filter((q) => q.status === 'Accepted').reduce((acc, q) => acc + q.totals.grandTotal, 0);
    const pending = rows.filter((q) => q.status === 'Sent').reduce((acc, q) => acc + q.totals.grandTotal, 0);
    const winRate = value ? Math.round((accepted / value) * 100) : 0;
    return { count: rows.length, value, accepted, pending, winRate };
  }, [rows]);

  const handleSubmit = (values) => {
    if (editing) {
      const totals = documentTotals(values.items);
      const revisionEntry = {
        revision: (editing.revision || 1) + 1,
        date: values.issueDate,
        total: totals.grandTotal,
        status: values.status,
        note: values.notes || 'Updated quotation',
      };
      update('quotations', editing.id, {
        ...values,
        revision: (editing.revision || 1) + 1,
        revisions: [...(editing.revisions || []), revisionEntry],
      });
      toast('success', 'Quotation updated', `${editing.quotationId} saved as revision ${editing.revision + 1}.`);
    } else {
      const created = create('quotations', values, {
        activityTitle: 'Quotation created',
        activityDescription: `${values.quotationId || 'Quotation'} prepared for ${values.clientId}.`,
      });
      toast('success', 'Quotation created', created.id);
    }
    setFormOpen(false);
    setEditing(null);
  };

  const handleDelete = async (q) => {
    const ok = await confirm({ title: 'Delete quotation?', message: `${q.quotationId} will be permanently removed.`, confirmText: 'Delete' });
    if (!ok) return;
    remove('quotations', q.id);
    toast('info', 'Quotation deleted', q.quotationId);
  };

  const downloadPDF = (q) => {
    const client = data.clients.find((c) => c.id === q.clientId);
    const project = data.projects.find((p) => p.id === q.projectId);
    const ok = printDocument({
      title: `Quotation ${q.quotationId}`,
      body: buildQuotationHtml({ quotation: q, client, project, totals: q.totals, settings }),
    });
    if (!ok) toast('error', 'Unable to open document', 'Allow pop-ups to download the quotation PDF.');
  };

  const exportCSV = () => {
    downloadCSV(
      `quotations-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Quotation ID', value: (r) => r.quotationId || r.id },
        { label: 'Client', value: (r) => r.clientName },
        { label: 'Project', value: (r) => r.projectName },
        { label: 'Issue Date', value: (r) => r.issueDate },
        { label: 'Validity Date', value: (r) => r.validityDate },
        { label: 'Subtotal', value: (r) => r.totals.subtotal },
        { label: 'Tax', value: (r) => r.totals.taxTotal },
        { label: 'Grand Total', value: (r) => r.totals.grandTotal },
        { label: 'Status', value: (r) => r.status },
        { label: 'Revision', value: (r) => r.revision },
        { label: 'Payment Terms', value: (r) => r.paymentTerms },
      ],
      filtered,
    );
    toast('success', 'Export ready', 'Quotations exported to CSV.');
  };

  const columns = [
    { key: 'quotationId', header: 'Quotation #', className: 'id-cell', width: 130 },
    { key: 'clientName', header: 'Client' },
    { key: 'projectName', header: 'Project' },
    { key: 'issueDate', header: 'Issued', nowrap: true, render: (row) => formatDate(row.issueDate) },
    { key: 'validityDate', header: 'Valid till', nowrap: true, render: (row) => formatDate(row.validityDate) },
    { key: 'totals.grandTotal', header: 'Total', align: 'right', className: 'cell-num', render: (row) => formatCurrency(row.totals.grandTotal) },
    { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
    { key: 'revision', header: 'Rev', align: 'right', className: 'cell-num' },
  ];

  return (
    <>
      <PageHeader
        title="Quotations"
        subtitle="Pricing proposals with revisions, validity and branded PDF output"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Quotations</span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-outline-soft" onClick={exportCSV}>
              Export CSV
            </button>
            <button type="button" className="btn btn-gold" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <FaPlus /> New Quotation
            </button>
          </>
        }
      />

      <div className="grid-cards g-4 mb-3">
        <StatCard label="Quotations" value={stats.count} icon={<FaFileInvoiceDollar />} />
        <StatCard label="Quoted Value" value={formatCurrency(stats.value)} icon={<FaFileInvoiceDollar />} tone="info" />
        <StatCard label="Accepted Value" value={formatCurrency(stats.accepted)} foot={`${stats.winRate}% of quoted value`} icon={<FaFileInvoiceDollar />} tone="success" />
        <StatCard label="Awaiting Response" value={formatCurrency(stats.pending)} icon={<FaFileInvoiceDollar />} tone="warning" />
      </div>

      <div className="filter-bar">
        <FaFileInvoiceDollar style={{ color: 'var(--gold-hover)' }} />
        <div style={{ minWidth: 170 }}>
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[{ value: 'All', label: 'All statuses' }, ...QUOTATION_STATUSES.map((s) => ({ value: s, label: s }))]}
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
        searchText={(row) => `${row.quotationId} ${row.clientName} ${row.projectName} ${row.status}`}
        searchPlaceholder="Search quotations…"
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
              title="Edit quotation"
              onClick={() => {
                setEditing(row);
                setFormOpen(true);
              }}
            >
              <FaPen />
            </button>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete quotation" onClick={() => handleDelete(row)}>
              <FaTrash style={{ color: 'var(--danger)' }} />
            </button>
          </>
        )}
        emptyState={{
          icon: <FaFileInvoiceDollar />,
          title: 'No quotations yet',
          message: 'Create a quotation with itemised pricing to send to a client.',
          action: (
            <button type="button" className="btn btn-gold" onClick={() => setFormOpen(true)}>
              <FaPlus /> New Quotation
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
        title={editing ? `Edit ${editing.quotationId}` : 'New Quotation'}
        subtitle={editing ? 'Saving creates a new revision and keeps the previous history' : 'Build a professional proposal'}
        size="xwide"
        footer={null}
      >
        <QuotationForm
          quotation={editing}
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
