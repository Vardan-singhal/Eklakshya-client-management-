'use client';

import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FaEye, FaPen, FaPlus, FaTrash, FaUserPlus, FaUsers } from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import DataTable from '../components/ui/DataTable';
import { PageHeader, EmptyState } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { SelectInput } from '../components/ui/Form';
import Badge, { SourceBadge } from '../components/ui/Badge';
import ClientForm from '../components/forms/ClientForm';
import { clientFinancials, clientStatusFilter } from '../services/selectors';
import { downloadCSV, formatCurrency, formatDate, initials } from '../lib/format';
import { ACQUISITION_GROUPS } from '../lib/constants';

const STATUS_FILTERS = ['All', 'Active', 'Inactive', 'New', 'Pending Payments', 'Active Projects'];

export default function Clients() {
  const { data, create, update, remove } = useStore();
  const { toast, confirm } = useUi();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('all');

  useEffect(() => {
    if (params.get('new')) {
      setEditing(null);
      setFormOpen(true);
      params.delete('new');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const filtered = useMemo(() => {
    const group = ACQUISITION_GROUPS.find((g) => g.key === sourceFilter);
    return data.clients.filter((client) => {
      if (!clientStatusFilter(client, data, statusFilter)) return false;
      if (group && group.sources.length) {
        const source = client.acquisitionSource || client.clientSource;
        if (!group.sources.includes(source)) return false;
      }
      if (sourceFilter === 'other') {
        const source = client.acquisitionSource || client.clientSource;
        const inGroup = ACQUISITION_GROUPS.some((g) => g.key !== 'all' && g.sources.includes(source));
        if (inGroup) return false;
      }
      return true;
    });
  }, [data, statusFilter, sourceFilter]);

  const rows = useMemo(
    () =>
      filtered.map((client) => {
        const fin = clientFinancials(client.id, data);
        return {
          ...client,
          projectCount: fin.projectCount,
          activeProjects: fin.activeProjects,
          totalValue: fin.projectValue,
          received: fin.received,
          pending: fin.pending,
        };
      }),
    [filtered, data],
  );

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (client) => {
    setEditing(client);
    setFormOpen(true);
  };

  const handleSubmit = async (values) => {
    if (editing) {
      update('clients', editing.id, values);
      toast('success', 'Client updated', `${values.name} has been updated.`);
    } else {
      const created = create('clients', values, {
        activityTitle: 'New client registered',
        activityDescription: `${values.company || values.name} was added.`,
      });
      toast('success', 'Client created', `${values.company || values.name} added as ${created.id}.`);
    }
    setFormOpen(false);
    setEditing(null);
  };

  const handleDelete = async (client) => {
    const ok = await confirm({
      title: 'Delete client?',
      message: `This will permanently remove ${client.company || client.name}. Their projects, payments and other records stay in the system but will no longer be linked to a client.`,
      confirmText: 'Delete client',
    });
    if (!ok) return;
    remove('clients', client.id);
    toast('info', 'Client deleted', `${client.company || client.name} was removed.`);
  };

  const exportCSV = () => {
    downloadCSV(
      `clients-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Client ID', value: (r) => r.id },
        { label: 'Client Name', value: (r) => r.name },
        { label: 'Company', value: (r) => r.company },
        { label: 'Contact Person', value: (r) => r.contactPerson },
        { label: 'Phone', value: (r) => r.phone },
        { label: 'Alt Phone', value: (r) => r.altPhone },
        { label: 'Email', value: (r) => r.email },
        { label: 'Website', value: (r) => r.website },
        { label: 'GSTIN', value: (r) => r.gstin },
        { label: 'City', value: (r) => r.city },
        { label: 'State', value: (r) => r.state },
        { label: 'Status', value: (r) => r.status },
        { label: 'Registration Date', value: (r) => r.registrationDate },
        { label: 'Industry', value: (r) => r.businessIndustry },
        { label: 'Projects', value: (r) => r.projectCount },
        { label: 'Total Project Value', value: (r) => r.totalValue },
        { label: 'Received', value: (r) => r.received },
        { label: 'Pending', value: (r) => r.pending },
        { label: 'Acquisition Source', value: (r) => r.acquisitionSource },
        { label: 'Reference Person', value: (r) => r.referencePersonDetails?.name },
        { label: 'Reference Relationship', value: (r) => r.referencePersonDetails?.relationship },
        { label: 'Outreach Platform', value: (r) => r.outreachDetails?.platform },
        { label: 'Lead Status', value: (r) => r.leadStatus },
        { label: 'Lead Received Date', value: (r) => r.leadReceivedDate },
        { label: 'Conversion Date', value: (r) => r.conversionDate },
        { label: 'Tags', value: (r) => (r.tags || []).join('; ') },
        { label: 'Internal Notes', value: (r) => r.notes },
      ],
      rows,
    );
    toast('success', 'Export ready', 'Client data exported to CSV.');
  };

  const columns = [
    {
      key: 'id',
      header: 'Client ID',
      className: 'id-cell',
      width: 110,
      render: (row) => row.id,
    },
    {
      key: 'name',
      header: 'Client',
      render: (row) => (
        <div className="d-flex align-items-center gap-2">
          <div className="detail-avatar" style={{ width: 34, height: 34, fontSize: 12, borderRadius: 9 }}>
            {initials(row.company || row.name)}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="cell-strong">{row.company || row.name}</div>
            <div style={{ fontSize: 11.5, color: 'var(--muted-2)' }}>{row.name}{row.company ? ` · ${row.name}` : ''}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      nowrap: true,
      render: (row) => row.phone || '—',
    },
    {
      key: 'email',
      header: 'Email',
      render: (row) => row.email || '—',
    },
    {
      key: 'projectCount',
      header: 'Projects',
      align: 'right',
      className: 'cell-num',
      render: (row) => (
        <span>
          {row.projectCount}
          {row.activeProjects ? <span style={{ color: 'var(--muted-2)' }}> ({row.activeProjects} active)</span> : null}
        </span>
      ),
    },
    {
      key: 'totalValue',
      header: 'Total Value',
      align: 'right',
      className: 'cell-num',
      render: (row) => formatCurrency(row.totalValue),
    },
    {
      key: 'pending',
      header: 'Pending',
      align: 'right',
      className: 'cell-num',
      render: (row) => (
        <span style={{ color: row.pending > 0 ? 'var(--danger)' : 'var(--muted-2)', fontWeight: row.pending > 0 ? 600 : 400 }}>
          {formatCurrency(row.pending)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge status={row.status} />,
    },
    {
      key: 'acquisitionSource',
      header: 'Source',
      render: (row) => <SourceBadge source={row.acquisitionSource || row.clientSource} />,
    },
  ];

  return (
    <>
      <PageHeader
        title="Clients"
        subtitle={`${data.clients.length} clients on record · ${rows.length} matching the current filters`}
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Clients</span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-outline-soft" onClick={exportCSV}>
              Export CSV
            </button>
            <button type="button" className="btn btn-gold" onClick={openCreate}>
              <FaPlus /> Add New Client
            </button>
          </>
        }
      />

      <div className="filter-bar">
        <FaUsers style={{ color: 'var(--gold-hover)' }} />
        <div style={{ minWidth: 190 }}>
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={STATUS_FILTERS.map((s) => ({ value: s, label: s }))}
          />
        </div>
        <div style={{ minWidth: 220 }}>
          <SelectInput
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            options={ACQUISITION_GROUPS.map((g) => ({ value: g.key, label: g.label }))}
          />
        </div>
        <div className="ms-auto d-flex align-items-center gap-2" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
          <FaUserPlus style={{ color: 'var(--gold-hover)' }} />
          {rows.filter((r) => r.acquisitionSource).length} clients with tracked acquisition sources
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        searchText={(row) => `${row.id} ${row.name} ${row.company} ${row.phone} ${row.email} ${row.city} ${row.acquisitionSource} ${(row.tags || []).join(' ')}`}
        searchPlaceholder="Search by name, company, phone, email or ID…"
        pageSize={10}
        initialSort={{ key: 'name', dir: 'asc' }}
        onExport={exportCSV}
        toolbar={
          <div className="d-flex gap-2 flex-wrap">
            {STATUS_FILTERS.slice(1).map((f) => (
              <button
                key={f}
                type="button"
                className={`btn btn-sm ${statusFilter === f ? 'btn-dark-soft' : 'btn-outline-soft'}`}
                onClick={() => setStatusFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
        }
        actions={(row) => (
          <>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="View client" onClick={() => navigate(`/clients/${row.id}`)}>
              <FaEye />
            </button>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Edit client" onClick={() => openEdit(row)}>
              <FaPen />
            </button>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete client" onClick={() => handleDelete(row)}>
              <FaTrash style={{ color: 'var(--danger)' }} />
            </button>
          </>
        )}
        renderCard={(row) => (
          <div className="record-card">
            <div className="d-flex align-items-start justify-content-between gap-2">
              <div className="detail-avatar" style={{ width: 40, height: 40, fontSize: 13, borderRadius: 10 }}>
                {initials(row.company || row.name)}
              </div>
              <Badge status={row.status} />
            </div>
            <div>
              <div className="rc-title">{row.company || row.name}</div>
              <div className="rc-sub">{row.name} · {row.id}</div>
            </div>
            <div className="rc-meta">
              <span>{row.phone || 'No phone'}</span>
              <span>{row.email || 'No email'}</span>
            </div>
            <div className="rc-meta">
              <span>Projects <b>{row.projectCount}</b></span>
              <span>Value <b>{formatCurrency(row.totalValue)}</b></span>
              <span>Pending <b>{formatCurrency(row.pending)}</b></span>
            </div>
            <SourceBadge source={row.acquisitionSource || row.clientSource} />
            <div className="rc-actions">
              <button type="button" className="btn btn-sm btn-outline-soft" onClick={() => navigate(`/clients/${row.id}`)}>
                View
              </button>
              <button type="button" className="btn btn-sm btn-outline-soft" onClick={() => openEdit(row)}>
                Edit
              </button>
            </div>
          </div>
        )}
        emptyState={{
          icon: <FaUsers />,
          title: 'No clients match your filters',
          message: 'Adjust the filters or add your first client to get started.',
          action: (
            <button type="button" className="btn btn-gold" onClick={openCreate}>
              <FaPlus /> Add New Client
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
        title={editing ? `Edit ${editing.company || editing.name}` : 'Add New Client'}
        subtitle={editing ? `Client ID ${editing.id}` : 'Create a complete client record with acquisition details'}
        size="wide"
        footer={null}
      >
        <ClientForm
          client={editing}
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
