import React from 'react';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { Document, Page, Text, View, Image, Font, StyleSheet, renderToBuffer } from '@react-pdf/renderer';
import { money, pricingNote, quotationLabel, QUOTATION_TYPES } from '../quotations/model.mjs';

const h = React.createElement;
const assets = path.join(process.cwd(), 'public', 'quotation-assets');
const logo = readFileSync(path.join(assets, 'logo.png'));
Font.register({
  family: 'Noto',
  fonts: [
    { src: path.join(assets, 'NotoSans-Regular.ttf') },
    { src: path.join(assets, 'NotoSans-Bold.ttf'), fontWeight: 700 },
  ],
});
Font.registerHyphenationCallback((word) => (word.length > 32 ? word.match(/.{1,24}/gu) : [word]));
const s = StyleSheet.create({
  page: {
    paddingTop: 0,
    paddingBottom: 45,
    paddingHorizontal: 42,
    fontFamily: 'Noto',
    fontSize: 8,
    lineHeight: 1.3,
    color: '#161616',
  },
  banner: {
    backgroundColor: '#050505',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 9,
    marginBottom: 11,
    minHeight: 78,
    borderTopWidth: 1.5,
    borderTopColor: '#c6a23c',
  },
  logo: { width: 110, height: 59, objectFit: 'contain' },
  bannerTitle: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 1.25,
    fontWeight: 700,
    textAlign: 'center',
    flex: 1,
  },
  brand: { fontSize: 19, lineHeight: 1.25, fontWeight: 700 },
  tagline: { color: '#666', fontSize: 8.5, lineHeight: 1.3, marginBottom: 7 },
  heading: { fontSize: 10.5, fontWeight: 700, marginTop: 7, marginBottom: 3 },
  subheading: { fontSize: 9, fontWeight: 700, marginTop: 6, marginBottom: 3 },
  row: { flexDirection: 'row', borderLeftWidth: 0.5, borderTopWidth: 0.5, borderColor: '#ccc' },
  cell: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#ccc',
  },
  tableHead: { backgroundColor: '#080808', color: '#fff', fontWeight: 700 },
  paragraph: { marginBottom: 4 },
  bullet: { marginBottom: 2, paddingLeft: 5 },
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 42,
    right: 42,
    height: 16,
    borderTopWidth: 0.7,
    borderTopColor: '#b79a35',
    paddingTop: 5,
    color: '#666',
    fontSize: 6.5,
    lineHeight: 1.2,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  acceptance: {
    flexDirection: 'row',
    backgroundColor: '#f5f5f5',
    borderWidth: 0.5,
    borderColor: '#ccc',
    marginTop: 5,
  },
  signature: { width: '50%', padding: 8 },
  closing: { color: '#666', marginTop: 13, textAlign: 'center', fontSize: 8 },
});
const txt = (value, props = {}) => h(Text, props, String(value ?? ''));
function heading(value) {
  return txt(value, { style: s.heading, minPresenceAhead: 35 });
}
function paragraphs(value, bullets = false) {
  return String(value || '')
    .split('\n')
    .filter(Boolean)
    .map((line) =>
      txt(`${bullets ? '• ' : ''}${line}`, {
        style: bullets ? s.bullet : s.paragraph,
        orphans: 2,
        widows: 2,
      }),
    );
}
function section(title, content, bullets = true) {
  return h(React.Fragment, null, heading(title), ...paragraphs(content, bullets));
}
function table(headers, rows, widths = [0.7, 0.3]) {
  const row = (cells, index, header = false) =>
    h(
      View,
      {
        key: index,
        wrap: false,
        style: [s.row, header ? s.tableHead : { backgroundColor: index % 2 ? '#f2f2f2' : '#fff' }],
      },
      ...cells.map((cell, column) =>
        txt(cell, { key: column, style: [s.cell, { width: `${widths[column] * 100}%` }] }),
      ),
    );
  if (!headers) return h(React.Fragment, null, ...rows.map((cells, index) => row(cells, index)));
  return h(
    React.Fragment,
    null,
    h(View, { wrap: false }, row(headers, 'head', true), rows.length ? row(rows[0], 0) : null),
    ...rows.slice(1).map((cells, index) => row(cells, index + 1)),
  );
}
function footer(q) {
  const base = { position: 'absolute', bottom: 20, fontSize: 6.5, lineHeight: 1.2, color: '#666' };
  return h(
    React.Fragment,
    null,
    txt(q.company.toUpperCase(), {
      fixed: true,
      style: { ...base, left: 42, right: 42, borderTopWidth: 0.7, borderTopColor: '#b79a35', paddingTop: 5 },
    }),
    h(Text, {
      fixed: true,
      style: {
        position: 'absolute',
        top: 812,
        right: 42,
        width: 100,
        fontSize: 6.5,
        lineHeight: 1.2,
        color: '#666',
        textAlign: 'right',
      },
      render: ({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`,
    }),
  );
}
function intro(q, title) {
  const c = q.clientSnapshot;
  return h(
    React.Fragment,
    null,
    h(
      View,
      { style: s.banner, wrap: false },
      h(Image, { src: { data: logo, format: 'png' }, style: s.logo }),
      txt(`${title}\nPRICE QUOTATION`, { style: s.bannerTitle }),
    ),
    txt(q.company.toUpperCase(), { style: s.brand }),
    txt(q.branding?.tagline || 'Website Development & Digital Solutions', { style: s.tagline }),
    ...paragraphs(
      [
        q.branding?.email,
        q.branding?.phone,
        q.branding?.website,
        q.branding?.address,
        q.branding?.gstin && `GSTIN: ${q.branding.gstin}`,
      ]
        .filter(Boolean)
        .join(' | '),
    ),
    table(
      null,
      [
        ['Quotation Date:', q.quotationDate],
        ['Quotation No.:', `${q.quotationNumber}  |  Revision ${q.revision}`],
        ['Valid Until:', q.validUntil],
        ['Prepared For:', `${c.name}${c.company ? ` / ${c.company}` : ''}`],
        ['Prepared By:', q.preparedBy],
        ['Company:', q.company],
      ],
      [0.23, 0.77],
    ),
    ...paragraphs(
      [
        c.email && `Email: ${c.email}`,
        c.whatsapp && `WhatsApp: ${c.whatsapp}`,
        c.address && `Billing address: ${c.address}`,
        c.gstin && `GSTIN: ${c.gstin}`,
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  );
}
function acceptance(q, title) {
  return h(
    React.Fragment,
    null,
    section(title, q.sections.acceptance, false),
    h(
      View,
      { style: s.acceptance, wrap: false },
      h(
        View,
        { style: s.signature },
        ...paragraphs(`Prepared By:\n${q.preparedBy}\n${q.company}\nWebsite Development & Digital Solutions`),
      ),
      h(
        View,
        { style: s.signature },
        ...paragraphs(
          `Client Acceptance:\nName: ${q.clientSnapshot.name}\nSignature: ________________________\nDate: ____________________________`,
        ),
      ),
    ),
    txt('Building Digital Experiences for Businesses.', { style: s.closing }),
  );
}
// A fixed flow spacer preserves the top margin on automatically continued pages too.
const page = (q, children) =>
  h(
    Page,
    { size: 'A4', style: s.page, wrap: true },
    h(View, { fixed: true, style: { height: 32 } }),
    ...children,
    footer(q),
  );
const chargeText = (row) =>
  row.mode === 'Extra'
    ? `${money(row.amount)} (extra, included in payable total)`
    : `${row.mode}${row.note ? ` - ${row.note}` : ''}`;
function costRows(q) {
  return [
    ['Subtotal', money(q.subtotal)],
    ['Discount', `-${money(q.discount)}`],
    ...(q.quotationType === 'catalogue' ? [['Additional charges', money(q.additionalCharges)]] : []),
    [`Tax (${q.taxPercent}%)`, money(q.tax)],
    [q.quotationType === 'catalogue' ? 'Estimated Payable Total' : 'Total Payable', money(q.grandTotal)],
  ];
}

export function CatalogueQuotationTemplate({ quotation: q }) {
  const p = q.pricingDetails;
  return h(
    Document,
    { title: `${QUOTATION_TYPES.catalogue} ${q.quotationNumber}`, author: q.company },
    page(q, [
      intro(q, 'DIGITAL CATALOGUE'),
      heading('1. Digital Catalogue Designing Package'),
      table(
        ['Description', 'Rate / Amount'],
        [
          ['Digital Product Catalogue Page Designing', `${money(p.pricePerPage)} per page`],
          ['Estimated Number of Pages', `${p.estimatedPages} pages`],
          ...costRows(q),
        ],
      ),
      section('Pricing Note', pricingNote(q), false),
      heading('Illustrative Page-wise Pricing'),
      table(
        ['Page Count', 'Subtotal', 'Discount', 'Total'],
        q.totals.scenarios.map((scenario) => [
          String(scenario.pages),
          money(scenario.subtotal),
          `-${money(scenario.discount)}`,
          money(scenario.grandTotal),
        ]),
        [0.16, 0.28, 0.28, 0.28],
      ),
      txt('Scenario totals include configured additional charges and tax.', {
        style: { fontSize: 7, color: '#666', marginTop: 3 },
      }),
      section('2. Scope of Work', q.sections.scope),
      section('3. Deliverables', q.sections.deliverables),
      section('4. Revisions', q.sections.revisions),
    ]),
    page(q, [
      heading('DIGITAL CATALOGUE - TERMS & CONDITIONS'),
      section('5. Client Responsibilities', q.sections.responsibilities),
      section('6. Payment Terms', q.sections.paymentTerms),
      section('7. Estimated Delivery Timeline', q.sections.timeline, false),
      section('8. Important Notes', q.sections.notes),
      heading('9. Quotation Summary'),
      table(
        ['Particulars', 'Charges'],
        [
          ['Catalogue Designing', `${money(p.pricePerPage)} per page`],
          ['Estimated Page Count', `${p.estimatedPages} pages`],
          ...costRows(q),
          [
            'Final Billing',
            'Based on actual completed pages, after configured discount, additional charges and tax',
          ],
          ['Physical Printing', 'Not included'],
        ],
      ),
      ...(q.totals.finalBilling
        ? [
            heading('Actual-page Billing Calculation'),
            table(
              ['Particulars', 'Final calculation'],
              [
                ['Actual Completed Pages', String(p.actualPages)],
                ['Page subtotal', money(q.totals.finalBilling.subtotal)],
                ['Discount', `-${money(q.totals.finalBilling.discount)}`],
                ['Additional charges', money(q.additionalCharges)],
                ['Tax', money(q.totals.finalBilling.tax)],
                ['Calculated Final Amount (separate from estimate)', money(q.totals.finalBilling.grandTotal)],
              ],
            ),
          ]
        : []),
      acceptance(q, '10. Acceptance & Confirmation'),
    ]),
  );
}

export function WebsiteQuotationTemplate({ quotation: q }) {
  const p = q.pricingDetails;
  const maintenance = p.maintenance;
  const seoText =
    p.seo.mode === 'Not Applicable'
      ? 'Not Applicable'
      : p.seo.mode === 'Included' && !p.seo.addToDevelopment
        ? 'Included in development package; no separate charge'
        : `${p.seo.mode}: ${money(p.seo.monthlyCharges)} / ${p.seo.frequency}${p.seo.addToDevelopment ? ' (first billing period added to development cost)' : ' (billed separately; excluded from payable total)'}`;
  return h(
    Document,
    { title: `${QUOTATION_TYPES.website} ${q.quotationNumber}`, author: q.company },
    page(q, [
      intro(q, (q.serviceCategory || 'Website Development').toUpperCase()),
      heading('1. Website Development Package'),
      table(
        ['Description', 'Amount'],
        [
          ...p.services.map((row) => [
            row.description === 'Revision rounds (see revision policy)'
              ? `First ${p.revisionCount} Rounds of Revisions`
              : row.description,
            row.mode === 'Included' ? 'Included' : money(row.amount),
          ]),
          [
            'First-Year Website Maintenance',
            maintenance.firstYear === 'Extra' ? money(maintenance.firstYearAmount) : maintenance.firstYear,
          ],
          ...(q.totals.seoInitial ? [['SEO - first billing period', money(q.totals.seoInitial)]] : []),
          ['Total Development Cost', money(q.totals.developmentCost)],
        ],
      ),
      heading('Package Includes'),
      ...paragraphs(q.sections.packageIncludes, true),
      txt(`First ${p.revisionCount} rounds of revisions.`, { style: s.bullet }),
      section('Product Uploading', q.sections.productUploading, false),
      heading('2. SEO Services (Separate Charges)'),
      table(['Service', 'Charges'], [['Search Engine Optimization (SEO)', seoText]]),
      ...paragraphs(q.sections.seoTerms, true),
      heading('3. Domain & Server / Hosting Charges'),
      table(
        ['Service', 'Charges'],
        p.infrastructure.map((row) => [row.description, chargeText(row)]),
        [0.42, 0.58],
      ),
      section('Important Note', q.sections.hostingNote, false),
    ]),
    page(q, [
      heading('4. Website Maintenance Charges'),
      table(
        ['Period', 'Maintenance Charges'],
        [
          [
            'First Year',
            maintenance.firstYear === 'Extra' ? money(maintenance.firstYearAmount) : maintenance.firstYear,
          ],
          [
            'Second Year Onwards',
            `${money(maintenance.subsequentAmount)} / ${maintenance.frequency} (billed separately)`,
          ],
        ],
      ),
      section('Maintenance Includes', q.sections.maintenanceIncludes),
      ...paragraphs(q.sections.maintenanceExclusions),
      heading('5. Revision Policy'),
      txt(`First ${p.revisionCount} rounds of revisions are included.`, { style: s.bullet }),
      ...paragraphs(q.sections.revisionTerms, true),
      heading('6. Payment Terms'),
      table(
        ['Payment Stage', 'Amount'],
        [
          ...q.totals.paymentSchedule.map((stage) => [stage.label, money(stage.amount)]),
          ['Development Cost', money(q.totals.developmentCost)],
        ],
      ),
      ...(q.customPaymentSchedule
        ? [
            txt('Custom payment schedule: allocations may differ from development cost.', {
              style: s.paragraph,
            }),
          ]
        : []),
      txt(
        `Infrastructure extras (${money(q.additionalCharges)}) and tax (${money(q.tax)}) are payable in addition to the development schedule.`,
        { style: s.paragraph },
      ),
      ...paragraphs(q.sections.paymentTerms, true),
      heading('7. Quotation Summary'),
      table(
        ['Particulars', 'Charges'],
        [
          ['Website Development', money(q.totals.serviceTotal)],
          ['Revisions Included', `${p.revisionCount} rounds`],
          ['SEO Services', seoText],
          ...p.infrastructure.map((row) => [row.description, chargeText(row)]),
          [
            'First-Year Maintenance',
            maintenance.firstYear === 'Extra' ? money(maintenance.firstYearAmount) : maintenance.firstYear,
          ],
          [
            'Maintenance (Second Year Onwards)',
            `${money(maintenance.subsequentAmount)} / ${maintenance.frequency}`,
          ],
          ...costRows(q),
        ],
      ),
      acceptance(q, '8. Acceptance & Confirmation'),
    ]),
  );
}
export function ServiceQuotationTemplate({ quotation: q }) {
  return h(
    Document,
    { title: `${quotationLabel(q)} ${q.quotationNumber}`, author: q.company },
    page(q, [
      intro(q, (q.serviceCategory || 'Services').toUpperCase()),
      heading('1. Service Package'),
      table(
        ['Description', 'Amount'],
        q.pricingDetails.services.map((row) => [
          row.description,
          row.mode === 'Included' ? 'Included' : money(row.amount),
        ]),
      ),
      heading('2. Quotation Summary'),
      table(['Particulars', 'Charges'], costRows(q)),
      section('3. Scope of Work', q.sections.scope),
      section('4. Deliverables', q.sections.deliverables),
      section('5. Revisions', q.sections.revisions),
      section('6. Client Responsibilities', q.sections.responsibilities),
      heading('7. Payment Schedule'),
      table(
        ['Payment Stage', 'Amount'],
        q.totals.paymentSchedule.map((stage) => [stage.label, money(stage.amount)]),
      ),
      ...(q.customPaymentSchedule
        ? [
            txt('Custom payment schedule: allocations may differ from the package cost.', {
              style: s.paragraph,
            }),
          ]
        : []),
      txt(`Tax (${money(q.tax)}) is payable in addition to the package payment schedule.`, {
        style: s.paragraph,
      }),
      section('Payment Terms', q.sections.paymentTerms),
      section('8. Estimated Delivery Timeline', q.sections.timeline, false),
      section('9. Important Notes', q.sections.notes),
      acceptance(q, '10. Acceptance & Confirmation'),
    ]),
  );
}
export async function renderQuotationPdf(quotation) {
  const template =
    quotation.quotationType === 'catalogue'
      ? CatalogueQuotationTemplate
      : quotation.quotationType === 'website'
        ? WebsiteQuotationTemplate
        : ServiceQuotationTemplate;
  const buffer = await renderToBuffer(h(template, { quotation }));
  if (buffer.length > 8 * 1024 * 1024) throw new Error('Quotation PDF exceeds storage limit.');
  return buffer;
}
