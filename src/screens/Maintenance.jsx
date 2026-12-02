'use client';

import { useMemo, useState } from 'react';
import { FaLifeRing, FaPen, FaPlus, FaTools, FaTrash } from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import DataTable from '../components/ui/DataTable';
import { PageHeader, StatCard } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { FormGrid, SelectInput, Tabs, TextArea, TextInput } from '../components/ui/Form';
import Badge from '../components/ui/Badge';
import { clientLabel } from '../services/selectors';
import { addDaysISO, daysUntil, downloadCSV, formatCurrency, formatDate, todayISO } from '../lib/format';
import {
  AMC_SERVICE_TYPES,
  BILLING_FREQUENCIES,
  RENEWAL_STATUSES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../lib/constants';

const emptyContract = {
  clientId: '',
  projectId: '',
  serviceType: 'Website Maintenance',
  startDate: todayISO(),
  endDate: addDaysISO(365),
  amount: '',
  billingFrequency: 'Annually',
  supportScope: '',
  maintenanceDetails: '',
  renewalStatus: 'Active',
  nextRenewalDate: addDaysISO(330),
};

const emptyTicket = {
  clientId: '',
  projectId: '',
  title: '',
  description: '',
  priority: 'Medium',
  createdDate: todayISO(),
  status: 'Open',
  resolutionDate: '',
  notes: '',
};

export default function Maintenance() {
  const { data, create, update, remove } = useStore();
  const { toast, confirm } = useUi();

  const [tab, setTab] = useState('contracts');
  const [contractModal, setContractModal] = useState(false);
  const [ticketModal, setTicketModal] = useState(false);
  const [editingContract, setEditingContract] = useState(null);
  const [editingTicket, setEditingTicket] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');

  const contractRows = useMemo(
    () =>
      data.maintenanceContracts.map((c) => ({
        ...c,
        clientName: clientLabel(data.clients.find((x) => x.id === c.clientId)),
        projectName: data.projects.find((p) => p.id === c.projectId)?.name || '—',
        daysLeft: daysUntil(c.nextRenewalDate || c.endDate),
      })),
    [data.maintenanceContracts, data.clients, data.projects],
  );

  const ticketRows = useMemo(
    () =>
      data.supportTickets.map((t) => ({
        ...t,
        clientName: clientLabel(data.clients.find((x) => x.id === t.clientId)),
        projectName: data.projects.find((p) => p.id === t.projectId)?.name || '—',
      })),
    [data.supportTickets, data.clients, data.projects],
  );

  const stats = useMemo(() => {
    const active = contractRows.filter((c) => c.renewalStatus === 'Active');
    const expiring = active.filter((c) => c.daysLeft !== null && c.daysLeft <= 30).length;
    const monthlyValue = active.reduce((acc, c) => {
      const amount = Number(c.amount) || 0;
      if (c.billingFrequency === 'Monthly') return acc + amount;
      if (c.billingFrequency === 'Quarterly') return acc + amount / 3;
      if (c.billingFrequency === 'Half Yearly') return acc + amount / 6;
      if (c.billingFrequency === 'Annually') return acc + amount / 12;
      return acc;
    }, 0);
    const openTickets = ticketRows.filter((t) => !['Resolved', 'Closed'].includes(t.status)).length;
    return { active: active.length, expiring, monthlyValue, openTickets };
  }, [contractRows, ticketRows]);

  const saveContract = (values) => {
    if (editingContract) {
      update('maintenanceContracts', editingContract.id, values);
      toast('success', 'Contract updated', values.serviceType);
    } else {
      create('maintenanceContracts', values);
      toast('success', 'Contract added', values.serviceType);
    }
    setContractModal(false);
    setEditingContract(null);
  };

  const saveTicket = (values) => {
    if (editingTicket) {
      update('supportTickets', editingTicket.id, values);
      toast('success', 'Ticket updated', values.title);
    } else {
      create('supportTickets', values);
      toast('success', 'Ticket created', values.title);
    }
    setTicketModal(false);
    setEditingTicket(null);
  };

  const deleteContract = async (c) => {
    const ok = await confirm({ title: 'Delete contract?', message: `${c.serviceType} contract for ${c.clientName}.`, confirmText: 'Delete' });
    if (!ok) return;
    remove('maintenanceContracts', c.id);
    toast('info', 'Contract deleted', c.id);
  };

  const deleteTicket = async (t) => {
    const ok = await confirm({ title: 'Delete ticket?', message: t.title, confirmText: 'Delete' });
    if (!ok) return;
    remove('supportTickets', t.id);
    toast('info', 'Ticket deleted', t.id);
  };

  const exportCSV = () => {
    downloadCSV(
      `maintenance-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Type', value: (r) => (r.serviceType ? 'Contract' : 'Ticket') },
        { label: 'ID', value: (r) => r.id },
        { label: 'Client', value: (r) => r.clientName },
        { label: 'Project', value: (r) => r.projectName },
        { label: 'Service / Title', value: (r) => r.serviceType || r.title },
        { label: 'Amount', value: (r) => r.amount || '' },
        { label: 'Start / Created', value: (r) => r.startDate || r.createdDate },
        { label: 'End / Resolution', value: (r) => r.endDate || r.resolutionDate },
        { label: 'Status', value: (r) => r.renewalStatus || r.status },
      ],
      [...contractRows, ...ticketRows],
    );
    toast('success', 'Export ready', 'Maintenance records exported.');
  };

  const contractColumns = [
    { key: 'id', header: 'AMC ID', className: 'id-cell', width: 110 },
    { key: 'clientName', header: 'Client' },
    { key: 'serviceType', header: 'Service Type' },
    { key: 'startDate', header: 'Start', nowrap: true, render: (row) => formatDate(row.startDate) },
    { key: 'endDate', header: 'End', nowrap: true, render: (row) => formatDate(row.endDate) },
    { key: 'amount', header: 'Amount', align: 'right', className: 'cell-num', render: (row) => formatCurrency(row.amount) },
    { key: 'billingFrequency', header: 'Billing' },
    { key: 'nextRenewalDate', header: 'Next Renewal', nowrap: true, render: (row) => formatDate(row.nextRenewalDate) },
    { key: 'renewalStatus', header: 'Status', render: (row) => <Badge status={row.renewalStatus} /> },
  ];

  const ticketColumns = [
    { key: 'id', header: 'Ticket', className: 'id-cell', width: 110 },
    { key: 'clientName', header: 'Client' },
    { key: 'title', header: 'Issue', render: (row) => <span className="cell-strong">{row.title}</span> },
    { key: 'priority', header: 'Priority', render: (row) => <Badge status={row.priority} tone={row.priority === 'Urgent' ? 'danger' : row.priority === 'High' ? 'warning' : 'muted'} /> },
    { key: 'createdDate', header: 'Created', nowrap: true, render: (row) => formatDate(row.createdDate) },
    { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
    { key: 'resolutionDate', header: 'Resolved', nowrap: true, render: (row) => formatDate(row.resolutionDate) },
  ];

  return (
    <>
      <PageHeader
        title="Maintenance & AMC"
        subtitle="Annual maintenance contracts, retainers and support tickets"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Maintenance &amp; AMC</span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-outline-soft" onClick={exportCSV}>
              Export CSV
            </button>
            <button type="button" className="btn btn-outline-soft" onClick={() => { setEditingTicket(null); setTicketModal(true); }}>
              <FaLifeRing /> New Ticket
            </button>
            <button type="button" className="btn btn-gold" onClick={() => { setEditingContract(null); setContractModal(true); }}>
              <FaPlus /> New Contract
            </button>
          </>
        }
      />

      <div className="grid-cards g-4 mb-3">
        <StatCard label="Active Contracts" value={stats.active} icon={<FaTools />} />
        <StatCard label="Renewing in 30 Days" value={stats.expiring} icon={<FaTools />} tone="warning" />
        <StatCard label="Monthly Recurring Value" value={formatCurrency(stats.monthlyValue)} foot="Normalised from billing frequency" icon={<FaTools />} tone="success" />
        <StatCard label="Open Tickets" value={stats.openTickets} icon={<FaLifeRing />} tone="danger" />
      </div>

      <div className="filter-bar">
        <FaTools style={{ color: 'var(--gold-hover)' }} />
        <div style={{ minWidth: 190 }}>
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'All', label: 'All statuses' },
              ...RENEWAL_STATUSES.map((s) => ({ value: s, label: s })),
              ...TICKET_STATUSES.map((s) => ({ value: s, label: s })),
            ]}
          />
        </div>
      </div>

      <section className="bm-panel">
        <div style={{ padding: '0 14px' }}>
          <Tabs
            tabs={[
              { key: 'contracts', label: 'Maintenance Contracts', icon: <FaTools />, count: data.maintenanceContracts.length },
              { key: 'tickets', label: 'Support Tickets', icon: <FaLifeRing />, count: data.supportTickets.length },
            ]}
            active={tab}
            onChange={setTab}
          />
        </div>
        <div className="bm-panel-body flush">
          {tab === 'contracts' ? (
            <DataTable
              columns={contractColumns}
              rows={contractRows.filter((c) => statusFilter === 'All' || c.renewalStatus === statusFilter)}
              searchText={(row) => `${row.id} ${row.clientName} ${row.serviceType} ${row.supportScope}`}
              searchPlaceholder="Search contracts…"
              pageSize={10}
              initialSort={{ key: 'nextRenewalDate', dir: 'asc' }}
              onExport={exportCSV}
              actions={(row) => (
                <>
                  <button
                    type="button"
                    className="btn btn-sm btn-icon btn-quiet"
                    title="Edit contract"
                    onClick={() => {
                      setEditingContract(row);
                      setContractModal(true);
                    }}
                  >
                    <FaPen />
                  </button>
                  <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete contract" onClick={() => deleteContract(row)}>
                    <FaTrash style={{ color: 'var(--danger)' }} />
                  </button>
                </>
              )}
            />
          ) : (
            <DataTable
              columns={ticketColumns}
              rows={ticketRows.filter((t) => statusFilter === 'All' || t.status === statusFilter)}
              searchText={(row) => `${row.id} ${row.title} ${row.clientName} ${row.description}`}
              searchPlaceholder="Search tickets…"
              pageSize={10}
              initialSort={{ key: 'createdDate', dir: 'desc' }}
              onExport={exportCSV}
              actions={(row) => (
                <>
                  <button
                    type="button"
                    className="btn btn-sm btn-icon btn-quiet"
                    title="Edit ticket"
                    onClick={() => {
                      setEditingTicket(row);
                      setTicketModal(true);
                    }}
                  >
                    <FaPen />
                  </button>
                  <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete ticket" onClick={() => deleteTicket(row)}>
                    <FaTrash style={{ color: 'var(--danger)' }} />
                  </button>
                </>
              )}
            />
          )}
        </div>
      </section>

      <Modal
        open={contractModal}
        onClose={() => {
          setContractModal(false);
          setEditingContract(null);
        }}
        title={editingContract ? `Edit ${editingContract.id}` : 'New Maintenance Contract'}
        size="wide"
        footer={null}
      >
        <ContractForm
          value={editingContract || emptyContract}
          onSubmit={saveContract}
          onCancel={() => {
            setContractModal(false);
            setEditingContract(null);
          }}
        />
      </Modal>

      <Modal
        open={ticketModal}
        onClose={() => {
          setTicketModal(false);
          setEditingTicket(null);
        }}
        title={editingTicket ? `Edit ${editingTicket.id}` : 'New Support Ticket'}
        size="wide"
        footer={null}
      >
        <TicketForm
          value={editingTicket || emptyTicket}
          onSubmit={saveTicket}
          onCancel={() => {
            setTicketModal(false);
            setEditingTicket(null);
          }}
        />
      </Modal>
    </>
  );
}

function ContractForm({ value, onSubmit, onCancel }) {
  const { data } = useStore();
  const [form, setForm] = useState(value);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const clientProjects = data.projects.filter((p) => (form.clientId ? p.clientId === form.clientId : true));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ ...form, amount: Number(form.amount) || 0 });
      }}
    >
      <FormGrid cols={2}>
        <SelectInput
          label="Client"
          required
          options={data.clients.map((c) => ({ value: c.id, label: c.company || c.name }))}
          placeholder="Select client"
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
        <SelectInput label="Service Type" options={AMC_SERVICE_TYPES} value={form.serviceType} onChange={(e) => set({ serviceType: e.target.value })} />
        <SelectInput
          label="Billing Frequency"
          options={BILLING_FREQUENCIES}
          value={form.billingFrequency}
          onChange={(e) => set({ billingFrequency: e.target.value })}
        />
        <TextInput label="Contract Start Date" type="date" value={form.startDate} onChange={(e) => set({ startDate: e.target.value })} />
        <TextInput label="Contract End Date" type="date" value={form.endDate} onChange={(e) => set({ endDate: e.target.value })} />
        <TextInput label="Contract Amount" type="number" min="0" value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
        <TextInput label="Next Renewal Date" type="date" value={form.nextRenewalDate} onChange={(e) => set({ nextRenewalDate: e.target.value })} />
        <SelectInput label="Renewal Status" options={RENEWAL_STATUSES} value={form.renewalStatus} onChange={(e) => set({ renewalStatus: e.target.value })} />
        <TextArea wrapClass="span-2" label="Support Scope" value={form.supportScope} onChange={(e) => set({ supportScope: e.target.value })} />
        <TextArea wrapClass="span-2" label="Maintenance Details" value={form.maintenanceDetails} onChange={(e) => set({ maintenanceDetails: e.target.value })} />
      </FormGrid>
      <div className="d-flex justify-content-end gap-2 pt-3">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          Save contract
        </button>
      </div>
    </form>
  );
}

function TicketForm({ value, onSubmit, onCancel }) {
  const { data } = useStore();
  const [form, setForm] = useState(value);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const clientProjects = data.projects.filter((p) => (form.clientId ? p.clientId === form.clientId : true));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.title.trim()) return;
        onSubmit(form);
      }}
    >
      <FormGrid cols={2}>
        <SelectInput
          label="Client"
          required
          options={data.clients.map((c) => ({ value: c.id, label: c.company || c.name }))}
          placeholder="Select client"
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
        <TextInput wrapClass="span-2" label="Issue Title" required value={form.title} onChange={(e) => set({ title: e.target.value })} />
        <TextArea wrapClass="span-2" label="Issue Description" value={form.description} onChange={(e) => set({ description: e.target.value })} />
        <SelectInput label="Priority" options={TICKET_PRIORITIES} value={form.priority} onChange={(e) => set({ priority: e.target.value })} />
        <SelectInput label="Status" options={TICKET_STATUSES} value={form.status} onChange={(e) => set({ status: e.target.value })} />
        <TextInput label="Created Date" type="date" value={form.createdDate} onChange={(e) => set({ createdDate: e.target.value })} />
        <TextInput label="Resolution Date" type="date" value={form.resolutionDate} onChange={(e) => set({ resolutionDate: e.target.value })} />
        <TextArea wrapClass="span-2" label="Internal Notes" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
      </FormGrid>
      <div className="d-flex justify-content-end gap-2 pt-3">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          Save ticket
        </button>
      </div>
    </form>
  );
}
