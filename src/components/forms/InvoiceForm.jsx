'use client';

import { useEffect, useMemo, useState } from 'react';
import { FaCheckCircle, FaReceipt } from 'react-icons/fa';
import { FormGrid, FormSection, SelectInput, TextArea, TextInput } from '../ui/Form';
import LineItems from './LineItems';
import { INVOICE_STATUSES } from '../../lib/constants';
import { addDaysISO, todayISO } from '../../lib/format';
import { useStore } from '../../context/StoreContext';

export default function InvoiceForm({ invoice, onSubmit, onCancel }) {
  const { data, settings } = useStore();

  const [form, setForm] = useState({
    clientId: '',
    projectId: '',
    issueDate: todayISO(),
    dueDate: addDaysISO(15),
    status: 'Unpaid',
    items: [],
    notes: '',
    termsAndConditions: settings.app.defaultPaymentTerms,
  });

  useEffect(() => {
    if (invoice) {
      setForm({
        clientId: invoice.clientId || '',
        projectId: invoice.projectId || '',
        issueDate: invoice.issueDate || todayISO(),
        dueDate: invoice.dueDate || '',
        status: invoice.status || 'Unpaid',
        items: (invoice.items || []).map((i) => ({ ...i })),
        notes: invoice.notes || '',
        termsAndConditions: invoice.termsAndConditions || '',
      });
    }
  }, [invoice, settings]);

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const clientProjects = useMemo(
    () => data.projects.filter((p) => (form.clientId ? p.clientId === form.clientId : true)),
    [data.projects, form.clientId],
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.clientId) return;
        onSubmit({
          ...form,
          items: form.items.map((i) => ({
            ...i,
            qty: Number(i.qty) || 0,
            unitPrice: Number(i.unitPrice) || 0,
            discount: Number(i.discount) || 0,
            gst: Number(i.gst) || 0,
          })),
        });
      }}
    >
      <FormSection title="Invoice Details" description="Billing reference and due date" icon={<FaReceipt />}>
        <FormGrid cols={3}>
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
          <SelectInput label="Status" options={INVOICE_STATUSES} value={form.status} onChange={(e) => set({ status: e.target.value })} />
          <TextInput label="Invoice Date" type="date" value={form.issueDate} onChange={(e) => set({ issueDate: e.target.value })} />
          <TextInput label="Due Date" type="date" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
          <TextInput label="Notes" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
          <TextArea wrapClass="span-3" label="Payment Terms" value={form.termsAndConditions} onChange={(e) => set({ termsAndConditions: e.target.value })} />
        </FormGrid>
      </FormSection>

      <FormSection title="Billing Items" description="What is being billed">
        <LineItems items={form.items} onChange={(items) => set({ items })} taxLabel={settings.app.taxLabel} />
      </FormSection>

      <div className="d-flex justify-content-end gap-2 pt-2">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          <FaCheckCircle /> Save invoice
        </button>
      </div>
    </form>
  );
}
