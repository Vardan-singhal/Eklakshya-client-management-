import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  newQuotation,
  validateQuotation,
  clientSnapshot,
  normalizeWhatsApp,
  effectiveStatus,
  QuotationError,
  quotationTypeForService,
  quotationLabel,
  shareMessage,
} from '../src/lib/quotations/model.mjs';
import { SERVICE_CATEGORIES } from '../src/lib/constants.js';

test('every configured CRM service and custom services have a quotation form and validated pricing', () => {
  for (const service of [...SERVICE_CATEGORIES, 'Custom Photography Service']) {
    const type = quotationTypeForService(service);
    const q = newQuotation(type, service);
    q.clientId = 'test';
    q.clientSnapshot.name = 'Client';
    const result = validateQuotation(q);
    assert.equal(result.serviceCategory, service);
    assert.equal(quotationLabel(result), `${service} Quotation`);
  }
  assert.equal(quotationTypeForService('Catalogue Designing'), 'catalogue');
  assert.equal(quotationTypeForService('E-commerce Website'), 'website');
  assert.equal(quotationTypeForService('Mobile Application Development'), 'service');
});
test('general service pricing, payment allocations and share messages use the selected service', () => {
  const q = newQuotation('service', 'Graphic Designing');
  q.clientId = 'test';
  q.clientSnapshot.name = 'Client';
  q.pricingDetails.services = [
    { description: 'Brand assets', amount: 2000, mode: 'Paid' },
    { description: 'Consultation', amount: 500, mode: 'Included' },
  ];
  q.taxPercent = 18;
  const result = validateQuotation(q);
  assert.equal(result.grandTotal, 2360);
  assert.equal(result.totals.paymentAllocated, 2000);
  assert.ok(shareMessage(result).includes('Graphic Designing Quotation'));
  assert.equal(result.pricingDetails.seo, undefined);
  q.paymentSchedule[0].value = 10;
  assert.throws(() => validateQuotation(q), /Payment allocations/);
});

export function sample(type = 'catalogue') {
  const q = newQuotation(type);
  q.clientId = 'client-test';
  q.clientSnapshot = {
    name: 'Test Client',
    company: 'Test Company',
    email: 'client@example.test',
    whatsapp: '9876543210',
    address: 'Test billing address',
    gstin: '',
  };
  if (type === 'catalogue')
    Object.assign(q.pricingDetails, { pricePerPage: 200, estimatedPages: 35, discountValue: 25 });
  else {
    q.pricingDetails.services[0].amount = 14000;
    q.pricingDetails.seo.monthlyCharges = 5000;
    q.pricingDetails.maintenance.subsequentAmount = 6000;
  }
  return q;
}
test('catalogue pricing, scenarios and final billing recalculate from completed pages', () => {
  const q = sample();
  q.pricingDetails.actualPages = 32;
  const result = validateQuotation(q);
  assert.equal(result.subtotal, 7000);
  assert.equal(result.discount, 1750);
  assert.equal(result.grandTotal, 5250);
  assert.deepEqual(
    result.totals.scenarios.map((s) => s.grandTotal),
    [4500, 4800, 5250],
  );
  assert.equal(result.totals.finalBilling.grandTotal, 4800);
});
test('fixed discounts, extra charges and tax use consistent final-page calculations', () => {
  const q = sample();
  Object.assign(q.pricingDetails, {
    discountType: 'fixed',
    discountValue: 1000,
    additionalCharges: 100,
    actualPages: 2,
  });
  q.taxPercent = 18;
  const result = validateQuotation(q);
  assert.equal(result.grandTotal, 7198);
  assert.equal(result.totals.finalBilling.discount, 400);
  assert.equal(result.totals.finalBilling.grandTotal, 118);
});
test('website included services and optional recurring SEO stay separate', () => {
  const q = sample('website');
  q.pricingDetails.services[1].amount = 9999;
  const result = validateQuotation(q);
  assert.equal(result.grandTotal, 14000);
  assert.equal(result.totals.paymentAllocated, 14000);
  assert.deepEqual(
    result.totals.paymentSchedule.map((s) => s.amount),
    [7000, 7000],
  );
});
test('explicit SEO, infrastructure extras and maintenance charges have clear totals', () => {
  const q = sample('website');
  q.pricingDetails.seo.addToDevelopment = true;
  Object.assign(q.pricingDetails.infrastructure[0], { mode: 'Extra', amount: 1000 });
  Object.assign(q.pricingDetails.infrastructure[1], { mode: 'Quoted Separately', amount: 50000 });
  Object.assign(q.pricingDetails.maintenance, { firstYear: 'Extra', firstYearAmount: 2000 });
  q.taxPercent = 18;
  const result = validateQuotation(q);
  assert.equal(result.totals.developmentCost, 21000);
  assert.equal(result.additionalCharges, 1000);
  assert.equal(result.tax, 3960);
  assert.equal(result.grandTotal, 25960);
  assert.equal(result.totals.paymentAllocated, 21000);
});
test('payment allocations must match unless explicitly custom', () => {
  const q = sample('website');
  q.paymentSchedule = [{ label: 'Advance', mode: 'fixed', value: 5000 }];
  assert.throws(() => validateQuotation(q), /Payment allocations/);
  q.customPaymentSchedule = true;
  assert.equal(validateQuotation(q).totals.paymentAllocated, 5000);
});
test('percentage stage rounding preserves the exact development cost', () => {
  const q = sample('website');
  q.pricingDetails.services[0].amount = 0.01;
  const result = validateQuotation(q);
  assert.equal(result.totals.paymentAllocated, 0.01);
});
test('backend ignores forged totals and client snapshot edits are independent', () => {
  const client = { name: 'Original', phone: '9876543210', address: 'Street', city: 'City' };
  const q = sample();
  q.clientSnapshot = clientSnapshot(client);
  q.clientSnapshot.name = 'Quotation Contact';
  q.grandTotal = 1;
  assert.equal(validateQuotation(q).grandTotal, 5250);
  assert.equal(client.name, 'Original');
});
test('invalid prices, dates, discounts, pages and oversized descriptions are rejected', () => {
  const invalid = [
    (q) => {
      q.pricingDetails.pricePerPage = -1;
    },
    (q) => {
      q.pricingDetails.estimatedPages = 2.5;
    },
    (q) => {
      q.pricingDetails.discountValue = 101;
    },
    (q) => {
      q.quotationDate = '2026-02-30';
    },
    (q) => {
      q.validUntil = '2020-01-01';
    },
    (q) => {
      q.sections.scope = 'x'.repeat(8001);
    },
    (q) => {
      q.clientSnapshot.email = 'bad';
    },
    (q) => {
      q.pricingDetails.pricePerPage = Infinity;
    },
  ];
  for (const mutate of invalid) {
    const q = sample();
    mutate(q);
    assert.throws(() => validateQuotation(q), QuotationError);
  }
});
test('WhatsApp numbers normalize Indian and explicit international formats', () => {
  assert.equal(normalizeWhatsApp('98765 43210'), '919876543210');
  assert.equal(normalizeWhatsApp('+44 (7700) 900123'), '447700900123');
  assert.equal(normalizeWhatsApp('0091 9876543210'), '919876543210');
  assert.throws(() => normalizeWhatsApp('123'));
  assert.throws(() => normalizeWhatsApp('9876543210<script>'));
});
test('expiry never overrides accepted or rejected outcomes', () => {
  assert.equal(effectiveStatus({ status: 'Sent', validUntil: '2026-01-01' }, '2026-12-04'), 'Expired');
  assert.equal(effectiveStatus({ status: 'Accepted', validUntil: '2026-01-01' }, '2026-12-04'), 'Accepted');
  assert.equal(effectiveStatus({ status: 'Rejected', validUntil: '2026-01-01' }, '2026-12-04'), 'Rejected');
});
