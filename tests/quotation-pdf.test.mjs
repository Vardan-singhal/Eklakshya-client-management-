import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas, DOMMatrix, ImageData, Path2D } from '@napi-rs/canvas';
import fs from 'node:fs/promises';
import { newQuotation, validateQuotation } from '../src/lib/quotations/model.mjs';
import { renderQuotationPdf } from '../src/lib/server/quotation-pdf.mjs';
Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');

function sample(type) {
  const q = newQuotation(type);
  q.clientId = 'test';
  q.clientSnapshot.name = 'Test Client';
  q.internalNotes = 'SECRET INTERNAL NOTE';
  if (type === 'catalogue')
    Object.assign(q.pricingDetails, { pricePerPage: 200, estimatedPages: 35, discountValue: 25 });
  else q.pricingDetails.services[0].amount = 14000;
  return q;
}
async function inspect(input, output) {
  const q = { ...validateQuotation(input), quotationNumber: 'EKS/TEST/12/001', revision: 1 };
  const buffer = await renderQuotationPdf(q);
  await fs.mkdir(output, { recursive: true });
  await fs.writeFile(`${output}/quotation.pdf`, buffer);
  const task = getDocument({ data: new Uint8Array(buffer), useSystemFonts: true });
  const document = await task.promise;
  let text = '';
  for (let i = 1; i <= document.numPages; i++) {
    const page = await document.getPage(i),
      viewport = page.getViewport({ scale: 1.35 });
    assert.ok(Math.abs(page.view[2] - 595.28) < 1);
    assert.ok(Math.abs(page.view[3] - 841.89) < 1);
    const content = await page.getTextContent();
    const pageText = content.items.map((item) => item.str).join(' ');
    assert.ok(
      pageText.includes(`Page ${i} of ${document.numPages}`),
      `Missing footer on page ${i}: ${pageText.slice(-160)}`,
    );
    for (const item of content.items) {
      if (!item.str.trim()) continue;
      assert.ok(
        item.transform[4] >= 40 && item.transform[4] + item.width <= 555,
        `Text outside horizontal margins: ${item.str}`,
      );
      assert.ok(item.transform[5] > 15 && item.transform[5] < 810, `Text outside page margins: ${item.str}`);
    }
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    await fs.writeFile(`${output}/page-${i}.png`, canvas.toBuffer('image/png'));
    text += pageText;
  }
  assert.ok(!text.includes('SECRET INTERNAL NOTE'));
  assert.ok(text.includes('₹'));
  const pages = document.numPages;
  await task.destroy();
  return { pages, text };
}
for (const type of ['catalogue', 'website'])
  test(`${type} reference-sized quotation renders as two A4 pages with currency and footers`, async () => {
    const result = await inspect(sample(type), `tmp/pdfs/verified-${type}`);
    assert.equal(result.pages, 2);
    assert.ok(result.text.includes('Client Acceptance:'));
  });
test('long dynamic content flows across additional pages without clipping', async () => {
  const q = sample('website');
  q.sections.packageIncludes = Array.from(
    { length: 80 },
    (_, i) =>
      `Requirement ${i + 1}: ${'Responsive product details and accessible customer workflows. '.repeat(3)}`,
  )
    .join('\n')
    .slice(0, 7900);
  q.sections.acceptance = 'Final acceptance clause. '.repeat(250) + 'END-OF-LONG-ACCEPTANCE';
  q.pricingDetails.services = Array.from({ length: 12 }, (_, i) => ({
    description: `Service ${i + 1}: ${'Detailed delivery scope. '.repeat(18)}`,
    mode: 'Paid',
    amount: 1000,
  }));
  const result = await inspect(q, 'tmp/pdfs/verified-long');
  assert.ok(result.pages > 2);
  assert.ok(result.text.includes('END-OF-LONG-ACCEPTANCE'));
});

test('general service PDF shows the chosen service without unrelated website sections', async () => {
  const q = newQuotation('service', 'Mobile Application Development');
  q.clientId = 'test';
  q.clientSnapshot.name = 'Service Client';
  q.pricingDetails.services[0].amount = 25000;
  const result = await inspect(q, 'tmp/pdfs/verified-service');
  assert.ok(result.text.includes('MOBILE APPLICATION DEVELOPMENT'));
  assert.ok(result.text.includes('25,000.00'));
  assert.ok(result.text.includes('Client Acceptance:'));
  assert.ok(!result.text.includes('Website Maintenance Charges'));
  assert.ok(!result.text.includes('Domain & Server'));
});
