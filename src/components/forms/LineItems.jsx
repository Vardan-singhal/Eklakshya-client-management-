'use client';

import { FaPlus, FaTrash } from 'react-icons/fa';
import { documentTotals } from '../../services/selectors';
import { formatCurrency } from '../../lib/format';

export default function LineItems({ items = [], onChange, taxLabel = 'GST' }) {
  const update = (index, patch) => {
    const next = items.map((item, i) => (i === index ? { ...item, ...patch } : item));
    onChange(next);
  };

  const remove = (index) => onChange(items.filter((_, i) => i !== index));

  const add = () =>
    onChange([
      ...items,
      { id: `LI-${Date.now()}`, description: '', qty: 1, unitPrice: 0, discount: 0, gst: 18 },
    ]);

  const totals = documentTotals(items);

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="form-section-title" style={{ margin: 0 }}>
          Line items
        </div>
        <button type="button" className="btn btn-sm btn-outline-soft" onClick={add}>
          <FaPlus /> Add line
        </button>
      </div>

      <div className="table-wrap">
        <table className="bm-table">
          <thead>
            <tr>
              <th style={{ minWidth: 200 }}>Description</th>
              <th style={{ width: 90 }}>Qty</th>
              <th style={{ width: 130 }}>Unit price</th>
              <th style={{ width: 110 }}>Discount</th>
              <th style={{ width: 100 }}>{taxLabel} %</th>
              <th style={{ width: 120 }} className="text-right">Amount</th>
              <th style={{ width: 46 }} />
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={item.id || index}>
                <td>
                  <input
                    className="bm-input"
                    value={item.description}
                    onChange={(e) => update(index, { description: e.target.value })}
                    placeholder="Service or product description"
                  />
                </td>
                <td>
                  <input
                    className="bm-input"
                    type="number"
                    min="0"
                    value={item.qty}
                    onChange={(e) => update(index, { qty: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    className="bm-input"
                    type="number"
                    min="0"
                    value={item.unitPrice}
                    onChange={(e) => update(index, { unitPrice: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    className="bm-input"
                    type="number"
                    min="0"
                    value={item.discount}
                    onChange={(e) => update(index, { discount: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    className="bm-input"
                    type="number"
                    min="0"
                    max="100"
                    value={item.gst}
                    onChange={(e) => update(index, { gst: e.target.value })}
                  />
                </td>
                <td className="text-right cell-num">
                  {formatCurrency((Number(item.qty) || 0) * (Number(item.unitPrice) || 0) - (Number(item.discount) || 0))}
                </td>
                <td className="text-right">
                  <button type="button" className="btn btn-sm btn-icon btn-quiet" onClick={() => remove(index)} title="Remove line">
                    <FaTrash style={{ color: 'var(--danger)' }} />
                  </button>
                </td>
              </tr>
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: 20 }}>
                  No line items yet — add the first one.
                </td>
              </tr>
            ) : null}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5} style={{ textAlign: 'right' }}>
                Subtotal {formatCurrency(totals.subtotal)} · {taxLabel} {formatCurrency(totals.taxTotal)}
              </td>
              <td className="text-right" colSpan={2}>
                Total {formatCurrency(totals.grandTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
