/* Formatting + small pure helpers shared across modules. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const str = String(value).trim();
  if (!str) return null;
  // Date-only strings are parsed manually to avoid timezone shifts.
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function toDateInput(value) {
  const d = toDate(value);
  if (!d) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function formatDate(value, fallback = '—') {
  const d = toDate(value);
  if (!d) return fallback;
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateShort(value) {
  const d = toDate(value);
  if (!d) return '—';
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]}`;
}

export function formatMonthYear(value) {
  const d = toDate(value);
  if (!d) return '—';
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateTime(value) {
  const d = toDate(value);
  if (!d) return '—';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${formatDate(d)}, ${hh}:${mm}`;
}

export function daysBetween(from, to) {
  const a = toDate(from);
  const b = toDate(to);
  if (!a || !b) return null;
  const start = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const end = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((end - start) / 86400000);
}

export function daysUntil(value) {
  return daysBetween(new Date(), value);
}

export function todayISO() {
  return toDateInput(new Date());
}

export function addDaysISO(days, base) {
  const d = toDate(base) || new Date();
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  return toDateInput(next);
}

export function monthKey(value) {
  const d = toDate(value);
  if (!d) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(key) {
  if (!key) return '';
  const [year, month] = key.split('-');
  return `${MONTHS[Number(month) - 1]} ${String(year).slice(2)}`;
}

export function lastNMonths(n, base) {
  const end = toDate(base) || new Date();
  const out = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(end.getFullYear(), end.getMonth() - i, 1);
    out.push(monthKey(d));
  }
  return out;
}

export function formatCurrency(value, options = {}) {
  const { symbol = '₹', compact = false, decimals = 0 } = options;
  const num = Number(value) || 0;
  if (compact) {
    const abs = Math.abs(num);
    if (abs >= 10000000) return `${num < 0 ? '-' : ''}${symbol}${(abs / 10000000).toFixed(2)}Cr`;
    if (abs >= 100000) return `${num < 0 ? '-' : ''}${symbol}${(abs / 100000).toFixed(2)}L`;
    if (abs >= 1000) return `${num < 0 ? '-' : ''}${symbol}${(abs / 1000).toFixed(1)}K`;
  }
  return `${num < 0 ? '-' : ''}${symbol}${Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatNumber(value) {
  return (Number(value) || 0).toLocaleString('en-IN');
}

export function initials(name) {
  if (!name) return '—';
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

export function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function sum(list, pick = (x) => x) {
  return (list || []).reduce((acc, item) => acc + (Number(pick(item)) || 0), 0);
}

export function groupBy(list, keyFn) {
  const map = {};
  (list || []).forEach((item) => {
    const key = keyFn(item);
    if (!map[key]) map[key] = [];
    map[key].push(item);
  });
  return map;
}

export function unique(list) {
  return Array.from(new Set((list || []).filter(Boolean)));
}

export function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function toCSV(headers, rows) {
  const head = headers.map((h) => csvEscape(h.label ?? h)).join(',');
  const body = (rows || [])
    .map((row) =>
      headers
        .map((h) => csvEscape(typeof h.value === 'function' ? h.value(row) : row[h.key]))
        .join(','),
    )
    .join('\n');
  return `${head}\n${body}`;
}

export function downloadText(filename, content, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCSV(filename, headers, rows) {
  downloadText(filename, toCSV(headers, rows));
}

/* Lightweight CSV parser (handles quoted cells, escaped quotes). */
export function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

export function csvRowsToObjects(rows) {
  if (!rows.length) return [];
  const headers = rows[0].map((h) => String(h).trim());
  return rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = r[i] === undefined ? '' : String(r[i]).trim();
    });
    return obj;
  });
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function pluralize(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural || `${singular}s`}`;
}
