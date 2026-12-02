'use client';

import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { FaCheckCircle, FaWallet } from 'react-icons/fa';
import { FormGrid, FormSection, SelectInput, TextArea, TextInput } from '../ui/Form';
import { PAYMENT_MODES, PAYMENT_STATUSES, PAYMENT_TYPES } from '../../lib/constants';
import { todayISO } from '../../lib/format';
import { useStore } from '../../context/StoreContext';
import { clientLabel, computeProjectTotal } from '../../services/selectors';

const empty = {
  clientId: '',
  projectId: '',
  amount: '',
  type: 'Advance',
  date: todayISO(),
  mode: 'UPI',
  transactionId: '',
  referenceNumber: '',
  invoiceId: '',
  status: 'Success',
  notes: '',
};

export default function PaymentForm({ payment, defaultClientId, defaultProjectId, onSubmit, onCancel }) {
  const { data } = useStore();

  const defaults = useMemo(() => {
    if (!payment) return { ...empty, clientId: defaultClientId || '', projectId: defaultProjectId || '' };
    return { ...empty, ...payment, amount: payment.amount ?? '' };
  }, [payment, defaultClientId, defaultProjectId]);

  const { register, handleSubmit, watch, reset, setValue, formState: { errors } } = useForm({ defaultValues: defaults, mode: 'onBlur' });

  useEffect(() => {
    reset(defaults);
  }, [defaults, reset]);

  const clientId = watch('clientId');
  const projectId = watch('projectId');

  const clientProjects = useMemo(
    () => data.projects.filter((p) => (clientId ? p.clientId === clientId : true)),
    [data.projects, clientId],
  );

  const selectedProject = data.projects.find((p) => p.id === projectId);
  const invoices = data.invoices.filter((i) => !projectId || i.projectId === projectId);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormSection title="Payment Details" description="Every transaction is recorded separately" icon={<FaWallet />}>
        <FormGrid cols={2}>
          <SelectInput
            label="Client"
            required
            options={data.clients.map((c) => ({ value: c.id, label: `${c.company || c.name} (${c.id})` }))}
            placeholder="Select client"
            error={errors.clientId?.message}
            {...register('clientId', { required: 'Select a client' })}
          />
          <SelectInput
            label="Related Project"
            required
            options={clientProjects.map((p) => ({ value: p.id, label: `${p.name} (${p.id})` }))}
            placeholder="Select project"
            error={errors.projectId?.message}
            {...register('projectId', { required: 'Select a project' })}
          />
          <div>
            <label className="form-label">Total Project Amount</label>
            <div className="bm-input" style={{ background: 'var(--surface-alt)' }}>
              {selectedProject ? `₹ ${computeProjectTotal(selectedProject).total.toLocaleString('en-IN')}` : 'Select a project'}
            </div>
            <div className="form-hint">Reference only — pending is calculated from all transactions.</div>
          </div>
          <TextInput
            label="Payment Amount"
            required
            type="number"
            min="0"
            placeholder="0"
            error={errors.amount?.message}
            {...register('amount', {
              required: 'Amount is required',
              setValueAs: (v) => (v === '' ? '' : Number(v) || 0),
              min: { value: 1, message: 'Enter a positive amount' },
            })}
          />
          <SelectInput label="Payment Type" options={PAYMENT_TYPES} {...register('type')} />
          <SelectInput label="Payment Mode" options={PAYMENT_MODES} {...register('mode')} />
          <TextInput label="Payment Date" type="date" {...register('date')} />
          <SelectInput label="Transaction Status" options={PAYMENT_STATUSES} {...register('status')} />
          <TextInput label="Transaction ID / UTR" placeholder="UTR or reference from bank" {...register('transactionId')} />
          <TextInput label="Reference Number" placeholder="Your internal reference" {...register('referenceNumber')} />
          <SelectInput
            label="Link to Invoice"
            options={invoices.map((i) => ({ value: i.id, label: i.invoiceId }))}
            placeholder="Not linked"
            onChange={(e) => setValue('invoiceId', e.target.value)}
            value={watch('invoiceId') || ''}
          />
          <TextArea wrapClass="span-2" label="Notes" placeholder="Anything worth remembering about this transaction" {...register('notes')} />
        </FormGrid>
      </FormSection>

      <div className="d-flex justify-content-end gap-2 pt-2">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold">
          <FaCheckCircle /> {payment ? 'Update payment' : 'Record payment'}
        </button>
      </div>
    </form>
  );
}
