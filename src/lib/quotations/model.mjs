export const QUOTATION_TYPES = {
  catalogue: 'Digital Catalogue Quotation',
  website: 'Website Development Quotation',
  service: 'Service Quotation',
};
export function quotationTypeForService(service) {
  if (['Catalogue Designing', 'Digital Catalogue'].includes(service)) return 'catalogue';
  if (['Website Development', 'E-commerce Website'].includes(service)) return 'website';
  return 'service';
}
export function quotationLabel(q) {
  return q.serviceCategory ? `${q.serviceCategory} Quotation` : QUOTATION_TYPES[q.quotationType];
}
export const STATUSES = ['Draft', 'Sent', 'Accepted', 'Rejected', 'Expired'];
export const CHARGE_MODES = ['Included', 'Extra', 'Quoted Separately', 'Not Applicable'];
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
export const money = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
export class QuotationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
const fail = (message) => {
  throw new QuotationError(message);
};
const text = (value, label, max = 8000) => {
  if (value != null && typeof value !== 'string') fail(`${label} must be text.`);
  const result = (value || '').trim();
  if (result.length > max) fail(`${label} exceeds ${max} characters.`);
  return result;
};
const number = (value, label, max = 100000000) => {
  if (!['number', 'string'].includes(typeof value) || value === '') fail(`${label} is required.`);
  const result = Number(value);
  if (!Number.isFinite(result) || result < 0 || result > max) fail(`${label} must be between 0 and ${max}.`);
  return round(result);
};
const choice = (value, choices, label) => (choices.includes(value) ? value : fail(`Invalid ${label}.`));
const date = (value, label) => {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    fail(`Provide a valid ${label}.`);
  return value;
};
const list = (value, label, max = 100) => {
  if (!Array.isArray(value) || value.length > max) fail(`${label} must contain at most ${max} entries.`);
  return value;
};
export const validEmail = (value) =>
  /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(value) && value.length <= 254;
export function normalizeWhatsApp(value) {
  const raw = String(value || '').trim();
  if (!/^[+\d\s().-]+$/.test(raw)) fail('Provide a valid WhatsApp number with country code.');
  let digits = raw.replace(/\D/g, '');
  if (raw.startsWith('00')) digits = digits.slice(2);
  if (/^[6-9]\d{9}$/.test(digits)) digits = `91${digits}`;
  if (!/^[1-9]\d{7,14}$/.test(digits)) fail('Provide a valid WhatsApp number with country code.');
  return digits;
}
export function clientSnapshot(client = {}) {
  return {
    name: client.name || client.contactPerson || '',
    company: client.company || '',
    email: client.email || '',
    whatsapp: client.whatsapp || client.phone || '',
    address: [client.address, client.city, client.state, client.pincode].filter(Boolean).join(', '),
    gstin: client.gstin || '',
  };
}

const catalogueSections = {
  scope:
    'Professional catalogue page designing.\nConsistent layout, typography, and visual styling.\nProduct images and details placement.\nCategory-wise product presentation.\nFinal PDF compilation.\nDigital-ready PDF suitable for WhatsApp, email, and online sharing.',
  deliverables:
    'Complete digital catalogue in PDF format.\nHigh-quality, shareable PDF.\nFinal approved catalogue with all pages arranged in proper sequence.',
  revisions:
    'Up to 2 rounds of minor revisions are included.\nMajor layout changes or additional design requirements may be charged separately after discussion and approval.',
  responsibilities:
    'Provide product images and relevant product information.\nProvide accurate product names, specifications, prices, and other required details.\nShare the logo, brand details, and any reference designs if available.\nEnsure that the supplied content is accurate before final approval.',
  paymentTerms:
    '50% advance payment to initiate the project.\nRemaining 50% payment before delivery of the final PDF.\nFinal payment is calculated using actual completed pages and the configured discount.',
  timeline:
    'The estimated delivery timeline will be confirmed after receiving all required content, product images, and the advance payment.',
  notes:
    'This quotation is for digital catalogue designing only.\nPhysical printing and hard copies are not included.\nAdditional pages are billed at the configured per-page rate and discount.\nAny requirements outside the agreed scope will be discussed and quoted separately.',
  acceptance:
    'We appreciate the opportunity to work with you and look forward to creating a professional digital catalogue for your business. Upon approval of this quotation and receipt of the initial advance payment, we will proceed with the catalogue designing process.',
};
const websiteSections = {
  packageIncludes:
    'Professional Website Design & Development\nResponsive Design (Desktop, Tablet & Mobile)\nAgreed Website Pages and Sections\nProduct Listing and Product Details\nInitial Product Uploading\nContact and Enquiry Forms\nWhatsApp Integration (as per agreed scope)\nBasic On-Page SEO Setup\nWebsite Deployment Assistance',
  productUploading:
    'Initial product uploading within the mutually agreed project scope is included. Additional bulk product uploads or ongoing product management beyond the agreed scope may attract extra charges.',
  seoTerms:
    'SEO activities and deliverables will be discussed separately. Optional SEO commences only upon mutual confirmation. Recurring fees are billed separately unless the first billing period is explicitly added to this quotation.',
  hostingNote:
    'Domain registration and server/hosting requirements and costs will be evaluated before deployment. Charges will be communicated for client approval before purchasing the required plan.',
  maintenanceIncludes:
    'Routine technical support\nMinor website updates\nBasic troubleshooting\nGeneral website maintenance',
  maintenanceExclusions:
    'Major modifications, additional features, new pages and extensive redesigns will be charged separately.',
  revisionTerms:
    'Revisions must remain within the originally agreed project scope.\nAdditional revisions or major changes may attract extra charges with prior approval.',
  paymentTerms:
    'Development work will commence after receipt of the initial advance payment.\nRemaining payment will be payable before final website handover.\nRecurring services and third-party charges are billed separately unless explicitly added to this quotation.',
  acceptance:
    'We appreciate the opportunity to work with you and look forward to helping your business establish a professional online presence. Upon approval of this quotation and receipt of the initial advance payment, we will proceed with the website development process.',
};
const serviceSections = {
  scope: 'Services will be delivered according to the mutually agreed scope.',
  deliverables: 'Final deliverables will be confirmed before work begins.',
  revisions: 'Revisions within the agreed scope will be discussed and confirmed before work begins.',
  responsibilities: 'Provide the required information, assets and approvals in a timely manner.',
  paymentTerms:
    'Work begins after receipt of the agreed advance. The remaining payment is due before final handover.',
  timeline:
    'The delivery timeline will be confirmed after receiving the required inputs and advance payment.',
  notes: 'Additional requirements outside the agreed scope will be discussed and quoted separately.',
  acceptance:
    'Upon approval of this quotation and receipt of the agreed advance payment, we will proceed with the services described above.',
};
export function newQuotation(type = 'catalogue', serviceCategory) {
  serviceCategory ||=
    type === 'catalogue'
      ? 'Catalogue Designing'
      : type === 'website'
        ? 'Website Development'
        : 'Other Services';
  const end = new Date(`${today()}T12:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 30);
  return {
    quotationType: type,
    serviceCategory,
    clientId: '',
    clientSnapshot: clientSnapshot(),
    quotationDate: today(),
    validUntil: end.toISOString().slice(0, 10),
    preparedBy: 'Vardan',
    company: 'Eklakshya Solutions',
    status: 'Draft',
    taxPercent: 0,
    internalNotes: '',
    sections: {
      ...(type === 'catalogue' ? catalogueSections : type === 'service' ? serviceSections : websiteSections),
    },
    pricingDetails:
      type === 'catalogue'
        ? {
            pricePerPage: 0,
            estimatedPages: 1,
            discountType: 'percentage',
            discountValue: 0,
            additionalCharges: 0,
            pricingNote: '',
            scenarios: [30, 32, 35],
            actualPages: null,
          }
        : type === 'service'
          ? { services: [{ description: serviceCategory, amount: 0, mode: 'Paid' }] }
          : {
              services: [
                { description: 'Website Design & Development', amount: 0, mode: 'Paid' },
                { description: 'Initial Product Uploading', amount: 0, mode: 'Included' },
                { description: 'Revision rounds (see revision policy)', amount: 0, mode: 'Included' },
              ],
              seo: { mode: 'Optional', monthlyCharges: 0, frequency: 'Month', addToDevelopment: false },
              infrastructure: ['Domain Registration', 'Server / Web Hosting', 'SSL Certificate'].map(
                (description) => ({ description, mode: 'Quoted Separately', amount: 0, note: '' }),
              ),
              maintenance: {
                firstYear: 'Included',
                firstYearAmount: 0,
                subsequentAmount: 0,
                frequency: 'Year',
              },
              revisionCount: 3,
            },
    customPaymentSchedule: false,
    paymentSchedule: [
      { label: 'Initial Advance Payment', mode: 'percentage', value: 50 },
      {
        label: type === 'service' ? 'Remaining Payment' : 'Remaining Development Payment',
        mode: 'percentage',
        value: 50,
      },
    ],
  };
}

function catalogueTotal(p, pages, taxPercent) {
  const subtotal = round(p.pricePerPage * pages);
  const discount = Math.min(
    subtotal,
    p.discountType === 'percentage' ? round((subtotal * p.discountValue) / 100) : p.discountValue,
  );
  const taxable = round(subtotal - discount + p.additionalCharges);
  const tax = round((taxable * taxPercent) / 100);
  return {
    pages,
    subtotal,
    discount,
    additionalCharges: p.additionalCharges,
    tax,
    grandTotal: round(taxable + tax),
  };
}
export function calculateQuotation(q) {
  const p = q.pricingDetails;
  if (q.quotationType === 'catalogue') {
    const totals = catalogueTotal(p, Number(p.estimatedPages), Number(q.taxPercent));
    return {
      ...totals,
      developmentCost: totals.grandTotal,
      scenarios: p.scenarios.map((pages) => catalogueTotal(p, Number(pages), Number(q.taxPercent))),
      finalBilling:
        p.actualPages == null || p.actualPages === ''
          ? null
          : catalogueTotal(p, Number(p.actualPages), Number(q.taxPercent)),
    };
  }
  const serviceTotal = round(
    p.services.reduce((sum, row) => sum + (row.mode === 'Paid' ? Number(row.amount) : 0), 0),
  );
  const seoInitial =
    q.quotationType === 'website' && p.seo.addToDevelopment && p.seo.mode !== 'Not Applicable'
      ? Number(p.seo.monthlyCharges)
      : 0;
  const maintenanceInitial =
    q.quotationType === 'website' && p.maintenance.firstYear === 'Extra'
      ? Number(p.maintenance.firstYearAmount)
      : 0;
  const developmentCost = round(serviceTotal + seoInitial + maintenanceInitial);
  const additionalCharges = round(
    q.quotationType === 'website'
      ? p.infrastructure.reduce((sum, row) => sum + (row.mode === 'Extra' ? Number(row.amount) : 0), 0)
      : 0,
  );
  const subtotal = round(developmentCost + additionalCharges);
  const tax = round((subtotal * Number(q.taxPercent)) / 100);
  const paymentSchedule = q.paymentSchedule.map((stage) => ({
    ...stage,
    amount:
      stage.mode === 'percentage'
        ? round((developmentCost * Number(stage.value)) / 100)
        : Number(stage.value),
  }));
  if (
    paymentSchedule.length &&
    paymentSchedule.every((s) => s.mode === 'percentage') &&
    round(paymentSchedule.reduce((sum, s) => sum + Number(s.value), 0)) === 100
  ) {
    const last = paymentSchedule[paymentSchedule.length - 1];
    last.amount = round(developmentCost - paymentSchedule.slice(0, -1).reduce((sum, s) => sum + s.amount, 0));
  }
  return {
    subtotal,
    discount: 0,
    tax,
    grandTotal: round(subtotal + tax),
    additionalCharges,
    serviceTotal,
    seoInitial,
    maintenanceInitial,
    developmentCost,
    paymentSchedule,
    paymentAllocated: round(paymentSchedule.reduce((sum, s) => sum + s.amount, 0)),
  };
}

export function validateQuotation(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('Invalid quotation.');
  const quotationType = choice(input.quotationType, Object.keys(QUOTATION_TYPES), 'quotation type');
  const defaults = newQuotation(quotationType);
  const client = input.clientSnapshot || {};
  const snapshot = Object.fromEntries(
    Object.keys(defaults.clientSnapshot).map((key) => [
      key,
      text(client[key], `Client ${key}`, key === 'address' ? 1200 : 254),
    ]),
  );
  if (!snapshot.name) fail('Client name is required.');
  if (snapshot.email && !validEmail(snapshot.email)) fail('Provide a valid client email address.');
  if (snapshot.whatsapp) normalizeWhatsApp(snapshot.whatsapp);
  const q = {
    quotationType,
    serviceCategory: text(input.serviceCategory ?? defaults.serviceCategory, 'Service category', 200),
    clientId: text(input.clientId, 'Client', 120),
    clientSnapshot: snapshot,
    quotationDate: date(input.quotationDate, 'quotation date'),
    validUntil: date(input.validUntil, 'valid-until date'),
    preparedBy: text(input.preparedBy, 'Prepared by', 150),
    company: text(input.company, 'Company', 200),
    status: choice(input.status, STATUSES, 'status'),
    taxPercent: number(input.taxPercent ?? 0, 'Tax percentage', 100),
    internalNotes: text(input.internalNotes, 'Internal notes'),
    sections: Object.fromEntries(
      Object.keys(defaults.sections).map((key) => [key, text(input.sections?.[key], key)]),
    ),
    customPaymentSchedule: input.customPaymentSchedule === true,
  };
  if (!q.clientId || !q.preparedBy || !q.company) fail('Client, prepared by and company are required.');
  if (!q.serviceCategory) fail('Select a service for this quotation.');
  if (q.validUntil < q.quotationDate) fail('Valid until must be on or after the quotation date.');
  const p = input.pricingDetails || {};
  if (quotationType === 'catalogue') {
    const pages = (value, label) => {
      const result = number(value, label, 100000);
      if (!Number.isInteger(result) || result < 1) fail(`${label} must be a positive whole number.`);
      return result;
    };
    const discountType = choice(p.discountType, ['percentage', 'fixed'], 'discount type');
    q.pricingDetails = {
      pricePerPage: number(p.pricePerPage, 'Price per page'),
      estimatedPages: pages(p.estimatedPages, 'Estimated pages'),
      discountType,
      discountValue: number(p.discountValue, 'Discount', discountType === 'percentage' ? 100 : 100000000),
      additionalCharges: number(p.additionalCharges, 'Additional charges'),
      pricingNote: text(p.pricingNote, 'Pricing note'),
      scenarios: list(p.scenarios || [], 'Scenarios', 20).map((v) => pages(v, 'Scenario pages')),
      actualPages:
        p.actualPages == null || p.actualPages === '' ? null : pages(p.actualPages, 'Actual pages'),
    };
    q.paymentSchedule = [];
  } else {
    const services = list(p.services, 'Service rows').map((row) => ({
      description: text(row.description, 'Service description', 800),
      amount: number(row.amount, 'Service amount'),
      mode: choice(row.mode, ['Paid', 'Included'], 'service mode'),
    }));
    if (!services.length || services.some((row) => !row.description))
      fail('Add at least one service and give every row a description.');
    if (quotationType === 'website') {
      const seo = p.seo || {},
        maintenance = p.maintenance || {};
      const revisionCount = number(p.revisionCount, 'Revision count', 100);
      if (!Number.isInteger(revisionCount)) fail('Revision count must be a whole number.');
      q.pricingDetails = {
        services,
        seo: {
          mode: choice(seo.mode, ['Optional', 'Included', 'Not Applicable'], 'SEO mode'),
          monthlyCharges: number(seo.monthlyCharges, 'SEO charges'),
          frequency: text(seo.frequency, 'SEO frequency', 80),
          addToDevelopment: seo.addToDevelopment === true,
        },
        infrastructure: list(p.infrastructure, 'Infrastructure rows', 10).map((row) => ({
          description: text(row.description, 'Infrastructure description', 200),
          mode: choice(row.mode, CHARGE_MODES, 'charge mode'),
          amount: number(row.amount, 'Infrastructure amount'),
          note: text(row.note, 'Infrastructure note', 800),
        })),
        maintenance: {
          firstYear: choice(maintenance.firstYear, CHARGE_MODES, 'first-year maintenance'),
          firstYearAmount: number(maintenance.firstYearAmount, 'First-year maintenance amount'),
          subsequentAmount: number(maintenance.subsequentAmount, 'Subsequent maintenance amount'),
          frequency: text(maintenance.frequency, 'Maintenance frequency', 80),
        },
        revisionCount,
      };
    } else q.pricingDetails = { services };
    q.paymentSchedule = list(input.paymentSchedule, 'Payment stages', 20).map((stage) => ({
      label: text(stage.label, 'Payment stage', 200),
      mode: choice(stage.mode, ['percentage', 'fixed'], 'payment mode'),
      value: number(stage.value, 'Payment allocation', stage.mode === 'percentage' ? 100 : 100000000),
    }));
    if (!q.paymentSchedule.length || q.paymentSchedule.some((stage) => !stage.label))
      fail('Add a named payment stage.');
  }
  const totals = calculateQuotation(q);
  if (totals.grandTotal > 100000000 || !Number.isFinite(totals.grandTotal))
    fail('Quotation value exceeds the supported limit.');
  if (
    quotationType !== 'catalogue' &&
    !q.customPaymentSchedule &&
    Math.abs(totals.paymentAllocated - totals.developmentCost) > 0.009
  )
    fail('Payment allocations must match the development cost, or select a custom payment schedule.');
  return { ...q, ...totals, totals };
}
export function effectiveStatus(q, at = today()) {
  return ['Draft', 'Sent'].includes(q.status) && q.validUntil && q.validUntil < at ? 'Expired' : q.status;
}
export function pricingNote(q) {
  const p = q.pricingDetails;
  return `The estimate uses ${p.estimatedPages} pages at ${money(p.pricePerPage)} per page. Final billing uses the actual completed page count, with ${p.discountType === 'percentage' ? `${p.discountValue}%` : money(p.discountValue)} discount (capped at the page subtotal), plus ${money(p.additionalCharges)} additional charges and ${q.taxPercent}% tax. ${p.pricingNote || ''}`;
}
export function shareMessage(q) {
  return `Dear ${q.clientSnapshot.name},\n\nPlease find your quotation from ${q.company}.\n\nQuotation No: ${q.quotationNumber}\nQuotation Type: ${quotationLabel(q)}\nTotal Amount: ${money(q.grandTotal)}\n\nPlease review the quotation and let us know if you have any questions.\n\nRegards,\n${q.preparedBy}\n${q.company}`;
}
export function emailDraft(q) {
  return {
    to: q.clientSnapshot.email,
    subject: `Quotation ${q.quotationNumber} | ${q.company}`,
    body: `Dear ${q.clientSnapshot.name},\n\nPlease find attached the quotation for ${quotationLabel(q)} prepared by ${q.company}.\n\nKindly review the attached document and let us know if you have any questions or require any clarification.\n\nWe look forward to working with you.\n\nRegards,\n${q.preparedBy}\n${q.company}`,
  };
}
