'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  FaAddressBook,
  FaBuilding,
  FaCheckCircle,
  FaHandshake,
  FaInfoCircle,
  FaRocket,
  FaUserTie,
} from 'react-icons/fa';
import { FormGrid, FormSection, SelectInput, TextArea, TextInput, TagsInput, Checkbox } from '../ui/Form';
import {
  ACQUISITION_SOURCES,
  CLIENT_STATUSES,
  COMMUNICATION_PREFERENCES,
  INDUSTRIES,
  LEAD_STATUSES,
  OUTREACH_METHODS,
  OUTREACH_PLATFORMS,
  REFERENCE_RELATIONSHIPS,
  REFERENCE_SOURCES,
} from '../../lib/constants';
import { todayISO } from '../../lib/format';
import { useStore } from '../../context/StoreContext';

const emptyDetails = {
  name: '',
  company: '',
  contactNumber: '',
  email: '',
  relationship: '',
  referenceDate: '',
  notes: '',
};

const emptyOutreach = {
  platform: '',
  outreachDate: '',
  contactPerson: '',
  method: '',
  initialResponse: '',
  followUpDate: '',
  notes: '',
};

export default function ClientForm({ client, onSubmit, onCancel, onlyAcquisition = false }) {
  const { data, create } = useStore();
  const [manualReference, setManualReference] = useState(false);
  const [manualOutreach, setManualOutreach] = useState(false);

  const defaults = useMemo(() => {
    if (!client) {
      return {
        name: '',
        company: '',
        contactPerson: '',
        phone: '',
        altPhone: '',
        email: '',
        website: '',
        gstin: '',
        address: '',
        city: '',
        state: '',
        pincode: '',
        status: 'Active',
        registrationDate: todayISO(),
        businessIndustry: '',
        businessDescription: '',
        requirements: '',
        notes: '',
        communicationPreference: 'Email',
        importantNotes: '',
        tags: [],
        acquisitionSource: '',
        referencePersonId: '',
        referencePersonDetails: { ...emptyDetails },
        outreachDetails: { ...emptyOutreach },
        leadReceivedDate: '',
        firstContactDate: '',
        conversionDate: '',
        leadStatus: 'New Lead',
        estimatedProjectValue: '',
        acquisitionNotes: '',
      };
    }
    return {
      ...client,
      tags: client.tags || [],
      referencePersonId: client.referencePersonId || '',
      referencePersonDetails: { ...emptyDetails, ...(client.referencePersonDetails || {}) },
      outreachDetails: { ...emptyOutreach, ...(client.outreachDetails || {}) },
      estimatedProjectValue: client.estimatedProjectValue ?? '',
    };
  }, [client]);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: defaults, mode: 'onBlur' });

  useEffect(() => {
    reset(defaults);
    setManualReference(false);
    setManualOutreach(false);
  }, [defaults, reset]);

  const acquisitionSource = watch('acquisitionSource');
  const referencePersonId = watch('referencePersonId');
  const isReferenceSource = REFERENCE_SOURCES.includes(acquisitionSource);
  const isOutreachSource = ['LinkedIn Outreach', 'Instagram Outreach', 'Facebook Outreach', 'WhatsApp Enquiry', 'Direct Approach / Cold Outreach'].includes(
    acquisitionSource,
  );

  const referenceOptions = useMemo(
    () => [
      { value: '', label: '— none —' },
      ...data.referencePersons.map((r) => ({ value: r.id, label: `${r.name}${r.company ? ` · ${r.company}` : ''}` })),
      { value: 'new', label: '+ Create new reference person' },
    ],
    [data.referencePersons],
  );

  const pickExistingReference = (id) => {
    setValue('referencePersonId', id);
    if (!id || id === 'new') return;
    const ref = data.referencePersons.find((r) => r.id === id);
    if (!ref) return;
    setValue('referencePersonDetails.name', ref.name);
    setValue('referencePersonDetails.company', ref.company || '');
    setValue('referencePersonDetails.contactNumber', ref.contactNumber || '');
    setValue('referencePersonDetails.email', ref.email || '');
    setValue('referencePersonDetails.relationship', ref.relationship || '');
  };

  const onValid = async (values) => {
    let referenceId = values.referencePersonId === 'new' ? '' : values.referencePersonId || '';
    const details = { ...values.referencePersonDetails };

    if (details.name) {
      const existing = data.referencePersons.find(
        (r) => r.name.trim().toLowerCase() === details.name.trim().toLowerCase(),
      );
      if (existing) {
        referenceId = existing.id;
      } else if (!referenceId) {
        const created = create('referencePersons', {
          name: details.name,
          company: details.company,
          contactNumber: details.contactNumber,
          email: details.email,
          relationship: details.relationship,
          notes: details.notes,
        });
        referenceId = created.id;
      }
    }

    const payload = {
      ...values,
      clientSource: values.acquisitionSource,
      referencePersonId: referenceId,
      estimatedProjectValue: values.estimatedProjectValue === '' ? '' : Number(values.estimatedProjectValue) || 0,
    };
    await onSubmit(payload);
  };

  const acquisitionSection = (
    <FormSection
      title="Client Acquisition Details"
      description="How this client found you, who referred them and where the lead came from"
      icon={<FaRocket />}
    >
      <FormGrid cols={3}>
        <SelectInput
          label="Client Acquisition Source"
          required
          wrapClass="span-2"
          options={[...ACQUISITION_SOURCES, ...(data.settings?.acquisition?.customSources || [])].filter(
            (value, index, arr) => arr.indexOf(value) === index,
          )}
          placeholder="Select how this client was acquired"
          error={errors.acquisitionSource?.message}
          {...register('acquisitionSource', { required: 'Acquisition source is required' })}
        />
        <SelectInput
          label="Lead Status"
          options={LEAD_STATUSES}
          error={errors.leadStatus?.message}
          {...register('leadStatus')}
        />
      </FormGrid>

      <div className="form-section-title mt-3">Reference person</div>
      {isReferenceSource ? (
        <div className="bm-panel" style={{ padding: 14, background: 'var(--gold-soft-2)', borderColor: '#ecdcb0', marginBottom: 14 }}>
          <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: 12.5, color: '#7d6415', fontWeight: 600 }}>
            <FaHandshake /> This client came through a reference — capture who referred them.
          </div>
          <FormGrid cols={2}>
            <SelectInput
              label="Reference person"
              options={referenceOptions}
              onChange={(e) => pickExistingReference(e.target.value)}
              value={referencePersonId || ''}
              hint="Reuse existing people so referral performance stays accurate."
            />
            <TextInput
              label="Reference Person Name"
              placeholder="Full name of the person who referred"
              error={errors['referencePersonDetails.name']?.message}
              {...register('referencePersonDetails.name')}
            />
            <TextInput label="Reference Person Company" placeholder="Company or firm" {...register('referencePersonDetails.company')} />
            <TextInput label="Reference Person Contact Number" placeholder="+91 ..." {...register('referencePersonDetails.contactNumber')} />
            <TextInput label="Reference Person Email" type="email" placeholder="name@company.com" {...register('referencePersonDetails.email')} />
            <SelectInput
              label="Relationship with Reference"
              options={REFERENCE_RELATIONSHIPS}
              placeholder="Select relationship"
              {...register('referencePersonDetails.relationship')}
            />
            <TextInput label="Reference Date" type="date" {...register('referencePersonDetails.referenceDate')} />
            <TextInput label="Reference Notes" placeholder="How the referral happened" {...register('referencePersonDetails.notes')} />
          </FormGrid>
        </div>
      ) : (
        <div className="mb-3">
          <Checkbox
            label="This client was referred by someone (add reference person details)"
            checked={manualReference}
            onChange={(e) => {
              setManualReference(e.target.checked);
              setValue('referencePersonId', '');
            }}
          />
          {manualReference ? (
            <FormGrid cols={2} className="mt-2">
              <SelectInput
                label="Reference person"
                options={referenceOptions}
                onChange={(e) => pickExistingReference(e.target.value)}
                value={referencePersonId || ''}
              />
              <TextInput label="Reference Person Name" placeholder="Full name" {...register('referencePersonDetails.name')} />
              <TextInput label="Reference Person Company" {...register('referencePersonDetails.company')} />
              <TextInput label="Reference Person Contact Number" {...register('referencePersonDetails.contactNumber')} />
              <TextInput label="Reference Person Email" type="email" {...register('referencePersonDetails.email')} />
              <SelectInput
                label="Relationship with Reference"
                options={REFERENCE_RELATIONSHIPS}
                placeholder="Select relationship"
                {...register('referencePersonDetails.relationship')}
              />
              <TextInput label="Reference Date" type="date" {...register('referencePersonDetails.referenceDate')} />
              <TextInput label="Reference Notes" {...register('referencePersonDetails.notes')} />
            </FormGrid>
          ) : null}
        </div>
      )}

      <div className="form-section-title">Direct outreach details</div>
      {isOutreachSource ? (
        <FormGrid cols={2}>
          <SelectInput label="Outreach Platform" options={OUTREACH_PLATFORMS} placeholder="Select platform" {...register('outreachDetails.platform')} />
          <TextInput label="Outreach Date" type="date" {...register('outreachDetails.outreachDate')} />
          <TextInput label="Contact Person" placeholder="Person you reached out to" {...register('outreachDetails.contactPerson')} />
          <SelectInput label="Outreach Method" options={OUTREACH_METHODS} placeholder="Select method" {...register('outreachDetails.method')} />
          <TextInput label="Initial Response" placeholder="How did they respond?" {...register('outreachDetails.initialResponse')} />
          <TextInput label="Follow-up Date" type="date" {...register('outreachDetails.followUpDate')} />
          <TextInput wrapClass="span-2" label="Outreach Notes" placeholder="Notes on the outreach" {...register('outreachDetails.notes')} />
        </FormGrid>
      ) : (
        <div className="mb-3">
          <Checkbox
            label="Add outreach details (channel, date, response)"
            checked={manualOutreach}
            onChange={(e) => {
              setManualOutreach(e.target.checked);
            }}
          />
          {manualOutreach ? (
            <FormGrid cols={2} className="mt-2">
              <SelectInput label="Outreach Platform" options={OUTREACH_PLATFORMS} placeholder="Select platform" {...register('outreachDetails.platform')} />
              <TextInput label="Outreach Date" type="date" {...register('outreachDetails.outreachDate')} />
              <TextInput label="Contact Person" {...register('outreachDetails.contactPerson')} />
              <SelectInput label="Outreach Method" options={OUTREACH_METHODS} placeholder="Select method" {...register('outreachDetails.method')} />
              <TextInput label="Initial Response" {...register('outreachDetails.initialResponse')} />
              <TextInput label="Follow-up Date" type="date" {...register('outreachDetails.followUpDate')} />
              <TextInput wrapClass="span-2" label="Outreach Notes" {...register('outreachDetails.notes')} />
            </FormGrid>
          ) : null}
        </div>
      )}

      <div className="form-section-title">Lead &amp; conversion</div>
      <FormGrid cols={3}>
        <TextInput label="Lead Received Date" type="date" {...register('leadReceivedDate')} />
        <TextInput label="First Contact Date" type="date" {...register('firstContactDate')} />
        <TextInput label="Conversion Date" type="date" {...register('conversionDate')} />
        <TextInput
          label="Estimated Project Value"
          type="number"
          min="0"
          placeholder="0"
          {...register('estimatedProjectValue')}
        />
        <TextInput wrapClass="span-2" label="Acquisition Notes" placeholder="How the deal was won, what worked" {...register('acquisitionNotes')} />
      </FormGrid>
    </FormSection>
  );

  return (
    <form onSubmit={handleSubmit(onValid)} noValidate>
      {onlyAcquisition ? (
        acquisitionSection
      ) : (
        <>
          <FormSection title="Section A — Basic Information" description="Identity, contact and addressing" icon={<FaAddressBook />}>
            <FormGrid cols={3}>
              <TextInput
                label="Client ID"
                value={client?.id || 'Auto generated on save'}
                readOnly
                disabled
                hint={client ? 'Client ID cannot be changed' : 'Generated automatically, e.g. CL-0001'}
              />
              <TextInput
                label="Client Name"
                required
                placeholder="Contact person name"
                error={errors.name?.message}
                {...register('name', { required: 'Client name is required' })}
              />
              <TextInput label="Company Name" placeholder="Registered business name" {...register('company')} />
              <TextInput label="Contact Person" placeholder="Primary contact" {...register('contactPerson')} />
              <TextInput
                label="Phone Number"
                placeholder="+91 ..."
                error={errors.phone?.message}
                {...register('phone', {
                  required: 'Phone number is required',
                  pattern: { value: /^[0-9+\-\s()]{7,18}$/, message: 'Enter a valid phone number' },
                })}
              />
              <TextInput label="Alternate Phone Number" placeholder="Optional" {...register('altPhone')} />
              <TextInput
                label="Email Address"
                type="email"
                placeholder="name@company.com"
                error={errors.email?.message}
                {...register('email', {
                  pattern: { value: /^[^@\s]+@[^@\s]+\.[^@\s]+$/, message: 'Enter a valid email address' },
                })}
              />
              <TextInput label="Company Website" placeholder="https://" {...register('website')} />
              <TextInput label="GSTIN" placeholder="Optional" {...register('gstin')} />
              <TextInput label="Client Registration Date" type="date" {...register('registrationDate')} />
              <TextInput wrapClass="span-2" label="Company Address" placeholder="Street address" {...register('address')} />
              <TextInput label="City" placeholder="City" {...register('city')} />
              <TextInput label="State" placeholder="State" {...register('state')} />
              <TextInput label="PIN Code" placeholder="000000" {...register('pincode')} />
              <SelectInput label="Client Status" options={CLIENT_STATUSES} error={errors.status?.message} {...register('status')} />
            </FormGrid>
          </FormSection>

          <FormSection title="Section B — Business Information" description="What the client does and what they need" icon={<FaBuilding />}>
            <FormGrid cols={2}>
              <SelectInput
                label="Business Industry"
                options={INDUSTRIES}
                placeholder="Select industry"
                error={errors.businessIndustry?.message}
                {...register('businessIndustry')}
              />
              <TextArea
                wrapClass="span-2"
                label="Business Description"
                placeholder="What the business does, size, current digital presence"
                {...register('businessDescription')}
              />
              <TextArea
                wrapClass="span-2"
                label="Client Requirements"
                placeholder="Functional requirements shared by the client"
                {...register('requirements')}
              />
              <TextArea wrapClass="span-2" label="Internal Notes" placeholder="Private notes for your team" {...register('notes')} />
            </FormGrid>
          </FormSection>

          <FormSection title="Section C — Additional Information" description="Communication and tagging" icon={<FaInfoCircle />}>
            <FormGrid cols={2}>
              <SelectInput
                label="Communication Preference"
                options={COMMUNICATION_PREFERENCES}
                placeholder="Select preference"
                {...register('communicationPreference')}
              />
              <TagsInput label="Client Tags" value={watch('tags') || []} onChange={(value) => setValue('tags', value)} />
              <TextArea wrapClass="span-2" label="Important Notes" placeholder="Anything critical to remember" {...register('importantNotes')} />
            </FormGrid>
          </FormSection>

          {acquisitionSection}
        </>
      )}

      <div className="d-flex justify-content-end gap-2 pt-2">
        <button type="button" className="btn btn-outline-soft" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold" disabled={isSubmitting}>
          <FaCheckCircle /> {client ? 'Update client' : 'Save client'}
        </button>
      </div>
    </form>
  );
}
