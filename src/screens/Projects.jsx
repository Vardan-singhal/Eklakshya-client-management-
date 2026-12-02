'use client';

import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FaEye, FaPen, FaPlus, FaProjectDiagram, FaTrash } from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import DataTable from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { SelectInput } from '../components/ui/Form';
import Badge from '../components/ui/Badge';
import ProjectForm from '../components/forms/ProjectForm';
import { clientLabel, computeProjectTotal, projectPaymentState } from '../services/selectors';
import { downloadCSV, formatCurrency, formatDate } from '../lib/format';
import { PROJECT_STATUSES } from '../lib/constants';

export default function Projects() {
  const { data, settings, create, update, remove } = useStore();
  const { toast, confirm } = useUi();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [defaultClientId, setDefaultClientId] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [serviceFilter, setServiceFilter] = useState('All');
  const [clientFilter, setClientFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');

  useEffect(() => {
    if (params.get('new')) {
      setEditing(null);
      setDefaultClientId(params.get('client') || '');
      setFormOpen(true);
      params.delete('new');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const rows = useMemo(() => {
    return data.projects.map((project) => {
      const state = projectPaymentState(project, data.payments);
      const client = data.clients.find((c) => c.id === project.clientId);
      return {
        ...project,
        clientName: clientLabel(client),
        total: state.total,
        received: state.received,
        pending: state.pending,
        paymentStatus: state.status,
      };
    });
  }, [data.projects, data.payments, data.clients]);

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (statusFilter !== 'All' && row.status !== statusFilter) return false;
        if (serviceFilter !== 'All' && row.serviceCategory !== serviceFilter) return false;
        if (clientFilter !== 'All' && row.clientId !== clientFilter) return false;
        if (paymentFilter !== 'All' && row.paymentStatus !== paymentFilter) return false;
        return true;
      }),
    [rows, statusFilter, serviceFilter, clientFilter, paymentFilter],
  );

  const handleSubmit = (values) => {
    if (editing) {
      update('projects', editing.id, values);
      toast('success', 'Project updated', values.name);
    } else {
      const created = create('projects', values, {
        activityTitle: 'New project created',
        activityDescription: `${values.name} was created.`,
      });
      toast('success', 'Project created', `${values.name} added as ${created.id}.`);
    }
    setFormOpen(false);
    setEditing(null);
  };

  const handleDelete = async (project) => {
    const ok = await confirm({
      title: 'Delete project?',
      message: `${project.name} will be removed. Linked payments, tasks and expenses stay in the system.`,
      confirmText: 'Delete project',
    });
    if (!ok) return;
    remove('projects', project.id);
    toast('info', 'Project deleted', `${project.name} removed.`);
  };

  const exportCSV = () => {
    downloadCSV(
      `projects-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Project ID', value: (r) => r.id },
        { label: 'Project Name', value: (r) => r.name },
        { label: 'Client', value: (r) => r.clientName },
        { label: 'Service Category', value: (r) => r.serviceCategory },
        { label: 'Quoted Amount', value: (r) => r.quotedAmount },
        { label: 'Agreed Amount', value: (r) => r.agreedAmount },
        { label: 'Total Amount', value: (r) => r.total },
        { label: 'Received', value: (r) => r.received },
        { label: 'Pending', value: (r) => r.pending },
        { label: 'Start Date', value: (r) => r.startDate },
        { label: 'Expected Delivery', value: (r) => r.expectedDeliveryDate },
        { label: 'Actual Delivery', value: (r) => r.actualDeliveryDate },
        { label: 'Status', value: (r) => r.status },
        { label: 'Payment Status', value: (r) => r.paymentStatus },
        { label: 'Priority', value: (r) => r.priority },
        { label: 'Progress %', value: (r) => r.progress },
      ],
      filtered,
    );
    toast('success', 'Export ready', 'Project data exported to CSV.');
  };

  const columns = [
    { key: 'id', header: 'Project ID', className: 'id-cell', width: 110 },
    {
      key: 'name',
      header: 'Project',
      render: (row) => (
        <div>
          <div className="cell-strong">{row.name}</div>
          <div style={{ fontSize: 11.5, color: 'var(--muted-2)' }}>{row.description || row.scope || ''}</div>
        </div>
      ),
    },
    { key: 'clientName', header: 'Client' },
    { key: 'serviceCategory', header: 'Service' },
    { key: 'total', header: 'Value', align: 'right', className: 'cell-num', render: (row) => formatCurrency(row.total) },
    { key: 'startDate', header: 'Start', nowrap: true, render: (row) => formatDate(row.startDate) },
    {
      key: 'expectedDeliveryDate',
      header: 'Delivery',
      nowrap: true,
      render: (row) => {
        const overdue = row.status !== 'Completed' && row.status !== 'Cancelled' && row.expectedDeliveryDate && new Date(row.expectedDeliveryDate) < new Date();
        return <span style={overdue ? { color: 'var(--danger)', fontWeight: 600 } : undefined}>{formatDate(row.expectedDeliveryDate)}</span>;
      },
    },
    { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
    { key: 'paymentStatus', header: 'Payment', render: (row) => <Badge status={row.paymentStatus} /> },
  ];

  return (
    <>
      <PageHeader
        title="Projects & Services"
        subtitle={`${data.projects.length} projects · ${filtered.length} matching filters`}
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Projects</span>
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
                setFormOpen(true);
              }}
            >
              <FaPlus /> New Project
            </button>
          </>
        }
      />

      <div className="filter-bar">
        <FaProjectDiagram style={{ color: 'var(--gold-hover)' }} />
        <div style={{ minWidth: 170 }}>
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[{ value: 'All', label: 'All statuses' }, ...PROJECT_STATUSES.map((s) => ({ value: s, label: s }))]}
          />
        </div>
        <div style={{ minWidth: 190 }}>
          <SelectInput
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            options={[{ value: 'All', label: 'All services' }, ...(settings.serviceCategories || []).map((s) => ({ value: s, label: s }))]}
          />
        </div>
        <div style={{ minWidth: 190 }}>
          <SelectInput
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            options={[{ value: 'All', label: 'All clients' }, ...data.clients.map((c) => ({ value: c.id, label: c.company || c.name }))]}
          />
        </div>
        <div style={{ minWidth: 160 }}>
          <SelectInput
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            options={['All', 'Unpaid', 'Partially Paid', 'Fully Paid', 'Overdue', 'Refunded'].map((s) => ({ value: s, label: s === 'All' ? 'All payment states' : s }))}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        searchText={(row) => `${row.id} ${row.name} ${row.clientName} ${row.serviceCategory} ${row.status}`}
        searchPlaceholder="Search projects, clients or IDs…"
        pageSize={10}
        initialSort={{ key: 'expectedDeliveryDate', dir: 'asc' }}
        onExport={exportCSV}
        actions={(row) => (
          <>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Open project" onClick={() => navigate(`/projects/${row.id}`)}>
              <FaEye />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-icon btn-quiet"
              title="Edit project"
              onClick={() => {
                setEditing(row);
                setFormOpen(true);
              }}
            >
              <FaPen />
            </button>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete project" onClick={() => handleDelete(row)}>
              <FaTrash style={{ color: 'var(--danger)' }} />
            </button>
          </>
        )}
        renderCard={(row) => (
          <div className="record-card">
            <div className="d-flex justify-content-between align-items-start gap-2">
              <div className="rc-title">{row.name}</div>
              <Badge status={row.status} />
            </div>
            <div className="rc-sub">
              {row.clientName} · {row.id}
            </div>
            <div className="rc-meta">
              <span>Service <b>{row.serviceCategory}</b></span>
              <span>Delivery <b>{formatDate(row.expectedDeliveryDate)}</b></span>
            </div>
            <div className="rc-meta">
              <span>Value <b>{formatCurrency(row.total)}</b></span>
              <span>Pending <b>{formatCurrency(row.pending)}</b></span>
            </div>
            <div className="rc-actions">
              <button type="button" className="btn btn-sm btn-outline-soft" onClick={() => navigate(`/projects/${row.id}`)}>
                Open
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
          icon: <FaProjectDiagram />,
          title: 'No projects found',
          message: 'Create a project to start tracking scope, deliveries and payments.',
          action: (
            <button
              type="button"
              className="btn btn-gold"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <FaPlus /> New Project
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
        title={editing ? `Edit ${editing.name}` : 'Create New Project'}
        subtitle={editing ? `Project ID ${editing.id}` : 'Define the scope, commercials and delivery plan'}
        size="wide"
        footer={null}
      >
        <ProjectForm
          project={editing}
          defaultClientId={defaultClientId}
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
