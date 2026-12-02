'use client';

import { useMemo, useState } from 'react';
import { FaBell, FaCalendarAlt, FaCheckCircle, FaChevronLeft, FaChevronRight, FaPen, FaPlus, FaTrash } from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import DataTable from '../components/ui/DataTable';
import { PageHeader, Panel, StatCard } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { FormGrid, Segmented, SelectInput, TextArea, TextInput } from '../components/ui/Form';
import Badge from '../components/ui/Badge';
import { clientLabel } from '../services/selectors';
import { daysUntil, downloadCSV, formatDate, todayISO } from '../lib/format';
import { FOLLOWUP_METHODS, FOLLOWUP_STATUSES, FOLLOWUP_TYPES } from '../lib/constants';

const emptyFollowUp = {
  clientId: '',
  projectId: '',
  type: 'General Discussion',
  date: todayISO(),
  nextDate: '',
  method: 'Call',
  notes: '',
  status: 'Pending',
};

export default function FollowUps() {
  const { data, create, update, remove } = useStore();
  const { toast, confirm } = useUi();

  const [view, setView] = useState('list');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [monthOffset, setMonthOffset] = useState(0);

  const rows = useMemo(
    () =>
      data.followups.map((f) => ({
        ...f,
        clientName: clientLabel(data.clients.find((c) => c.id === f.clientId)),
        projectName: data.projects.find((p) => p.id === f.projectId)?.name || '—',
        due: daysUntil(f.nextDate || f.date),
      })),
    [data.followups, data.clients, data.projects],
  );

  const filtered = rows.filter(
    (f) => (typeFilter === 'All' || f.type === typeFilter) && (statusFilter === 'All' || f.status === statusFilter),
  );

  const stats = useMemo(() => {
    const pending = rows.filter((r) => r.status === 'Pending');
    const overdue = pending.filter((r) => r.due !== null && r.due < 0);
    const upcoming = pending.filter((r) => r.due !== null && r.due >= 0 && r.due <= 3);
    return { total: rows.length, pending: pending.length, overdue: overdue.length, upcoming: upcoming.length };
  }, [rows]);

  const handleSubmit = (values) => {
    if (editing) {
      update('followups', editing.id, values);
      toast('success', 'Follow-up updated', values.type);
    } else {
      create('followups', values);
      toast('success', 'Follow-up scheduled', `${values.type} · ${values.nextDate || values.date}`);
    }
    setFormOpen(false);
    setEditing(null);
  };

  const complete = async (row) => {
    update('followups', row.id, { status: 'Completed' });
    toast('success', 'Follow-up completed', row.type);
  };

  const handleDelete = async (row) => {
    const ok = await confirm({ title: 'Delete follow-up?', message: `${row.type} for ${row.clientName}.`, confirmText: 'Delete' });
    if (!ok) return;
    remove('followups', row.id);
    toast('info', 'Follow-up deleted', row.type);
  };

  const exportCSV = () => {
    downloadCSV(
      `followups-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Follow-up ID', value: (r) => r.id },
        { label: 'Client', value: (r) => r.clientName },
        { label: 'Project', value: (r) => r.projectName },
        { label: 'Type', value: (r) => r.type },
        { label: 'Date', value: (r) => r.date },
        { label: 'Next Follow-up', value: (r) => r.nextDate },
        { label: 'Method', value: (r) => r.method },
        { label: 'Status', value: (r) => r.status },
        { label: 'Notes', value: (r) => r.notes },
      ],
      filtered,
    );
    toast('success', 'Export ready', 'Follow-ups exported to CSV.');
  };

  const columns = [
    { key: 'id', header: 'ID', className: 'id-cell', width: 100 },
    { key: 'type', header: 'Type', render: (row) => <span className="cell-strong">{row.type}</span> },
    { key: 'clientName', header: 'Client' },
    { key: 'projectName', header: 'Project' },
    { key: 'date', header: 'Date', nowrap: true, render: (row) => formatDate(row.date) },
    {
      key: 'nextDate',
      header: 'Next Follow-up',
      nowrap: true,
      render: (row) => (
        <span style={row.status === 'Pending' && row.due !== null && row.due < 0 ? { color: 'var(--danger)', fontWeight: 600 } : undefined}>
          {formatDate(row.nextDate)}
          {row.status === 'Pending' && row.due !== null ? <span style={{ color: 'var(--muted-2)' }}> ({row.due < 0 ? `${Math.abs(row.due)}d late` : `in ${row.due}d`})</span> : null}
        </span>
      ),
    },
    { key: 'method', header: 'Method' },
    { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
    { key: 'notes', header: 'Notes' },
  ];

  const calendar = useMemo(() => buildCalendar(monthOffset), [monthOffset]);

  return (
    <>
      <PageHeader
        title="Follow-ups & Reminders"
        subtitle="Stay ahead of every client conversation and renewal"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Follow-ups</span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-outline-soft" onClick={exportCSV}>
              Export CSV
            </button>
            <button type="button" className="btn btn-gold" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <FaPlus /> New Follow-up
            </button>
          </>
        }
      />

      <div className="grid-cards g-4 mb-3">
        <StatCard label="Total Follow-ups" value={stats.total} icon={<FaBell />} />
        <StatCard label="Pending" value={stats.pending} icon={<FaBell />} tone="info" />
        <StatCard label="Overdue" value={stats.overdue} foot="Past the next follow-up date" icon={<FaBell />} tone="danger" />
        <StatCard label="Due in 3 Days" value={stats.upcoming} icon={<FaBell />} tone="warning" />
      </div>

      <div className="filter-bar">
        <FaBell style={{ color: 'var(--gold-hover)' }} />
        <div style={{ minWidth: 190 }}>
          <SelectInput
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={[{ value: 'All', label: 'All types' }, ...FOLLOWUP_TYPES.map((t) => ({ value: t, label: t }))]}
          />
        </div>
        <div style={{ minWidth: 160 }}>
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[{ value: 'All', label: 'All statuses' }, ...FOLLOWUP_STATUSES.map((s) => ({ value: s, label: s }))]}
          />
        </div>
        <div className="ms-auto">
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: 'list', label: 'List view' },
              { value: 'calendar', label: 'Calendar view' },
            ]}
          />
        </div>
      </div>

      {view === 'list' ? (
        <DataTable
          columns={columns}
          rows={filtered}
          searchText={(row) => `${row.id} ${row.type} ${row.clientName} ${row.projectName} ${row.notes}`}
          searchPlaceholder="Search follow-ups…"
          pageSize={10}
          initialSort={{ key: 'nextDate', dir: 'asc' }}
          onExport={exportCSV}
          actions={(row) => (
            <>
              <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Mark completed" onClick={() => complete(row)}>
                <FaCheckCircle />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-icon btn-quiet"
                title="Edit follow-up"
                onClick={() => {
                  setEditing(row);
                  setFormOpen(true);
                }}
              >
                <FaPen />
              </button>
              <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete follow-up" onClick={() => handleDelete(row)}>
                <FaTrash style={{ color: 'var(--danger)' }} />
              </button>
            </>
          )}
          emptyState={{
            icon: <FaBell />,
            title: 'No follow-ups scheduled',
            message: 'Schedule your next client conversation so nothing slips through.',
            action: (
              <button type="button" className="btn btn-gold" onClick={() => setFormOpen(true)}>
                <FaPlus /> New Follow-up
              </button>
            ),
          }}
        />
      ) : (
        <Panel
          title={`Calendar · ${calendar.label}`}
          icon={<FaCalendarAlt />}
          actions={
            <>
              <button type="button" className="btn btn-sm btn-icon btn-quiet" onClick={() => setMonthOffset((v) => v - 1)}>
                <FaChevronLeft />
              </button>
              <button type="button" className="btn btn-sm btn-outline-soft" onClick={() => setMonthOffset(0)}>
                Today
              </button>
              <button type="button" className="btn btn-sm btn-icon btn-quiet" onClick={() => setMonthOffset((v) => v + 1)}>
                <FaChevronRight />
              </button>
            </>
          }
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '4px 6px' }}>
                {d}
              </div>
            ))}
            {calendar.cells.map((cell, index) => {
              const dayItems = filtered.filter((f) => f.nextDate === cell.iso);
              const isToday = cell.iso === todayISO();
              return (
                <div
                  key={index}
                  style={{
                    minHeight: 92,
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: 6,
                    background: cell.inMonth ? '#fff' : 'var(--surface-alt)',
                    opacity: cell.inMonth ? 1 : 0.6,
                  }}
                >
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: isToday ? 700 : 500,
                      color: isToday ? 'var(--gold-hover)' : 'var(--muted)',
                      marginBottom: 4,
                    }}
                  >
                    {cell.day}
                  </div>
                  {dayItems.slice(0, 3).map((f) => (
                    <div
                      key={f.id}
                      title={`${f.type} — ${f.clientName}`}
                      style={{
                        fontSize: 10.5,
                        background: 'var(--gold-soft-2)',
                        border: '1px solid #ecdcb0',
                        color: '#7d6415',
                        borderRadius: 5,
                        padding: '2px 4px',
                        marginBottom: 3,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {f.type}
                    </div>
                  ))}
                  {dayItems.length > 3 ? <div style={{ fontSize: 10, color: 'var(--muted-2)' }}>+{dayItems.length - 3} more</div> : null}
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.id}` : 'New Follow-up'}
        size="wide"
        footer={null}
      >
        <FollowUpForm
          value={editing || emptyFollowUp}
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

function FollowUpForm({ value, onSubmit, onCancel }) {
  const { data } = useStore();
  const [form, setForm] = useState(value);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const clientProjects = data.projects.filter((p) => (form.clientId ? p.clientId === form.clientId : true));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.clientId) return;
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
        <SelectInput label="Follow-up Type" options={FOLLOWUP_TYPES} value={form.type} onChange={(e) => set({ type: e.target.value })} />
        <SelectInput label="Communication Method" options={FOLLOWUP_METHODS} value={form.method} onChange={(e) => set({ method: e.target.value })} />
        <TextInput label="Follow-up Date" type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
        <TextInput label="Next Follow-up Date" type="date" value={form.nextDate} onChange={(e) => set({ nextDate: e.target.value })} />
        <SelectInput label="Status" options={FOLLOWUP_STATUSES} value={form.status} onChange={(e) => set({ status: e.target.value })} />
        <TextArea wrapClass="span-2" label="Notes" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
      </FormGrid>
      <div className="d-flex justify-content-end gap-2 pt-3">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          Save follow-up
        </button>
      </div>
    </form>
  );
}

function buildCalendar(offset) {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const year = base.getFullYear();
  const month = base.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    const date = new Date(year, month, i - startOffset + 1);
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    cells.push({ iso, day: date.getDate(), inMonth: date.getMonth() === month });
  }
  const label = date_label(base);
  return { cells, label };
}

function date_label(date) {
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}
