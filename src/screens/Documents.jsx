'use client';

import { useMemo, useState } from 'react';
import { FaCloudUploadAlt, FaDownload, FaFolderOpen, FaPen, FaTrash } from 'react-icons/fa';
import { useStore } from '../context/StoreContext';
import { useUi } from '../context/UiContext';
import DataTable from '../components/ui/DataTable';
import { PageHeader, StatCard } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { FormGrid, SelectInput, TextArea, TextInput } from '../components/ui/Form';
import { clientLabel } from '../services/selectors';
import { downloadCSV, formatDate, todayISO } from '../lib/format';
import { DOCUMENT_CATEGORIES } from '../lib/constants';

const emptyDocument = {
  name: '',
  clientId: '',
  projectId: '',
  category: 'Other Document',
  uploadDate: todayISO(),
  fileType: '',
  fileRef: '',
  fileData: '',
  notes: '',
};

export default function Documents() {
  const { data, create, update, remove } = useStore();
  const { toast, confirm } = useUi();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [clientFilter, setClientFilter] = useState('All');

  const rows = useMemo(
    () =>
      data.documents.map((doc) => ({
        ...doc,
        clientName: doc.clientId ? clientLabel(data.clients.find((c) => c.id === doc.clientId)) : '—',
        projectName: doc.projectId ? data.projects.find((p) => p.id === doc.projectId)?.name || '—' : '—',
      })),
    [data.documents, data.clients, data.projects],
  );

  const filtered = rows.filter(
    (doc) => (categoryFilter === 'All' || doc.category === categoryFilter) && (clientFilter === 'All' || doc.clientId === clientFilter),
  );

  const stats = useMemo(() => {
    const byCategory = {};
    rows.forEach((doc) => {
      byCategory[doc.category] = (byCategory[doc.category] || 0) + 1;
    });
    const top = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];
    return { total: rows.length, linked: rows.filter((r) => r.clientId).length, top: top ? `${top[0]} (${top[1]})` : '—' };
  }, [rows]);

  const handleSubmit = (values) => {
    if (editing) {
      update('documents', editing.id, values);
      toast('success', 'Document updated', values.name);
    } else {
      create('documents', values, {
        activityTitle: 'Document uploaded',
        activityDescription: values.name,
      });
      toast('success', 'Document added', values.name);
    }
    setFormOpen(false);
    setEditing(null);
  };

  const handleDelete = async (doc) => {
    const ok = await confirm({ title: 'Delete document?', message: `${doc.name} will be removed from the register.`, confirmText: 'Delete' });
    if (!ok) return;
    remove('documents', doc.id);
    toast('info', 'Document deleted', doc.name);
  };

  const downloadFile = (doc) => {
    if (doc.fileData) {
      const link = document.createElement('a');
      link.href = doc.fileData;
      link.download = doc.fileRef || doc.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
    toast('info', 'Reference only', 'This file was recorded by reference. Full file storage arrives with the secure backend.');
  };

  const exportCSV = () => {
    downloadCSV(
      `documents-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Document ID', value: (r) => r.id },
        { label: 'Name', value: (r) => r.name },
        { label: 'Client', value: (r) => r.clientName },
        { label: 'Project', value: (r) => r.projectName },
        { label: 'Category', value: (r) => r.category },
        { label: 'Upload Date', value: (r) => r.uploadDate },
        { label: 'File Type', value: (r) => r.fileType },
        { label: 'File Reference', value: (r) => r.fileRef },
        { label: 'Notes', value: (r) => r.notes },
      ],
      filtered,
    );
    toast('success', 'Export ready', 'Document register exported.');
  };

  const columns = [
    { key: 'id', header: 'ID', className: 'id-cell', width: 100 },
    { key: 'name', header: 'Document', render: (row) => <span className="cell-strong">{row.name}</span> },
    { key: 'category', header: 'Category' },
    { key: 'clientName', header: 'Client' },
    { key: 'projectName', header: 'Project' },
    { key: 'uploadDate', header: 'Uploaded', nowrap: true, render: (row) => formatDate(row.uploadDate) },
    { key: 'fileType', header: 'Type', render: (row) => row.fileType || '—' },
    { key: 'fileRef', header: 'File', className: 'id-cell', render: (row) => row.fileRef || '—' },
  ];

  return (
    <>
      <PageHeader
        title="Documents"
        subtitle="Agreements, invoices, designs and client assets linked to records"
        breadcrumb={
          <>
            <span>Eklakshya Business Manager</span>
            <span>/</span>
            <span>Documents</span>
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-outline-soft" onClick={exportCSV}>
              Export CSV
            </button>
            <button type="button" className="btn btn-gold" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <FaCloudUploadAlt /> Add Document
            </button>
          </>
        }
      />

      <div className="grid-cards g-3 mb-3">
        <StatCard label="Documents" value={stats.total} icon={<FaFolderOpen />} />
        <StatCard label="Client-linked" value={stats.linked} foot="Attached to a client record" icon={<FaFolderOpen />} tone="info" />
        <StatCard label="Largest Category" value={stats.top} icon={<FaFolderOpen />} tone="muted" />
      </div>

      <div className="filter-bar">
        <FaFolderOpen style={{ color: 'var(--gold-hover)' }} />
        <div style={{ minWidth: 200 }}>
          <SelectInput
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            options={[{ value: 'All', label: 'All categories' }, ...DOCUMENT_CATEGORIES.map((c) => ({ value: c, label: c }))]}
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
        searchText={(row) => `${row.id} ${row.name} ${row.category} ${row.clientName} ${row.projectName} ${row.fileRef}`}
        searchPlaceholder="Search documents…"
        pageSize={10}
        initialSort={{ key: 'uploadDate', dir: 'desc' }}
        onExport={exportCSV}
        actions={(row) => (
          <>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Download" onClick={() => downloadFile(row)}>
              <FaDownload />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-icon btn-quiet"
              title="Edit document"
              onClick={() => {
                setEditing(row);
                setFormOpen(true);
              }}
            >
              <FaPen />
            </button>
            <button type="button" className="btn btn-sm btn-icon btn-quiet" title="Delete document" onClick={() => handleDelete(row)}>
              <FaTrash style={{ color: 'var(--danger)' }} />
            </button>
          </>
        )}
        emptyState={{
          icon: <FaFolderOpen />,
          title: 'No documents registered',
          message: 'Attach agreements, invoices and design files to the right client or project.',
          action: (
            <button type="button" className="btn btn-gold" onClick={() => setFormOpen(true)}>
              <FaCloudUploadAlt /> Add Document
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
        title={editing ? `Edit ${editing.name}` : 'Add Document'}
        size="wide"
        footer={null}
      >
        <DocumentForm
          value={editing || emptyDocument}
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

function DocumentForm({ value, onSubmit, onCancel }) {
  const { data } = useStore();
  const [form, setForm] = useState(value);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const clientProjects = data.projects.filter((p) => (form.clientId ? p.clientId === form.clientId : true));

  const onFile = (file) => {
    const extension = file.name.split('.').pop();
    if (file.size > 900000) {
      set({ fileRef: file.name, fileType: (extension || '').toUpperCase(), fileData: '' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set({ fileRef: file.name, fileType: (extension || '').toUpperCase(), fileData: String(reader.result) });
    reader.readAsDataURL(file);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.name.trim()) return;
        onSubmit(form);
      }}
    >
      <FormGrid cols={2}>
        <TextInput wrapClass="span-2" label="Document Name" required value={form.name} onChange={(e) => set({ name: e.target.value })} />
        <SelectInput
          label="Client"
          options={data.clients.map((c) => ({ value: c.id, label: c.company || c.name }))}
          placeholder="Optional"
          value={form.clientId}
          onChange={(e) => set({ clientId: e.target.value, projectId: '' })}
        />
        <SelectInput
          label="Project"
          options={clientProjects.map((p) => ({ value: p.id, label: p.name }))}
          placeholder="Optional"
          value={form.projectId}
          onChange={(e) => set({ projectId: e.target.value })}
        />
        <SelectInput label="Document Category" options={DOCUMENT_CATEGORIES} value={form.category} onChange={(e) => set({ category: e.target.value })} />
        <TextInput label="Upload Date" type="date" value={form.uploadDate} onChange={(e) => set({ uploadDate: e.target.value })} />
        <div className="span-2">
          <label className="form-label">File</label>
          <label className="bm-input" style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', height: 40 }}>
            <FaCloudUploadAlt style={{ color: 'var(--gold-hover)' }} />
            <span style={{ fontSize: 13, color: form.fileRef ? 'var(--text)' : 'var(--muted-2)' }}>
              {form.fileRef || 'Choose a file (small files are stored locally)'}
            </span>
            <input
              type="file"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFile(file);
              }}
            />
          </label>
          <div className="form-hint">
            Files up to ~900 KB are kept in local storage for preview and download. Larger files are referenced by name until
            secure server storage is connected.
          </div>
        </div>
        <TextArea wrapClass="span-2" label="Notes" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
      </FormGrid>
      <div className="d-flex justify-content-end gap-2 pt-3">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          Save document
        </button>
      </div>
    </form>
  );
}
