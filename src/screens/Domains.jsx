'use client';

import { useMemo, useState } from 'react';
import { FaCheckCircle, FaGlobe, FaPen, FaPlus, FaRedo, FaServer, FaTrash } from 'react-icons/fa';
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
  AUTO_RENEWAL_OPTIONS,
  DOMAIN_STATUSES,
  HOSTING_STATUSES,
  OWNERSHIP_OPTIONS,
  RENEWAL_RESPONSIBILITY,
  SERVER_TYPES,
} from '../lib/constants';

const emptyDomain = {
  clientId: '',
  projectId: '',
  domainName: '',
  registrar: '',
  purchaseDate: todayISO(),
  expiryDate: '',
  renewalDate: '',
  renewalCost: '',
  autoRenewal: 'No',
  ownership: 'Client',
  renewalResponsibility: 'Client',
  dnsNotes: '',
  status: 'Active',
  notes: '',
};

const emptyHosting = {
  clientId: '',
  projectId: '',
  provider: '',
  plan: '',
  serverType: 'Shared',
  purchaseDate: todayISO(),
  expiryDate: '',
  renewalCost: '',
  serverIp: '',
  sslExpiryDate: '',
  autoRenewal: 'No',
  renewalResponsibility: 'Eklakshya',
  status: 'Active',
  notes: '',
};

export default function Domains() {
  const { data, create, update, remove } = useStore();
  const { toast, confirm } = useUi();

  const [tab, setTab] = useState('domains');
  const [domainModal, setDomainModal] = useState(false);
  const [hostingModal, setHostingModal] = useState(false);
  const [renewModal, setRenewModal] = useState(null);
  const [editingDomain, setEditingDomain] = useState(null);
  const [editingHosting, setEditingHosting] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [clientFilter, setClientFilter] = useState('All');
  const [renewForm, setRenewForm] = useState({ expiryDate: '', cost: '', recordExpense: true });

  const domainRows = useMemo(
    () =>
      data.domains.map((d) => ({
        ...d,
        clientName: clientLabel(data.clients.find((c) => c.id === d.clientId)),
        daysLeft: daysUntil(d.expiryDate),
      })),
    [data.domains, data.clients],
  );

  const hostingRows = useMemo(
    () =>
      data.hosting.map((h) => ({
        ...h,
        clientName: clientLabel(data.clients.find((c) => c.id === h.clientId)),
        daysLeft: daysUntil(h.expiryDate),
        sslDaysLeft: daysUntil(h.sslExpiryDate),
      })),
    [data.hosting, data.clients],
  );

  const filteredDomains = domainRows.filter(
    (d) =>
      (statusFilter === 'All' || d.status === statusFilter) && (clientFilter === 'All' || d.clientId === clientFilter),
  );
  const filteredHosting = hostingRows.filter(
    (h) =>
      (statusFilter === 'All' || h.status === statusFilter) && (clientFilter === 'All' || h.clientId === clientFilter),
  );

  const stats = useMemo(() => {
    const expiringSoon = (list) => list.filter((r) => r.daysLeft !== null && r.daysLeft >= 0 && r.daysLeft <= 30).length;
    const expired = (list) => list.filter((r) => r.daysLeft !== null && r.daysLeft < 0).length;
    const renewalCost = data.domains.reduce((acc, d) => acc + (Number(d.renewalCost) || 0), 0);
    return {
      domains: data.domains.length,
      domainExpiring: expiringSoon(data.domains),
      domainExpired: expired(data.domains),
      hosting: data.hosting.length,
      hostingExpiring: expiringSoon(data.hosting),
      hostingExpired: expired(data.hosting),
      renewalCost,
    };
  }, [data.domains, data.hosting]);

  const saveDomain = (values) => {
    if (editingDomain) {
      update('domains', editingDomain.id, values);
      toast('success', 'Domain updated', values.domainName);
    } else {
      create('domains', values);
      toast('success', 'Domain added', values.domainName);
    }
    setDomainModal(false);
    setEditingDomain(null);
  };

  const saveHosting = (values) => {
    if (editingHosting) {
      update('hosting', editingHosting.id, values);
      toast('success', 'Hosting updated', values.provider);
    } else {
      create('hosting', values);
      toast('success', 'Hosting added', values.provider);
    }
    setHostingModal(false);
    setEditingHosting(null);
  };

  const deleteDomain = async (domain) => {
    const ok = await confirm({ title: 'Delete domain record?', message: domain.domainName, confirmText: 'Delete' });
    if (!ok) return;
    remove('domains', domain.id);
    toast('info', 'Domain deleted', domain.domainName);
  };

  const deleteHosting = async (hosting) => {
    const ok = await confirm({ title: 'Delete hosting record?', message: `${hosting.provider} · ${hosting.plan}`, confirmText: 'Delete' });
    if (!ok) return;
    remove('hosting', hosting.id);
    toast('info', 'Hosting deleted', `${hosting.provider}`);
  };

  const openRenew = (record, type) => {
    setRenewModal({ record, type });
    setRenewForm({
      expiryDate: addDaysISO(365),
      cost: record.renewalCost || '',
      recordExpense: true,
    });
  };

  const confirmRenew = () => {
    if (!renewModal) return;
    const { record, type } = renewModal;
    const collection = type === 'domain' ? 'domains' : 'hosting';
    update(collection, record.id, {
      expiryDate: renewForm.expiryDate,
      renewalDate: renewForm.expiryDate,
      renewalCost: Number(renewForm.cost) || 0,
      status: 'Renewed',
    });
    if (renewForm.recordExpense && Number(renewForm.cost) > 0) {
      create('expenses', {
        title: `${type === 'domain' ? 'Domain' : 'Hosting'} renewal — ${record.domainName || record.provider}`,
        category: type === 'domain' ? 'Domain Purchase' : 'Hosting / Server',
        clientId: record.clientId,
        projectId: record.projectId || '',
        amount: Number(renewForm.cost) || 0,
        date: todayISO(),
        paymentMode: 'Bank Transfer',
        vendor: record.registrar || record.provider || '',
        receiptName: '',
        notes: 'Renewal recorded from the domain & hosting module.',
      });
    }
    setRenewModal(null);
    toast('success', 'Renewal recorded', 'Expiry date and renewal cost updated.');
  };

  const exportCSV = () => {
    downloadCSV(
      `domains-hosting-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Record ID', value: (r) => r.id },
        { label: 'Type', value: (r) => (r.domainName ? 'Domain' : 'Hosting') },
        { label: 'Name', value: (r) => r.domainName || r.provider },
        { label: 'Client', value: (r) => r.clientName },
        { label: 'Purchase Date', value: (r) => r.purchaseDate },
        { label: 'Expiry Date', value: (r) => r.expiryDate },
        { label: 'Renewal Cost', value: (r) => r.renewalCost },
        { label: 'Status', value: (r) => r.status },
      ],
      [...filteredDomains, ...filteredHosting],
    );
    toast('success', 'Export ready', 'Domain & hosting data exported.');
  };

  const domainColumns = [
    { key: 'id', header: 'ID', className: 'id-cell', width: 100 },
    { key: 'domainName', header: 'Domain', render: (row) => <span className="cell-strong">{row.domainName}</span> },
    { key: 'clientName', header: 'Client' },
    { key: 'registrar', header: 'Registrar' },
    { key: 'purchaseDate', header: 'Purchased', nowrap: true, render: (row) => formatDate(row.purchaseDate) },
    {
      key: 'expiryDate',
      header: 'Expiry',
      nowrap: true,
      render: (row) => (
        <span style={row.daysLeft !== null && row.daysLeft < 0 ? { color: 'var(--danger)', fontWeight: 600 } : row.daysLeft !== null && row.daysLeft <= 30 ? { color: '#b4761a', fontWeight: 600 } : undefined}>
          {formatDate(row.expiryDate)}
          {row.daysLeft !== null ? <span style={{ color: 'var(--muted-2)', fontWeight: 400 }}> ({row.daysLeft}d)</span> : null}
        </span>
      ),
    },
    { key: 'renewalCost', header: 'Renewal', align: 'right', className: 'cell-num', render: (row) => formatCurrency(row.renewalCost) },
    { key: 'ownership', header: 'Ownership' },
    { key: 'renewalResponsibility', header: 'Renewal By' },
    { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
  ];

  const hostingColumns = [
    { key: 'id', header: 'ID', className: 'id-cell', width: 100 },
    { key: 'provider', header: 'Provider', render: (row) => <span className="cell-strong">{row.provider}</span> },
    { key: 'clientName', header: 'Client' },
    { key: 'plan', header: 'Plan' },
    { key: 'serverType', header: 'Type' },
    { key: 'purchaseDate', header: 'Purchased', nowrap: true, render: (row) => formatDate(row.purchaseDate) },
    {
      key: 'expiryDate',
      header: 'Expiry',
      nowrap: true,
      render: (row) => (
        <span style={row.daysLeft !== null && row.daysLeft < 0 ? { color: 'var(--danger)', fontWeight: 600 } : row.daysLeft !== null && row.daysLeft <= 30 ? { color: '#b4761a', fontWeight: 600 } : undefined}>
          {formatDate(row.expiryDate)}
        </span>
      ),
    },
    { key: 'renewalCost', header: 'Renewal', align: 'right', className: 'cell-num', render: (row) => formatCurrency(row.renewalCost) },
    { key: 'sslExpiryDate', header: 'SSL expiry', nowrap: true, render: (row) => formatDate(row.sslExpiryDate) },
    { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
  ];

  return (
    <>
      <PageHeader
        title="Domains & Hosting"
        subtitle="Domains, servers and SSL certificates with renewal tracking"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Domains &amp; Hosting</span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-outline-soft" onClick={exportCSV}>
              Export CSV
            </button>
            <button type="button" className="btn btn-outline-soft" onClick={() => { setEditingHosting(null); setHostingModal(true); }}>
              <FaServer /> Add Hosting
            </button>
            <button type="button" className="btn btn-gold" onClick={() => { setEditingDomain(null); setDomainModal(true); }}>
              <FaPlus /> Add Domain
            </button>
          </>
        }
      />

      <div className="grid-cards g-4 mb-3">
        <StatCard label="Domains" value={stats.domains} foot={`${stats.domainExpiring} expiring in 30 days`} icon={<FaGlobe />} />
        <StatCard label="Expired Domains" value={stats.domainExpired} foot="Needs immediate renewal" icon={<FaGlobe />} tone="danger" />
        <StatCard label="Hosting Plans" value={stats.hosting} foot={`${stats.hostingExpiring} expiring in 30 days`} icon={<FaServer />} tone="info" />
        <StatCard label="Annual Renewal Cost" value={formatCurrency(stats.renewalCost)} foot="Across all domain records" icon={<FaRedo />} tone="muted" />
      </div>

      <div className="filter-bar">
        <FaGlobe style={{ color: 'var(--gold-hover)' }} />
        <div style={{ minWidth: 170 }}>
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[{ value: 'All', label: 'All statuses' }, ...DOMAIN_STATUSES.map((s) => ({ value: s, label: s }))]}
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

      <section className="bm-panel">
        <div style={{ padding: '0 14px' }}>
          <Tabs
            tabs={[
              { key: 'domains', label: 'Domains', icon: <FaGlobe />, count: data.domains.length },
              { key: 'hosting', label: 'Hosting & Servers', icon: <FaServer />, count: data.hosting.length },
            ]}
            active={tab}
            onChange={setTab}
          />
        </div>
        <div className="bm-panel-body flush">
          {tab === 'domains' ? (
            <DataTable
              columns={domainColumns}
              rows={filteredDomains}
              searchText={(row) => `${row.id} ${row.domainName} ${row.clientName} ${row.registrar}`}
              searchPlaceholder="Search domains, registrars, clients…"
              pageSize={10}
              initialSort={{ key: 'expiryDate', dir: 'asc' }}
              onExport={exportCSV}
              actions={(row) => (
                <>
                  <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Mark renewed" onClick={() => openRenew(row, 'domain')}>
                    <FaRedo />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-icon btn-quiet"
                    title="Edit domain"
                    onClick={() => {
                      setEditingDomain(row);
                      setDomainModal(true);
                    }}
                  >
                    <FaPen />
                  </button>
                  <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete domain" onClick={() => deleteDomain(row)}>
                    <FaTrash style={{ color: 'var(--danger)' }} />
                  </button>
                </>
              )}
            />
          ) : (
            <DataTable
              columns={hostingColumns}
              rows={filteredHosting}
              searchText={(row) => `${row.id} ${row.provider} ${row.plan} ${row.clientName} ${row.serverIp}`}
              searchPlaceholder="Search hosting, plans, IPs…"
              pageSize={10}
              initialSort={{ key: 'expiryDate', dir: 'asc' }}
              onExport={exportCSV}
              actions={(row) => (
                <>
                  <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Mark renewed" onClick={() => openRenew(row, 'hosting')}>
                    <FaRedo />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-icon btn-quiet"
                    title="Edit hosting"
                    onClick={() => {
                      setEditingHosting(row);
                      setHostingModal(true);
                    }}
                  >
                    <FaPen />
                  </button>
                  <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete hosting" onClick={() => deleteHosting(row)}>
                    <FaTrash style={{ color: 'var(--danger)' }} />
                  </button>
                </>
              )}
            />
          )}
        </div>
      </section>

      <Modal
        open={domainModal}
        onClose={() => {
          setDomainModal(false);
          setEditingDomain(null);
        }}
        title={editingDomain ? `Edit ${editingDomain.domainName}` : 'Add Domain'}
        subtitle="Domain registration and renewal tracking"
        size="wide"
        footer={null}
      >
        <RecordForm
          kind="domain"
          value={editingDomain || emptyDomain}
          onSubmit={saveDomain}
          onCancel={() => {
            setDomainModal(false);
            setEditingDomain(null);
          }}
        />
      </Modal>

      <Modal
        open={hostingModal}
        onClose={() => {
          setHostingModal(false);
          setEditingHosting(null);
        }}
        title={editingHosting ? `Edit ${editingHosting.provider}` : 'Add Hosting / Server'}
        subtitle="Server, plan and SSL tracking"
        size="wide"
        footer={null}
      >
        <RecordForm
          kind="hosting"
          value={editingHosting || emptyHosting}
          onSubmit={saveHosting}
          onCancel={() => {
            setHostingModal(false);
            setEditingHosting(null);
          }}
        />
      </Modal>

      <Modal
        open={Boolean(renewModal)}
        onClose={() => setRenewModal(null)}
        title="Record renewal"
        subtitle={renewModal ? renewModal.record.domainName || renewModal.record.provider : ''}
        footer={
          <>
            <button type="button" className="btn btn-outline-soft" onClick={() => setRenewModal(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-gold" onClick={confirmRenew}>
              <FaCheckCircle /> Mark as renewed
            </button>
          </>
        }
      >
        <FormGrid cols={2}>
          <TextInput
            label="New Expiry Date"
            type="date"
            value={renewForm.expiryDate}
            onChange={(e) => setRenewForm({ ...renewForm, expiryDate: e.target.value })}
          />
          <TextInput
            label="Renewal Cost"
            type="number"
            min="0"
            value={renewForm.cost}
            onChange={(e) => setRenewForm({ ...renewForm, cost: e.target.value })}
          />
          <label className="check-row span-2">
            <input
              type="checkbox"
              checked={renewForm.recordExpense}
              onChange={(e) => setRenewForm({ ...renewForm, recordExpense: e.target.checked })}
            />
            <span>Also record this as a business expense</span>
          </label>
        </FormGrid>
      </Modal>
    </>
  );
}

function RecordForm({ kind, value, onSubmit, onCancel }) {
  const { data } = useStore();
  const [form, setForm] = useState(value);

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const clientProjects = data.projects.filter((p) => (form.clientId ? p.clientId === form.clientId : true));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          ...form,
          renewalCost: Number(form.renewalCost) || 0,
        });
      }}
    >
      <FormGrid cols={2}>
        <SelectInput
          label="Client"
          required
          options={data.clients.map((c) => ({ value: c.id, label: c.company || c.name }))}
          placeholder="Select client"
          value={form.clientId || ''}
          onChange={(e) => set({ clientId: e.target.value, projectId: '' })}
        />
        <SelectInput
          label="Related Project"
          options={clientProjects.map((p) => ({ value: p.id, label: p.name }))}
          placeholder="Optional"
          value={form.projectId || ''}
          onChange={(e) => set({ projectId: e.target.value })}
        />
        {kind === 'domain' ? (
          <>
            <TextInput label="Domain Name" required value={form.domainName} onChange={(e) => set({ domainName: e.target.value })} placeholder="example.com" />
            <TextInput label="Registrar / Domain Provider" value={form.registrar} onChange={(e) => set({ registrar: e.target.value })} />
            <TextInput label="Purchase Date" type="date" value={form.purchaseDate} onChange={(e) => set({ purchaseDate: e.target.value })} />
            <TextInput label="Expiry Date" type="date" value={form.expiryDate} onChange={(e) => set({ expiryDate: e.target.value })} />
            <TextInput label="Renewal Date" type="date" value={form.renewalDate} onChange={(e) => set({ renewalDate: e.target.value })} />
            <TextInput label="Renewal Cost" type="number" min="0" value={form.renewalCost} onChange={(e) => set({ renewalCost: e.target.value })} />
            <SelectInput label="Auto-Renewal" options={AUTO_RENEWAL_OPTIONS} value={form.autoRenewal} onChange={(e) => set({ autoRenewal: e.target.value })} />
            <SelectInput label="Domain Ownership" options={OWNERSHIP_OPTIONS} value={form.ownership} onChange={(e) => set({ ownership: e.target.value })} />
            <SelectInput
              label="Renewal Responsibility"
              options={RENEWAL_RESPONSIBILITY}
              value={form.renewalResponsibility}
              onChange={(e) => set({ renewalResponsibility: e.target.value })}
            />
            <SelectInput label="Domain Status" options={DOMAIN_STATUSES} value={form.status} onChange={(e) => set({ status: e.target.value })} />
            <TextArea wrapClass="span-2" label="DNS Management Notes" value={form.dnsNotes} onChange={(e) => set({ dnsNotes: e.target.value })} />
          </>
        ) : (
          <>
            <TextInput label="Hosting Provider" required value={form.provider} onChange={(e) => set({ provider: e.target.value })} />
            <TextInput label="Hosting Plan" value={form.plan} onChange={(e) => set({ plan: e.target.value })} />
            <SelectInput label="Server Type" options={SERVER_TYPES} value={form.serverType} onChange={(e) => set({ serverType: e.target.value })} />
            <TextInput label="Purchase Date" type="date" value={form.purchaseDate} onChange={(e) => set({ purchaseDate: e.target.value })} />
            <TextInput label="Expiry Date" type="date" value={form.expiryDate} onChange={(e) => set({ expiryDate: e.target.value })} />
            <TextInput label="Renewal Cost" type="number" min="0" value={form.renewalCost} onChange={(e) => set({ renewalCost: e.target.value })} />
            <TextInput label="Server IP (optional)" value={form.serverIp} onChange={(e) => set({ serverIp: e.target.value })} />
            <TextInput label="SSL Expiry Date" type="date" value={form.sslExpiryDate} onChange={(e) => set({ sslExpiryDate: e.target.value })} />
            <SelectInput label="Auto-Renewal" options={AUTO_RENEWAL_OPTIONS} value={form.autoRenewal} onChange={(e) => set({ autoRenewal: e.target.value })} />
            <SelectInput
              label="Renewal Responsibility"
              options={RENEWAL_RESPONSIBILITY}
              value={form.renewalResponsibility}
              onChange={(e) => set({ renewalResponsibility: e.target.value })}
            />
            <SelectInput label="Hosting Status" options={HOSTING_STATUSES} value={form.status} onChange={(e) => set({ status: e.target.value })} />
            <TextArea wrapClass="span-2" label="Internal Notes" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
          </>
        )}
      </FormGrid>
      <div className="d-flex justify-content-end gap-2 pt-3">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          <FaCheckCircle /> Save
        </button>
      </div>
    </form>
  );
}
