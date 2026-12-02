'use client';

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaChartLine, FaHandshake, FaPlus, FaRocket, FaTrash, FaUsers } from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import { PageHeader, Panel, StatCard } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { FormGrid, SelectInput, TextArea, TextInput } from '../components/ui/Form';
import { BarChart, ChartLegend, DoughnutChart, PALETTE } from '../components/ui/Charts';
import Badge, { SourceBadge } from '../components/ui/Badge';
import { acquisitionAnalytics, referencePerformance } from '../services/selectors';
import { downloadCSV, formatCurrency, formatDate, initials } from '../lib/format';
import { REFERENCE_RELATIONSHIPS } from '../lib/constants';

export default function Acquisition() {
  const { data, settings, create, remove } = useStore();
  const { toast, confirm } = useUi();
  const navigate = useNavigate();

  const [refModal, setRefModal] = useState(false);
  const [selectedRef, setSelectedRef] = useState(null);

  const analytics = useMemo(() => acquisitionAnalytics(data), [data]);
  const references = useMemo(() => referencePerformance(data), [data]);

  const totalRevenue = analytics.bySource.reduce((acc, row) => acc + row.revenue, 0);
  const topSources = analytics.bySource.slice(0, 6);
  const conversionRows = analytics.bySource.filter((row) => row.clients > 0);

  const handleDeleteRef = async (ref) => {
    const ok = await confirm({
      title: 'Remove reference person?',
      message: `${ref.name} will be removed from the reference list. Clients keep their acquisition notes.`,
      confirmText: 'Remove',
    });
    if (!ok) return;
    remove('referencePersons', ref.id);
    toast('info', 'Reference removed', ref.name);
  };

  const exportSources = () => {
    downloadCSV(
      `acquisition-sources-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Acquisition Source', value: (r) => r.label },
        { label: 'Clients', value: (r) => r.clients },
        { label: 'Converted Clients', value: (r) => r.converted },
        { label: 'Conversion Rate %', value: (r) => r.conversion },
        { label: 'Revenue', value: (r) => r.revenue },
        { label: 'Received', value: (r) => r.received },
      ],
      analytics.bySource,
    );
    toast('success', 'Export ready', 'Acquisition analytics exported.');
  };

  const exportReferences = () => {
    downloadCSV(
      `reference-performance-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Reference Person', value: (r) => r.reference.name },
        { label: 'Company', value: (r) => r.reference.company },
        { label: 'Relationship', value: (r) => r.reference.relationship },
        { label: 'Clients Referred', value: (r) => r.total },
        { label: 'Converted', value: (r) => r.converted },
        { label: 'Project Value', value: (r) => r.projectValue },
        { label: 'Revenue Received', value: (r) => r.revenue },
        { label: 'Most Recent Referral', value: (r) => r.lastReferral },
      ],
      references,
    );
    toast('success', 'Export ready', 'Reference performance exported.');
  };

  return (
    <>
      <PageHeader
        title="Client Acquisition"
        subtitle="Understand exactly where every client came from and which channels pay back"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Client Acquisition</span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-outline-soft" onClick={exportSources}>
              Export sources
            </button>
            <button type="button" className="btn btn-gold" onClick={() => setRefModal(true)}>
              <FaPlus /> Add Reference Person
            </button>
          </>
        }
      />

      <div className="grid-cards g-6 mb-3">
        <StatCard label="Tracked Clients" value={analytics.bySource.reduce((acc, r) => acc + r.clients, 0)} icon={<FaUsers />} />
        <StatCard label="Via References" value={analytics.referenceClients} icon={<FaHandshake />} tone="gold" />
        <StatCard label="Via Outreach" value={analytics.outreachClients} icon={<FaRocket />} tone="warning" />
        <StatCard label="Via Social" value={analytics.socialClients} icon={<FaUsers />} tone="info" />
        <StatCard label="Via Website" value={analytics.websiteClients} icon={<FaChartLine />} tone="success" />
        <StatCard label="Open Leads" value={analytics.leads} icon={<FaRocket />} tone="muted" />
      </div>

      <div className="grid-cards g-2 mb-3">
        <Panel title="Clients by acquisition source" subtitle="Where clients are actually coming from" icon={<FaChartLine />}>
          <div className="d-flex align-items-center gap-3 flex-wrap">
            <div style={{ flex: '1 1 230px', minWidth: 220 }}>
              <DoughnutChart
                labels={analytics.bySource.map((s) => s.label)}
                values={analytics.bySource.map((s) => s.clients)}
                height={250}
              />
            </div>
            <div style={{ flex: '1 1 230px', minWidth: 210 }}>
              <ChartLegend
                items={analytics.bySource.map((s, index) => ({
                  label: s.label,
                  value: s.clients,
                  color: PALETTE[index % PALETTE.length],
                }))}
              />
            </div>
          </div>
        </Panel>

        <Panel title="Revenue by acquisition source" subtitle="Contracted value generated per channel" icon={<FaChartLine />}>
          {totalRevenue ? (
            <BarChart
              labels={topSources.map((s) => s.label)}
              datasets={[{ label: 'Revenue', data: topSources.map((s) => s.revenue) }]}
              formatValue={(v) => formatCurrency(v)}
              horizontal
              height={250}
            />
          ) : (
            <div style={{ color: 'var(--muted)', fontSize: 13 }}>No revenue recorded yet.</div>
          )}
        </Panel>
      </div>

      <Panel title="Client conversion by acquisition source" subtitle="Share of leads that became paying clients" icon={<FaChartLine />} className="mb-3">
        {conversionRows.length ? (
          <BarChart
            labels={conversionRows.map((r) => r.label)}
            datasets={[{ label: 'Conversion %', data: conversionRows.map((r) => r.conversion) }]}
            formatValue={(v) => `${v}%`}
            height={240}
          />
        ) : (
          <div style={{ color: 'var(--muted)', fontSize: 13 }}>No conversion data yet.</div>
        )}
      </Panel>

      <Panel title="Acquisition source performance" subtitle="Clients, conversion and revenue per source" icon={<FaChartLine />} className="mb-3">
        <div className="table-wrap">
          <table className="bm-table">
            <thead>
              <tr>
                <th>Source</th>
                <th className="text-right">Clients</th>
                <th className="text-right">Converted</th>
                <th className="text-right">Conversion</th>
                <th className="text-right">Revenue</th>
                <th className="text-right">Received</th>
                <th>Share</th>
              </tr>
            </thead>
            <tbody>
              {analytics.bySource.map((row) => (
                <tr key={row.label}>
                  <td>
                    <SourceBadge source={row.label} full />
                  </td>
                  <td className="text-right cell-num">{row.clients}</td>
                  <td className="text-right cell-num">{row.converted}</td>
                  <td className="text-right cell-num">{row.conversion}%</td>
                  <td className="text-right cell-num">{formatCurrency(row.revenue)}</td>
                  <td className="text-right cell-num">{formatCurrency(row.received)}</td>
                  <td style={{ minWidth: 120 }}>
                    <div className="progress-thin">
                      <div
                        className="pt-fill"
                        style={{
                          width: `${totalRevenue ? Math.round((row.revenue / totalRevenue) * 100) : 0}%`,
                          background: 'var(--gold)',
                        }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {analytics.bySource.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: 20 }}>
                    No acquisition data recorded yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Reference person performance"
        subtitle="Who is sending you business"
        icon={<FaHandshake />}
        actions={
          <button type="button" className="btn btn-sm btn-outline-soft" onClick={exportReferences}>
            Export CSV
          </button>
        }
      >
        <div className="table-wrap">
          <table className="bm-table">
            <thead>
              <tr>
                <th>Reference Person</th>
                <th className="text-right">Clients Referred</th>
                <th className="text-right">Converted</th>
                <th className="text-right">Project Value</th>
                <th className="text-right">Revenue Received</th>
                <th>Most Recent Referral</th>
                <th className="cell-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {references.map((row) => (
                <tr key={row.reference.id}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <div className="detail-avatar" style={{ width: 32, height: 32, fontSize: 11, borderRadius: 9 }}>
                        {initials(row.reference.name)}
                      </div>
                      <div>
                        <div className="cell-strong">{row.reference.name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--muted-2)' }}>
                          {row.reference.company || '—'}
                          {row.reference.relationship ? ` · ${row.reference.relationship}` : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="text-right cell-num">{row.total}</td>
                  <td className="text-right cell-num">{row.converted}</td>
                  <td className="text-right cell-num">{formatCurrency(row.projectValue)}</td>
                  <td className="text-right cell-num">{formatCurrency(row.revenue)}</td>
                  <td>{row.lastReferral ? formatDate(row.lastReferral) : '—'}</td>
                  <td className="cell-actions">
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-soft"
                        onClick={() => setSelectedRef(row)}
                        disabled={row.total === 0}
                      >
                        View clients
                      </button>
                      <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Remove reference" onClick={() => handleDeleteRef(row.reference)}>
                        <FaTrash style={{ color: 'var(--danger)' }} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {references.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: 20 }}>
                    No reference people recorded yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <Modal open={refModal} onClose={() => setRefModal(false)} title="Add reference person" subtitle="Reusable across every referred client" footer={null}>
        <ReferenceForm
          onSubmit={(values) => {
            create('referencePersons', values);
            setRefModal(false);
            toast('success', 'Reference added', values.name);
          }}
          onCancel={() => setRefModal(false)}
        />
      </Modal>

      <Modal
        open={Boolean(selectedRef)}
        onClose={() => setSelectedRef(null)}
        title={selectedRef ? `Clients referred by ${selectedRef.reference.name}` : ''}
        subtitle={selectedRef ? `${selectedRef.total} client(s) · ${formatCurrency(selectedRef.projectValue)} project value` : ''}
        footer={null}
      >
        {selectedRef && selectedRef.clients.length ? (
          <div className="table-wrap">
            <table className="bm-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Source</th>
                  <th>Lead Status</th>
                  <th className="text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {selectedRef.clients.map((client) => (
                  <tr key={client.id} onClick={() => navigate(`/clients/${client.id}`)} style={{ cursor: 'pointer' }}>
                    <td>
                      <div className="cell-strong">{client.company || client.name}</div>
                      <div className="id-cell">{client.id}</div>
                    </td>
                    <td>
                      <SourceBadge source={client.acquisitionSource} />
                    </td>
                    <td>
                      <Badge status={client.leadStatus} />
                    </td>
                    <td className="text-right cell-num">
                      {formatCurrency(
                        data.projects
                          .filter((p) => p.clientId === client.id)
                          .reduce((acc, p) => acc + (p.agreedAmount || p.quotedAmount || 0), 0),
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ color: 'var(--muted)', fontSize: 13 }}>No clients have been linked to this reference yet.</div>
        )}
      </Modal>
    </>
  );
}

function ReferenceForm({ onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: '',
    company: '',
    contactNumber: '',
    email: '',
    relationship: 'Friend',
    notes: '',
  });
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.name.trim()) return;
        onSubmit(form);
      }}
    >
      <FormGrid cols={2}>
        <TextInput label="Reference Person Name" required value={form.name} onChange={(e) => set({ name: e.target.value })} />
        <TextInput label="Company" value={form.company} onChange={(e) => set({ company: e.target.value })} />
        <TextInput label="Contact Number" value={form.contactNumber} onChange={(e) => set({ contactNumber: e.target.value })} />
        <TextInput label="Email" type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} />
        <SelectInput label="Relationship" options={REFERENCE_RELATIONSHIPS} value={form.relationship} onChange={(e) => set({ relationship: e.target.value })} />
        <TextArea wrapClass="span-2" label="Notes" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
      </FormGrid>
      <div className="d-flex justify-content-end gap-2 pt-3">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          Save reference person
        </button>
      </div>
    </form>
  );
}
