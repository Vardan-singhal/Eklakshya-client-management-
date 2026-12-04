'use client';
import { useRef, useState } from 'react';
import { FormGrid, FormSection, TextInput, TextArea, SelectInput, Checkbox } from '../ui/Form';
import { Modal } from '../ui/Modal';
import ClientForm from './ClientForm';
import { useStore } from '../../context/StoreContext';
import { useUi } from '../../context/UiContext';
import {
  quotationTypeForService,
  CHARGE_MODES,
  newQuotation,
  clientSnapshot,
  calculateQuotation,
  validateQuotation,
  money,
  pricingNote,
} from '../../lib/quotations/model.mjs';
import { quotationApi } from '../../lib/quotations/api.mjs';

const labels = {
  scope: 'Scope of Work',
  deliverables: 'Deliverables',
  revisions: 'Revisions',
  responsibilities: 'Client Responsibilities',
  paymentTerms: 'Payment Terms',
  timeline: 'Estimated Delivery Timeline',
  notes: 'Important Notes',
  acceptance: 'Acceptance & Confirmation',
  packageIncludes: 'Package Includes (one bullet per line)',
  productUploading: 'Product Uploading Note',
  seoTerms: 'SEO Terms',
  hostingNote: 'Domain & Hosting Important Note',
  maintenanceIncludes: 'Maintenance Includes',
  maintenanceExclusions: 'Maintenance Exclusions',
  revisionTerms: 'Revision Terms',
};
export default function QuotationForm({ quotation, onSubmit, onCancel }) {
  const { data, settings, reload } = useStore(),
    { toast, confirm } = useUi();
  const [form, setForm] = useState(() => (quotation ? structuredClone(quotation) : newQuotation()));
  const [query, setQuery] = useState(''),
    [extraClients, setExtraClients] = useState([]),
    [clientOpen, setClientOpen] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const submission = useRef(false),
    errorRef = useRef(null);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const price = (patch) =>
    setForm((prev) => ({ ...prev, pricingDetails: { ...prev.pricingDetails, ...patch } }));
  const p = form.pricingDetails,
    totals = calculateQuotation(form);
  const selectedService = form.serviceCategory || newQuotation(form.quotationType).serviceCategory;
  const serviceOptions = [
    ...new Set([
      ...(settings.serviceCategories || []),
      'Website Development',
      'Catalogue Designing',
      selectedService,
    ]),
  ];
  const clients = [
    ...data.clients,
    ...extraClients.filter((c) => !data.clients.some((row) => row.id === c.id)),
  ];
  const matches = clients.filter(
    (c) =>
      c.id === form.clientId ||
      `${c.name} ${c.company} ${c.email} ${c.phone}`.toLowerCase().includes(query.toLowerCase()),
  );
  const input = (label, value, onChange, props = {}) => (
    <TextInput
      label={label}
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      {...props}
    />
  );
  const numeric = (label, value, onChange, props = {}) =>
    input(label, value, (v) => onChange(v === '' && props.allowEmpty ? '' : Number(v)), {
      type: 'number',
      min: 0,
      step: '0.01',
      ...Object.fromEntries(Object.entries(props).filter(([key]) => key !== 'allowEmpty')),
    });
  const select = (label, value, options, onChange, props = {}) => (
    <SelectInput
      label={label}
      aria-label={label}
      options={options}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      {...props}
    />
  );
  const area = (label, value, onChange, rows = 4) => (
    <TextArea
      label={label}
      aria-label={label}
      value={value}
      rows={rows}
      onChange={(e) => onChange(e.target.value)}
    />
  );
  const patchRow = (key, index, patch) =>
    price({ [key]: p[key].map((row, i) => (i === index ? { ...row, ...patch } : row)) });
  const changeService = async (serviceCategory) => {
    if (serviceCategory === selectedService) return;
    const type = quotationTypeForService(serviceCategory);
    if (
      !(await confirm({
        title: 'Change quotation service?',
        message: 'Pricing and document sections will reset for the selected service.',
        confirmText: 'Change service',
      }))
    )
      return;
    const defaults = newQuotation(type, serviceCategory);
    set({
      quotationType: type,
      serviceCategory,
      pricingDetails: defaults.pricingDetails,
      sections: defaults.sections,
      paymentSchedule: defaults.paymentSchedule,
    });
  };
  const submit = async (e) => {
    e.preventDefault();
    if (submission.current) return;
    setError('');
    try {
      validateQuotation(form);
      submission.current = true;
      setBusy(true);
      await onSubmit({ ...form, expectedRevision: quotation?.revision });
    } catch (err) {
      setError(err.message);
      requestAnimationFrame(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    } finally {
      submission.current = false;
      setBusy(false);
    }
  };
  const addClient = async (values) => {
    try {
      const result = await quotationApi('/clients', { method: 'POST', body: JSON.stringify(values) });
      setExtraClients((prev) => [...prev, result.client]);
      set({ clientId: result.client.id, clientSnapshot: clientSnapshot(result.client) });
      setClientOpen(false);
      reload();
      toast('success', result.existing ? 'Existing client selected' : 'Client created', result.client.name);
    } catch (err) {
      toast('error', 'Unable to add client', err.message);
    }
  };
  return (
    <>
      <form onSubmit={submit} className="quotation-form">
        {error && (
          <div className="alert alert-danger" role="alert" ref={errorRef}>
            {error}
          </div>
        )}
        <fieldset disabled={busy}>
          <FormSection
            title="Quotation service"
            description="Choose any service configured in CRM Settings. Website and catalogue services use their dedicated templates."
            collapsible={false}
          >
            <label className="d-block">
              Service to quote for
              <select
                className="bm-select mt-2"
                value={selectedService}
                onChange={(e) => changeService(e.target.value)}
              >
                {serviceOptions.map((service) => (
                  <option
                    key={service}
                    value={service}
                    disabled={Boolean(
                      quotation &&
                      !quotation.legacy &&
                      quotationTypeForService(service) !== form.quotationType,
                    )}
                  >
                    {service}
                  </option>
                ))}
              </select>
            </label>
            <p className="form-hint mt-2">
              {form.quotationType === 'catalogue'
                ? 'Per-page pricing, scenarios and actual-page billing.'
                : form.quotationType === 'website'
                  ? 'Website package, recurring services and payment stages.'
                  : 'Itemised services, included or paid charges, tax and payment stages.'}{' '}
              Add custom services in Settings.
            </p>
          </FormSection>
          <FormSection
            title="Client details"
            description="Edits here change only this quotation's snapshot, leaving the original client unchanged."
          >
            <FormGrid cols={2}>
              {input('Search existing clients', query, setQuery, {
                placeholder: 'Name, company, email or phone',
              })}
              {select(
                'Existing client',
                form.clientId,
                matches.map((c) => ({
                  value: c.id,
                  label: `${c.name}${c.company ? ` - ${c.company}` : ''}`,
                })),
                (id) =>
                  set({ clientId: id, clientSnapshot: clientSnapshot(clients.find((c) => c.id === id)) }),
                { placeholder: 'Select client' },
              )}
            </FormGrid>
            <button
              type="button"
              className="btn btn-sm btn-outline-soft my-3"
              onClick={() => setClientOpen(true)}
            >
              Add a client
            </button>
            <FormGrid cols={2}>
              {Object.entries({
                name: 'Client Name',
                company: 'Company Name',
                email: 'Email Address',
                whatsapp: 'WhatsApp Number',
                address: 'Billing Address',
                gstin: 'GSTIN (optional)',
              }).map(([key, label]) => (
                <div key={key}>
                  {input(
                    label,
                    form.clientSnapshot[key],
                    (value) => set({ clientSnapshot: { ...form.clientSnapshot, [key]: value } }),
                    { type: key === 'email' ? 'email' : 'text' },
                  )}
                </div>
              ))}
            </FormGrid>
          </FormSection>
          <FormSection
            title="Quotation details"
            description={
              quotation?.legacy
                ? 'Saving upgrades this legacy quotation and assigns a secure number.'
                : 'The server assigns the next unique number when saved.'
            }
          >
            <FormGrid cols={3}>
              {input(
                'Quotation Number',
                quotation?.quotationNumber ||
                  `EKS/${form.quotationType === 'catalogue' ? 'CAT' : form.quotationType === 'website' ? 'WEB' : 'SRV'}/${form.quotationDate.slice(5, 7)}/… (assigned on save)`,
                () => {},
                { readOnly: true },
              )}
              {input('Quotation Date', form.quotationDate, (quotationDate) => set({ quotationDate }), {
                type: 'date',
              })}
              {input('Valid Until', form.validUntil, (validUntil) => set({ validUntil }), {
                type: 'date',
                min: form.quotationDate,
              })}
              {input('Prepared By', form.preparedBy, (preparedBy) => set({ preparedBy }))}
              {input('Company', form.company, (company) => set({ company }))}
              {numeric('Tax percentage', form.taxPercent, (taxPercent) => set({ taxPercent }), { max: 100 })}
            </FormGrid>
          </FormSection>
          {form.quotationType === 'catalogue' ? (
            <FormSection
              title="Digital Catalogue Designing Package"
              description="The quotation estimate and actual-page billing remain separate."
            >
              <FormGrid cols={3}>
                {numeric('Price per page', p.pricePerPage, (pricePerPage) => price({ pricePerPage }))}
                {numeric('Estimated pages', p.estimatedPages, (estimatedPages) => price({ estimatedPages }), {
                  min: 1,
                  step: 1,
                })}
                {select(
                  'Discount type',
                  p.discountType,
                  [
                    { value: 'percentage', label: 'Percentage' },
                    { value: 'fixed', label: 'Fixed amount' },
                  ],
                  (discountType) => price({ discountType }),
                )}
                {numeric('Discount value', p.discountValue, (discountValue) => price({ discountValue }), {
                  max: p.discountType === 'percentage' ? 100 : undefined,
                })}
                {numeric('Additional charges', p.additionalCharges, (additionalCharges) =>
                  price({ additionalCharges }),
                )}
                {numeric(
                  'Actual completed pages (optional)',
                  p.actualPages,
                  (actualPages) => price({ actualPages }),
                  { min: 1, step: 1, allowEmpty: true },
                )}
              </FormGrid>
              {area('Optional pricing note', p.pricingNote, (pricingNote) => price({ pricingNote }), 2)}
              <p className="quotation-note">{pricingNote(form)}</p>
              <h4 className="my-3">Illustrative page-wise pricing</h4>
              <div className="quotation-scenarios">
                {p.scenarios.map((count, i) => (
                  <div key={i}>
                    {numeric(
                      `Scenario ${i + 1} pages`,
                      count,
                      (value) => price({ scenarios: p.scenarios.map((v, j) => (j === i ? value : v)) }),
                      { min: 1, step: 1 },
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-quiet"
                      onClick={() => price({ scenarios: p.scenarios.filter((_, j) => j !== i) })}
                    >
                      Remove scenario {i + 1}
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline-soft my-3"
                disabled={p.scenarios.length >= 20}
                onClick={() => price({ scenarios: [...p.scenarios, p.estimatedPages] })}
              >
                Add page scenario
              </button>
              <div className="table-wrap">
                <table className="bm-table">
                  <thead>
                    <tr>
                      <th>Pages</th>
                      <th>Subtotal</th>
                      <th>Discount</th>
                      <th>Total incl. extras & tax</th>
                    </tr>
                  </thead>
                  <tbody>
                    {totals.scenarios.map((row, i) => (
                      <tr key={i}>
                        <td>{row.pages}</td>
                        <td>{money(row.subtotal)}</td>
                        <td>{money(row.discount)}</td>
                        <td>{money(row.grandTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totals.finalBilling && (
                <div className="quotation-total mt-3">
                  <span>Actual-page final billing ({p.actualPages} pages)</span>
                  <strong>{money(totals.finalBilling.grandTotal)}</strong>
                </div>
              )}
            </FormSection>
          ) : (
            <>
              <FormSection
                title={
                  form.quotationType === 'website'
                    ? 'Website Development Package'
                    : `${selectedService} Package`
                }
                description="Included items do not increase the package cost."
              >
                {p.services.map((row, i) => (
                  <div className="quotation-service-row" key={i}>
                    {input(`Service ${i + 1} description`, row.description, (description) =>
                      patchRow('services', i, { description }),
                    )}
                    {select(`Service ${i + 1} status`, row.mode, ['Paid', 'Included'], (mode) =>
                      patchRow('services', i, { mode }),
                    )}
                    {numeric(
                      `Service ${i + 1} amount`,
                      row.amount,
                      (amount) => patchRow('services', i, { amount }),
                      { disabled: row.mode === 'Included' },
                    )}
                    <button
                      type="button"
                      className="btn btn-outline-soft"
                      onClick={() => price({ services: p.services.filter((_, j) => j !== i) })}
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-soft"
                  onClick={() =>
                    price({ services: [...p.services, { description: '', amount: 0, mode: 'Paid' }] })
                  }
                >
                  Add service
                </button>
              </FormSection>
              {form.quotationType === 'website' && (
                <>
                  <FormSection title="SEO Services (Separate Charges)">
                    <FormGrid cols={3}>
                      {select('SEO status', p.seo.mode, ['Optional', 'Included', 'Not Applicable'], (mode) =>
                        price({ seo: { ...p.seo, mode, addToDevelopment: false } }),
                      )}
                      {numeric('SEO charges per billing period', p.seo.monthlyCharges, (monthlyCharges) =>
                        price({ seo: { ...p.seo, monthlyCharges } }),
                      )}
                      {input('SEO billing frequency', p.seo.frequency, (frequency) =>
                        price({ seo: { ...p.seo, frequency } }),
                      )}
                    </FormGrid>
                    <Checkbox
                      label="Add the first SEO billing period to this quotation's development cost"
                      disabled={p.seo.mode === 'Not Applicable'}
                      checked={p.seo.addToDevelopment}
                      onChange={(e) => price({ seo: { ...p.seo, addToDevelopment: e.target.checked } })}
                    />
                    <p className="form-hint">
                      Later billing periods stay separate. For SEO included at no charge, enter 0.
                    </p>
                  </FormSection>
                  <FormSection
                    title="Domain & Server / Hosting Charges"
                    description="Extra charges are added to the payable total. Included and separately quoted charges are excluded."
                  >
                    {p.infrastructure.map((row, i) => (
                      <div key={i} className="quotation-infra-row">
                        {input(`Charge ${i + 1} description`, row.description, (description) =>
                          patchRow('infrastructure', i, { description }),
                        )}
                        {select(`${row.description} status`, row.mode, CHARGE_MODES, (mode) =>
                          patchRow('infrastructure', i, { mode }),
                        )}
                        {numeric(
                          `${row.description} amount`,
                          row.amount,
                          (amount) => patchRow('infrastructure', i, { amount }),
                          { disabled: row.mode !== 'Extra' },
                        )}
                        {input(`${row.description} pricing note`, row.note, (note) =>
                          patchRow('infrastructure', i, { note }),
                        )}
                      </div>
                    ))}
                  </FormSection>
                  <FormSection title="Website Maintenance & Revisions">
                    <FormGrid cols={3}>
                      {select('First-year maintenance', p.maintenance.firstYear, CHARGE_MODES, (firstYear) =>
                        price({ maintenance: { ...p.maintenance, firstYear } }),
                      )}
                      {numeric(
                        'First-year maintenance amount',
                        p.maintenance.firstYearAmount,
                        (firstYearAmount) => price({ maintenance: { ...p.maintenance, firstYearAmount } }),
                        { disabled: p.maintenance.firstYear !== 'Extra' },
                      )}
                      {numeric(
                        'Second-year onwards charges',
                        p.maintenance.subsequentAmount,
                        (subsequentAmount) => price({ maintenance: { ...p.maintenance, subsequentAmount } }),
                      )}
                      {input('Maintenance billing frequency', p.maintenance.frequency, (frequency) =>
                        price({ maintenance: { ...p.maintenance, frequency } }),
                      )}
                      {numeric(
                        'Included revision rounds',
                        p.revisionCount,
                        (revisionCount) => price({ revisionCount }),
                        { step: 1, max: 100 },
                      )}
                    </FormGrid>
                  </FormSection>
                </>
              )}
              <FormSection
                title="Payment Schedule"
                description={`Allocate the package cost of ${money(totals.developmentCost)}. Any extras and tax are additional.`}
              >
                {form.paymentSchedule.map((stage, i) => {
                  const patch = (value) =>
                    set({
                      paymentSchedule: form.paymentSchedule.map((r, j) => (j === i ? { ...r, ...value } : r)),
                    });
                  return (
                    <div key={i} className="quotation-service-row">
                      {input(`Payment stage ${i + 1}`, stage.label, (label) => patch({ label }))}
                      {select(
                        `Stage ${i + 1} allocation type`,
                        stage.mode,
                        [
                          { value: 'percentage', label: 'Percentage' },
                          { value: 'fixed', label: 'Fixed amount' },
                        ],
                        (mode) => patch({ mode }),
                      )}
                      {numeric(`Stage ${i + 1} allocation`, stage.value, (value) => patch({ value }))}
                      <button
                        type="button"
                        className="btn btn-outline-soft"
                        onClick={() =>
                          set({ paymentSchedule: form.paymentSchedule.filter((_, j) => j !== i) })
                        }
                      >
                        Remove
                      </button>
                      <span className="form-hint">
                        Calculated: {money(totals.paymentSchedule[i]?.amount)}
                      </span>
                    </div>
                  );
                })}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-soft my-2"
                  onClick={() =>
                    set({
                      paymentSchedule: [...form.paymentSchedule, { label: '', mode: 'fixed', value: 0 }],
                    })
                  }
                >
                  Add payment stage
                </button>
                <Checkbox
                  label="Custom payment schedule (allow a different allocated total)"
                  checked={form.customPaymentSchedule}
                  onChange={(e) => set({ customPaymentSchedule: e.target.checked })}
                />
                <p
                  className={
                    Math.abs(totals.paymentAllocated - totals.developmentCost) > 0.009 &&
                    !form.customPaymentSchedule
                      ? 'form-error'
                      : 'form-hint'
                  }
                >
                  Allocated {money(totals.paymentAllocated)} of {money(totals.developmentCost)}
                </p>
              </FormSection>
            </>
          )}
          <FormSection
            title="Document sections"
            description="Reference-based text is editable. Prices and summaries are generated automatically."
          >
            <FormGrid cols={2}>
              {Object.entries(form.sections).map(([key, value]) => (
                <div key={key}>
                  {area(
                    labels[key] || key,
                    value,
                    (content) => set({ sections: { ...form.sections, [key]: content } }),
                    5,
                  )}
                </div>
              ))}
            </FormGrid>
          </FormSection>
          <FormSection title="Internal notes" description="Never included in the client PDF.">
            {area('Internal notes', form.internalNotes, (internalNotes) => set({ internalNotes }))}
          </FormSection>
        </fieldset>
        <div className="quotation-save-bar">
          <div>
            <span>{form.quotationType === 'catalogue' ? 'Estimated quotation value' : 'Total payable'}</span>
            <strong>{money(totals.grandTotal)}</strong>
            <small>
              Subtotal {money(totals.subtotal)} · Discount {money(totals.discount)} · Tax {money(totals.tax)}
            </small>
          </div>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-outline-soft" disabled={busy} onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="btn btn-gold" disabled={busy}>
              {busy
                ? 'Saving & generating PDF…'
                : quotation
                  ? 'Save revision & preview'
                  : 'Create quotation & preview'}
            </button>
          </div>
        </div>
      </form>
      <Modal
        open={clientOpen}
        onClose={() => setClientOpen(false)}
        title="Add client"
        subtitle="An existing matching client will be selected to avoid duplicates."
        size="xwide"
      >
        <ClientForm onSubmit={addClient} onCancel={() => setClientOpen(false)} />
      </Modal>
    </>
  );
}
