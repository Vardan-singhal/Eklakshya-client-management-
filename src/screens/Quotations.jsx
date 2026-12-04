'use client';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { FaFileInvoiceDollar, FaPlus } from 'react-icons/fa';
import { PageHeader, StatCard, EmptyState } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import { useUi } from '../context/UiContext';
import { useStore } from '../context/StoreContext';
import { quotationApi, quotationFile, saveFile } from '../lib/quotations/api.mjs';
import { QUOTATION_TYPES, STATUSES, money, quotationLabel } from '../lib/quotations/model.mjs';

export default function Quotations() {
  const navigate = useNavigate(),
    [params] = useSearchParams(),
    { toast, confirm } = useUi(),
    { reload, settings } = useStore();
  const [filters, setFilters] = useState({
    search: '',
    type: '',
    service: '',
    status: '',
    from: '',
    to: '',
    sort: 'date',
    direction: 'desc',
    page: 1,
  });
  const [result, setResult] = useState(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [tick, setTick] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      quotationApi(`?${new URLSearchParams(filters)}`)
        .then((data) => {
          if (active) {
            setResult(data);
            setError('');
          }
        })
        .catch((e) => {
          if (active) setError(e.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [filters, tick]);
  const filter = (patch) => setFilters((prev) => ({ ...prev, ...patch, page: 1 }));
  const action = async (q, name) => {
    if (lock.current) return;
    if (
      name === 'delete' &&
      !(await confirm({
        title: 'Delete quotation?',
        message: `${q.quotationNumber} and all its PDF revisions will be permanently deleted.`,
        confirmText: 'Delete',
      }))
    )
      return;
    lock.current = true;
    setBusy(true);
    try {
      if (name === 'download') saveFile(await quotationFile(q));
      else if (name === 'duplicate') {
        const response = await quotationApi(`/${q.id}/duplicate`, {
          method: 'POST',
          headers: { 'Idempotency-Key': crypto.randomUUID() },
          body: '{}',
        });
        reload();
        navigate(`/quotations/${response.quotation.id}/edit`);
      } else {
        await quotationApi(`/${q.id}`, { method: 'DELETE' });
        reload();
        setTick((n) => n + 1);
        toast('success', 'Quotation deleted', q.quotationNumber);
      }
    } catch (e) {
      toast('error', 'Quotation action failed', e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  if (params.get('new')) return <Navigate to="/quotations/new" replace />;
  return (
    <>
      <PageHeader
        title="Quotations"
        subtitle="Client proposals, versioned PDFs and sharing history"
        actions={
          <Link className="btn btn-gold" to="/quotations/new">
            <FaPlus /> Add Quotation
          </Link>
        }
      />
      <div className="quotation-stats">
        {['Total', ...STATUSES].map((status) => (
          <StatCard
            key={status}
            label={status === 'Total' ? 'Total Quotations' : status}
            value={result?.counts?.[status] ?? '—'}
            icon={<FaFileInvoiceDollar />}
            tone={
              status === 'Accepted'
                ? 'success'
                : status === 'Rejected'
                  ? 'danger'
                  : status === 'Expired'
                    ? 'muted'
                    : 'gold'
            }
            onClick={() => filter({ status: status === 'Total' ? '' : status })}
          />
        ))}
      </div>
      <section className="bm-panel">
        <div className="quotation-filters">
          <label>
            Search quotations
            <input
              className="bm-input"
              value={filters.search}
              onChange={(e) => filter({ search: e.target.value })}
              placeholder="Number, client or company"
            />
          </label>
          <label>
            Quotation type
            <select
              className="bm-select"
              value={filters.type}
              onChange={(e) => filter({ type: e.target.value })}
            >
              <option value="">All types</option>
              {Object.entries(QUOTATION_TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Service
            <select
              className="bm-select"
              value={filters.service}
              onChange={(e) => filter({ service: e.target.value })}
            >
              <option value="">All services</option>
              {(settings.serviceCategories || []).map((service) => (
                <option key={service} value={service}>
                  {service}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              className="bm-select"
              value={filters.status}
              onChange={(e) => filter({ status: e.target.value })}
            >
              <option value="">All statuses</option>
              {STATUSES.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
          <label>
            From
            <input
              className="bm-input"
              type="date"
              value={filters.from}
              onChange={(e) => filter({ from: e.target.value })}
            />
          </label>
          <label>
            To
            <input
              className="bm-input"
              type="date"
              min={filters.from}
              value={filters.to}
              onChange={(e) => filter({ to: e.target.value })}
            />
          </label>
          <label>
            Sort
            <select
              className="bm-select"
              value={`${filters.sort}:${filters.direction}`}
              onChange={(e) => {
                const [sort, direction] = e.target.value.split(':');
                filter({ sort, direction });
              }}
            >
              <option value="date:desc">Newest date</option>
              <option value="date:asc">Oldest date</option>
              <option value="amount:desc">Highest amount</option>
              <option value="amount:asc">Lowest amount</option>
            </select>
          </label>
        </div>
        {error && (
          <div className="alert alert-danger m-3" role="alert">
            {error}
            <button className="btn btn-sm btn-outline-soft ms-3" onClick={() => setTick((v) => v + 1)}>
              Retry
            </button>
          </div>
        )}
        {loading && (
          <div className="p-3" role="status">
            Loading quotations…
          </div>
        )}
        {!loading && !error && !result?.quotations.length ? (
          <EmptyState
            icon={<FaFileInvoiceDollar />}
            title="No quotations found"
            message="Create a quotation or adjust the filters."
            action={
              <Link className="btn btn-gold" to="/quotations/new">
                Add Quotation
              </Link>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="bm-table">
              <thead>
                <tr>
                  {[
                    'Quotation Number',
                    'Quotation Type',
                    'Client Name',
                    'Company',
                    'Quotation Date',
                    'Valid Until',
                    'Total Amount',
                    'Status',
                    'Actions',
                  ].map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result?.quotations.map((q) => (
                  <tr key={q.id}>
                    <td>
                      <Link className="id-cell" to={`/quotations/${q.id}`}>
                        {q.quotationNumber}
                      </Link>
                      {q.legacy && <small className="d-block text-muted">Legacy · upgrade on save</small>}
                    </td>
                    <td>{quotationLabel(q)}</td>
                    <td>{q.clientSnapshot.name || 'Unassigned'}</td>
                    <td>{q.clientSnapshot.company || '—'}</td>
                    <td className="nowrap">{q.quotationDate}</td>
                    <td className="nowrap">{q.validUntil}</td>
                    <td className="nowrap">
                      {money(q.grandTotal)}
                      {q.quotationType === 'catalogue' && (
                        <small className="d-block text-muted">Estimated</small>
                      )}
                    </td>
                    <td>
                      <Badge status={q.effectiveStatus} />
                    </td>
                    <td>
                      <div className="quotation-actions">
                        <Link className="btn btn-sm btn-quiet" to={`/quotations/${q.id}`}>
                          View
                        </Link>
                        <Link className="btn btn-sm btn-quiet" to={`/quotations/${q.id}/edit`}>
                          Edit
                        </Link>
                        <button
                          className="btn btn-sm btn-quiet"
                          disabled={busy}
                          onClick={() => action(q, 'download')}
                        >
                          Download PDF
                        </button>
                        <Link className="btn btn-sm btn-quiet" to={`/quotations/${q.id}?share=1`}>
                          Share
                        </Link>
                        <button
                          className="btn btn-sm btn-quiet"
                          disabled={busy}
                          onClick={() => action(q, 'duplicate')}
                        >
                          Duplicate
                        </button>
                        <button
                          className="btn btn-sm btn-quiet text-danger"
                          disabled={busy}
                          onClick={() => action(q, 'delete')}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {result && (
          <div className="table-footer">
            <span>
              {result.total} quotations · Page {result.page} of{' '}
              {Math.max(1, Math.ceil(result.total / result.pageSize))}
            </span>
            <div className="d-flex gap-2">
              <button
                className="btn btn-sm btn-outline-soft"
                disabled={loading || result.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: result.page - 1 }))}
              >
                Previous
              </button>
              <button
                className="btn btn-sm btn-outline-soft"
                disabled={loading || result.page * result.pageSize >= result.total}
                onClick={() => setFilters((f) => ({ ...f, page: result.page + 1 }))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
