'use client';

import { useEffect, useMemo, useState } from 'react';
import { FaCheckCircle, FaFileInvoiceDollar } from 'react-icons/fa';
import { FormGrid, FormSection, SelectInput, TextArea, TextInput } from '../ui/Form';
import LineItems from './LineItems';
import { QUOTATION_STATUSES } from '../../lib/constants';
import { todayISO } from '../../lib/format';
import { useStore } from '../../context/StoreContext';

export default function QuotationForm({ quotation, onSubmit, onCancel }) {
  const { data, settings } = useStore();

  const [form, setForm] = useState({
    clientId: '',
    projectId: '',
    issueDate: todayISO(),
    validityDate: '',
    status: 'Draft',
    items: [],
    paymentTerms: settings.app.defaultPaymentTerms,
    termsAndConditions:
      'Quotation is valid for 30 days from the issue date. Development begins on confirmed advance payment. Revisions beyond two rounds are chargeable. Content and assets are supplied by the client.',
    notes: '',
    revision: 1,
  });

  useEffect(() => {
    if (quotation) {
      setForm({
        clientId: quotation.clientId || '',
        projectId: quotation.projectId || '',
        issueDate: quotation.issueDate || todayISO(),
        validityDate: quotation.validityDate || '',
        status: quotation.status || 'Draft',
        items: (quotation.items || []).map((i) => ({ ...i })),
        paymentTerms: quotation.paymentTerms || settings.app.defaultPaymentTerms,
        termsAndConditions: quotation.termsAndConditions || '',
        notes: quotation.notes || '',
        revision: quotation.revision || 1,
      });
    }
  }, [quotation, settings]);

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
      <FormSection title="Quotation Details" description="Client, validity and commercial terms" icon={<FaFileInvoiceDollar />}>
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
          <SelectInput label="Status" options={QUOTATION_STATUSES} value={form.status} onChange={(e) => set({ status: e.target.value })} />
          <TextInput label="Issue Date" type="date" value={form.issueDate} onChange={(e) => set({ issueDate: e.target.value })} />
          <TextInput label="Validity Date" type="date" value={form.validityDate} onChange={(e) => set({ validityDate: e.target.value })} />
          <TextInput label="Revision" type="number" min="1" value={form.revision} onChange={(e) => set({ revision: Number(e.target.value) || 1 })} />
          <TextArea wrapClass="span-2" label="Payment Terms" value={form.paymentTerms} onChange={(e) => set({ paymentTerms: e.target.value })} />
          <TextArea wrapClass="span-2" label="Terms & Conditions" value={form.termsAndConditions} onChange={(e) => set({ termsAndConditions: e.target.value })} />
          <TextInput label="Notes" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        </FormGrid>
      </FormSection>

      <FormSection title="Pricing" description="Itemised services with tax">
        <LineItems items={form.items} onChange={(items) => set({ items })} taxLabel={settings.app.taxLabel} />
      </FormSection>

      <div className="d-flex justify-content-end gap-2 pt-2">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          <FaCheckCircle /> Save quotation
        </button>
      </div>
    </form>
  );
}
