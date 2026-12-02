'use client';

import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { FaCheckCircle, FaClipboardList, FaProjectDiagram, FaRupeeSign } from 'react-icons/fa';
import { FormGrid, FormSection, SelectInput, TextArea, TextInput, Checkbox } from '../ui/Form';
import { PROJECT_PRIORITIES, PROJECT_STATUSES } from '../../lib/constants';
import { todayISO } from '../../lib/format';
import { useStore } from '../../context/StoreContext';

const empty = {
  clientId: '',
  name: '',
  serviceCategory: '',
  description: '',
  scope: '',
  priority: 'Medium',
  startDate: todayISO(),
  expectedDeliveryDate: '',
  actualDeliveryDate: '',
  quotedAmount: '',
  agreedAmount: '',
  discount: '',
  additionalCharges: '',
  taxApplicable: true,
  taxPercent: 18,
  paymentTerms: '',
  status: 'New',
  progress: 0,
  remarks: '',
  clientRequirements: '',
  referenceDocuments: '',
};

export default function ProjectForm({ project, defaultClientId, onSubmit, onCancel }) {
  const { data, settings } = useStore();

  const defaults = useMemo(() => {
    if (!project) {
      return {
        ...empty,
        clientId: defaultClientId || '',
        paymentTerms: settings.app.defaultPaymentTerms,
        taxPercent: settings.app.defaultTaxPercent,
      };
    }
    return {
      ...empty,
      ...project,
      quotedAmount: project.quotedAmount ?? '',
      agreedAmount: project.agreedAmount ?? '',
      discount: project.discount ?? '',
      additionalCharges: project.additionalCharges ?? '',
      taxPercent: project.taxPercent ?? settings.app.defaultTaxPercent,
      paymentTerms: project.paymentTerms || settings.app.defaultPaymentTerms,
    };
  }, [project, defaultClientId, settings]);

  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm({ defaultValues: defaults, mode: 'onBlur' });

  useEffect(() => {
    reset(defaults);
  }, [defaults, reset]);

  const quoted = Number(watch('quotedAmount')) || 0;
  const agreed = Number(watch('agreedAmount')) || 0;
  const discount = Number(watch('discount')) || 0;
  const additional = Number(watch('additionalCharges')) || 0;
  const taxApplicable = watch('taxApplicable');
  const taxPercent = Number(watch('taxPercent')) || 0;
  const base = agreed || quoted;
  const taxable = Math.max(0, base - discount) + additional;
  const tax = taxApplicable ? (taxable * taxPercent) / 100 : 0;
  const total = taxable + tax;

  const categories = settings.serviceCategories || [];

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormSection title="Section A — Project Details" description="Scope, service and timeline" icon={<FaProjectDiagram />}>
        <FormGrid cols={3}>
          <TextInput label="Project ID" value={project?.id || 'Auto generated on save'} readOnly disabled hint="Generated automatically, e.g. PR-0001" />
          <SelectInput
            label="Client"
            required
            options={data.clients.map((c) => ({ value: c.id, label: `${c.company || c.name} (${c.id})` }))}
            placeholder="Select client"
            error={errors.clientId?.message}
            {...register('clientId', { required: 'Select a client' })}
          />
          <SelectInput
            label="Service Category"
            required
            options={categories}
            placeholder="Select service"
            error={errors.serviceCategory?.message}
            {...register('serviceCategory', { required: 'Select a service category' })}
          />
          <TextInput
            label="Project Name"
            required
            wrapClass="span-2"
            placeholder="e.g. Mehta Textiles B2B Catalogue Website"
            error={errors.name?.message}
            {...register('name', { required: 'Project name is required' })}
          />
          <SelectInput label="Priority" options={PROJECT_PRIORITIES} {...register('priority')} />
          <TextInput label="Start Date" type="date" {...register('startDate')} />
          <TextInput label="Expected Delivery Date" type="date" {...register('expectedDeliveryDate')} />
          <TextInput label="Actual Delivery Date" type="date" {...register('actualDeliveryDate')} />
          <TextArea wrapClass="span-2" label="Project Description" placeholder="Short summary of the engagement" {...register('description')} />
          <TextArea wrapClass="span-2" label="Project Scope" placeholder="Deliverables, modules, pages, integrations" {...register('scope')} />
        </FormGrid>
      </FormSection>

      <FormSection title="Section B — Project Financials" description="Quotation, agreed value and tax" icon={<FaRupeeSign />}>
        <FormGrid cols={3}>
          <TextInput label="Quoted Amount" type="number" min="0" placeholder="0" {...register('quotedAmount')} />
          <TextInput label="Final Agreed Amount" type="number" min="0" placeholder="0" {...register('agreedAmount')} />
          <TextInput label="Discount" type="number" min="0" placeholder="0" {...register('discount')} />
          <TextInput label="Additional Charges" type="number" min="0" placeholder="0" {...register('additionalCharges')} />
          <div>
            <label className="form-label">Total Project Amount</label>
            <div className="bm-input" style={{ background: 'var(--gold-soft-2)', borderColor: '#ecdcb0', fontWeight: 700 }}>
              ₹ {total.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </div>
            <div className="form-hint">Auto-calculated from the agreed value, discount, extras and tax.</div>
          </div>
          <div className="d-flex align-items-end">
            <Checkbox
              label="GST applicable"
              checked={!!watch('taxApplicable')}
              onChange={(e) => register('taxApplicable').onChange(e)}
            />
          </div>
          <TextInput label="Tax / GST (%)" type="number" min="0" max="100" {...register('taxPercent')} disabled={!taxApplicable} />
          <TextInput wrapClass="span-2" label="Payment Terms" placeholder="50% advance, 50% on delivery" {...register('paymentTerms')} />
        </FormGrid>
      </FormSection>

      <FormSection title="Section C — Project Management" description="Status, progress and internal notes" icon={<FaClipboardList />}>
        <FormGrid cols={3}>
          <SelectInput label="Project Status" options={PROJECT_STATUSES} error={errors.status?.message} {...register('status')} />
          <TextInput
            label="Progress Percentage"
            type="number"
            min="0"
            max="100"
            {...register('progress', { setValueAs: (v) => (v === '' ? 0 : Number(v) || 0) })}
          />
          <TextInput wrapClass="span-2" label="Internal Remarks" placeholder="Internal notes for the team" {...register('remarks')} />
          <TextInput wrapClass="span-2" label="Client Requirements" placeholder="Requirements captured from the client" {...register('clientRequirements')} />
          <TextInput label="Reference Documents" placeholder="File names or links" {...register('referenceDocuments')} />
        </FormGrid>
      </FormSection>

      <div className="d-flex justify-content-end gap-2 pt-2">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          <FaCheckCircle /> {project ? 'Update project' : 'Create project'}
        </button>
      </div>
    </form>
  );
}
