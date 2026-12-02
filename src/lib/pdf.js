/*
 * Printable document generation.
 * Renders a branded HTML document and hands it to the browser print dialog,
 * which lets the user save it as a PDF. No server is involved.
 */

const PRINT_CSS = `
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Inter', -apple-system, 'Segoe UI', sans-serif; color: #202020; font-size: 12.5px; margin: 0; }
  .sheet { max-width: 820px; margin: 0 auto; }
  .doc-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; border-bottom: 2px solid #D4AF37; padding-bottom: 16px; }
  .brand { display: flex; gap: 12px; align-items: center; }
  .document-logo { width: 150px; height: 100px; object-fit: contain; flex-shrink: 0; }
  .brand h1 { font-size: 18px; margin: 0 0 2px; font-family: 'Manrope', sans-serif; }
  .brand p { margin: 0; font-size: 11.5px; color: #6b6b6b; line-height: 1.5; }
  .doc-meta { text-align: right; }
  .doc-meta .doc-type { font-family: 'Manrope', sans-serif; font-size: 22px; font-weight: 700; letter-spacing: 0.06em; color: #202020; }
  .doc-meta .doc-no { font-size: 12px; color: #6b6b6b; margin-top: 3px; }
  .doc-meta .doc-no strong { color: #202020; }
  .parties { display: flex; gap: 26px; margin: 20px 0 18px; }
  .party { flex: 1; }
  .party .p-label { font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: #9a9a95; font-weight: 700; margin-bottom: 6px; }
  .party .p-name { font-weight: 700; font-size: 13.5px; margin-bottom: 3px; }
  .party p { margin: 0; font-size: 11.5px; color: #555; line-height: 1.6; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  thead th { background: #F7F7F5; text-align: left; font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #777; padding: 9px 10px; border-bottom: 1px solid #E2E2DD; }
  tbody td { padding: 10px; border-bottom: 1px solid #EAEAEA; vertical-align: top; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .totals { margin-top: 16px; display: flex; justify-content: flex-end; }
  .totals table { width: 280px; }
  .totals td { padding: 6px 10px; border: none; }
  .totals tr.grand td { border-top: 2px solid #202020; font-weight: 700; font-size: 14px; padding-top: 9px; }
  .section { margin-top: 24px; }
  .section h3 { font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: #9a9a95; margin: 0 0 6px; border-left: 3px solid #D4AF37; padding-left: 8px; }
  .section p { margin: 0; font-size: 11.5px; color: #555; line-height: 1.65; white-space: pre-line; }
  .sign { display: flex; justify-content: space-between; gap: 40px; margin-top: 46px; }
  .sign div { flex: 1; border-top: 1px solid #EAEAEA; padding-top: 8px; font-size: 11.5px; color: #777; }
  .sign div:last-child { text-align: right; }
  .foot-note { margin-top: 30px; padding-top: 12px; border-top: 1px solid #EAEAEA; font-size: 10.5px; color: #9a9a95; text-align: center; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; background: #F7F0DA; color: #8a6f16; font-size: 11px; font-weight: 700; }
`;

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printDocument({ title = 'Document', body }) {
  if (typeof window === 'undefined') return false;
  const win = window.open('', '_blank', 'width=960,height=900');
  if (!win) return false;
  win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>${escapeHtml(title)}</title><style>${PRINT_CSS}</style></head><body><div class="sheet">${body}</div><script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script></body></html>`);
  win.document.close();
  return true;
}

const money = (value, symbol = '₹') =>
  `${symbol}${Math.round(Number(value) || 0).toLocaleString('en-IN')}`;

function brandBlock(settings) {
  const b = settings?.business || {};
  return `<div class="brand">
    <img class="document-logo" src="/full-logo.webp" alt="Eklakshya Solutions" width="150" height="100" />
    <div>
      <h1>${escapeHtml(b.name || 'Eklakshya Solutions')}</h1>
      <p>${escapeHtml(b.address || '')}<br/>${escapeHtml(b.phone || '')}${b.email ? ` &nbsp;|&nbsp; ${escapeHtml(b.email)}` : ''}${b.website ? `<br/>${escapeHtml(b.website)}` : ''}</p>
    </div>
  </div>`;
}

function partyBlock(label, name, lines) {
  return `<div class="party"><div class="p-label">${escapeHtml(label)}</div><div class="p-name">${escapeHtml(name || '—')}</div><p>${lines
    .filter(Boolean)
    .map((l) => escapeHtml(l))
    .join('<br/>')}</p></div>`;
}

function itemsTable(items) {
  const rows = (items || [])
    .map(
      (item, idx) => `<tr>
        <td style="width:28px;color:#9a9a95">${idx + 1}</td>
        <td>${escapeHtml(item.description)}</td>
        <td class="num">${Number(item.qty) || 0}</td>
        <td class="num">${money(item.unitPrice)}</td>
        <td class="num">${item.discount ? `- ${money(item.discount)}` : '—'}</td>
        <td class="num">${Number(item.gst) || 0}%</td>
        <td class="num">${money((Number(item.qty) || 0) * (Number(item.unitPrice) || 0) - (Number(item.discount) || 0))}</td>
      </tr>`,
    )
    .join('');
  return `<table>
    <thead><tr><th>#</th><th>Description</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Discount</th><th class="num">GST</th><th class="num">Amount</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="7">No line items</td></tr>'}</tbody>
  </table>`;
}

function totalsBlock(subtotal, taxTotal, grandTotal, symbol, extra) {
  return `<div class="totals"><table>
    <tr><td>Subtotal</td><td class="num">${money(subtotal, symbol)}</td></tr>
    <tr><td>Tax (GST)</td><td class="num">${money(taxTotal, symbol)}</td></tr>
    ${extra || ''}
    <tr class="grand"><td>Total</td><td class="num">${money(grandTotal, symbol)}</td></tr>
  </table></div>`;
}

export function buildQuotationHtml({ quotation, client, project, totals, settings }) {
  const symbol = settings?.app?.currencySymbol || '₹';
  return `<div class="doc-head">
      ${brandBlock(settings)}
      <div class="doc-meta">
        <div class="doc-type">QUOTATION</div>
        <div class="doc-no">No. <strong>${escapeHtml(quotation.quotationId || quotation.id)}</strong></div>
        <div class="doc-no">Issued: ${escapeHtml(quotation.issueDate || '')}</div>
        <div class="doc-no">Valid till: ${escapeHtml(quotation.validityDate || '')}</div>
        <div style="margin-top:8px"><span class="badge">${escapeHtml(quotation.status || 'Draft')}</span></div>
      </div>
    </div>
    <div class="parties">
      ${partyBlock('Quotation for', client?.company || client?.name, [
        client?.name && client?.company ? `Attn: ${client.name}` : '',
        client?.address,
        [client?.city, client?.state, client?.pincode].filter(Boolean).join(', '),
        client?.phone,
        client?.email,
        client?.gstin ? `GSTIN: ${client.gstin}` : '',
      ])}
      ${partyBlock('Project reference', project?.name, [
        project?.serviceCategory,
        project ? `Project ID: ${project.id}` : '',
        project?.startDate ? `Start: ${project.startDate}` : '',
      ])}
    </div>
    ${itemsTable(quotation.items)}
    ${totalsBlock(totals.subtotal, totals.taxTotal, totals.grandTotal, symbol)}
    <div class="section"><h3>Payment terms</h3><p>${escapeHtml(quotation.paymentTerms || settings?.app?.defaultPaymentTerms || '')}</p></div>
    <div class="section"><h3>Terms &amp; conditions</h3><p>${escapeHtml(quotation.termsAndConditions || '')}</p></div>
    ${quotation.notes ? `<div class="section"><h3>Notes</h3><p>${escapeHtml(quotation.notes)}</p></div>` : ''}
    <div class="sign"><div>For ${escapeHtml(settings?.business?.name || 'Eklakshya Solutions')}<br/><br/>Authorised signatory</div><div>Accepted by client</div></div>
    <div class="foot-note">This is a computer generated document generated from Eklakshya Business Manager.</div>`;
}

export function buildInvoiceHtml({ invoice, client, project, totals, amountPaid, settings }) {
  const symbol = settings?.app?.currencySymbol || '₹';
  const outstanding = Math.max(0, (totals.grandTotal || 0) - (amountPaid || 0));
  return `<div class="doc-head">
      ${brandBlock(settings)}
      <div class="doc-meta">
        <div class="doc-type">INVOICE</div>
        <div class="doc-no">No. <strong>${escapeHtml(invoice.invoiceId || invoice.id)}</strong></div>
        <div class="doc-no">Invoice date: ${escapeHtml(invoice.issueDate || '')}</div>
        <div class="doc-no">Due date: ${escapeHtml(invoice.dueDate || '')}</div>
        <div style="margin-top:8px"><span class="badge">${escapeHtml(invoice.status || 'Unpaid')}</span></div>
      </div>
    </div>
    <div class="parties">
      ${partyBlock('Billed to', client?.company || client?.name, [
        client?.name && client?.company ? `Attn: ${client.name}` : '',
        client?.address,
        [client?.city, client?.state, client?.pincode].filter(Boolean).join(', '),
        client?.phone,
        client?.email,
        client?.gstin ? `GSTIN: ${client.gstin}` : '',
      ])}
      ${partyBlock('Project reference', project?.name, [
        project?.serviceCategory,
        project ? `Project ID: ${project.id}` : '',
      ])}
    </div>
    ${itemsTable(invoice.items)}
    ${totalsBlock(
      totals.subtotal,
      totals.taxTotal,
      totals.grandTotal,
      symbol,
      `<tr><td>Amount paid</td><td class="num">${money(amountPaid, symbol)}</td></tr>
       <tr><td>Balance due</td><td class="num">${money(outstanding, symbol)}</td></tr>`,
    )}
    <div class="section"><h3>Payment terms</h3><p>${escapeHtml(invoice.termsAndConditions || settings?.app?.defaultPaymentTerms || '')}</p></div>
    ${invoice.notes ? `<div class="section"><h3>Notes</h3><p>${escapeHtml(invoice.notes)}</p></div>` : ''}
    <div class="sign"><div>For ${escapeHtml(settings?.business?.name || 'Eklakshya Solutions')}<br/><br/>Authorised signatory</div><div>Received by</div></div>
    <div class="foot-note">This is a computer generated invoice generated from Eklakshya Business Manager.</div>`;
}

export function buildReceiptHtml({ payment, client, project, settings }) {
  const symbol = settings?.app?.currencySymbol || '₹';
  return `<div class="doc-head">
      ${brandBlock(settings)}
      <div class="doc-meta">
        <div class="doc-type">PAYMENT RECEIPT</div>
        <div class="doc-no">No. <strong>${escapeHtml(payment.id)}</strong></div>
        <div class="doc-no">Date: ${escapeHtml(payment.date || '')}</div>
      </div>
    </div>
    <div class="parties">
      ${partyBlock('Received from', client?.company || client?.name, [
        client?.address,
        client?.phone,
        client?.email,
      ])}
      ${partyBlock('Payment details', project?.name, [
        `Type: ${payment.type}`,
        `Mode: ${payment.mode}`,
        payment.transactionId ? `Transaction / UTR: ${payment.transactionId}` : '',
        payment.referenceNumber ? `Reference: ${payment.referenceNumber}` : '',
        project ? `Project ID: ${project.id}` : '',
      ])}
    </div>
    <div class="totals"><table>
      <tr class="grand"><td>Amount received</td><td class="num">${money(payment.amount, symbol)}</td></tr>
    </table></div>
    ${payment.notes ? `<div class="section"><h3>Notes</h3><p>${escapeHtml(payment.notes)}</p></div>` : ''}
    <div class="sign"><div>For ${escapeHtml(settings?.business?.name || 'Eklakshya Solutions')}<br/><br/>Authorised signatory</div><div>Received by</div></div>
    <div class="foot-note">This is a computer generated receipt generated from Eklakshya Business Manager.</div>`;
}
