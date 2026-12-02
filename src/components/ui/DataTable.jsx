'use client';

import { useMemo, useState } from 'react';
import {
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaSearch,
  FaSort,
  FaSortDown,
  FaSortUp,
  FaTable,
  FaThLarge,
} from 'react-icons/fa';
import { EmptyState } from './Card';

function normalize(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  return String(value).toLowerCase();
}

export default function DataTable({
  columns = [],
  rows = [],
  rowKey = (row) => row.id,
  searchText,
  searchPlaceholder = 'Search records…',
  toolbar = null,
  onExport = null,
  exportLabel = 'Export CSV',
  pageSize = 10,
  initialSort = null,
  emptyState = {},
  renderCard = null,
  actions = null,
  onRowClick = null,
  dense = false,
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);
  const [view, setView] = useState('table');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows;
    if (q && searchText) list = list.filter((row) => normalize(searchText(row)).includes(q));
    if (sort && sort.key) {
      const column = columns.find((c) => c.key === sort.key);
      list = [...list].sort((a, b) => {
        const av = column?.sortValue ? column.sortValue(a) : a[sort.key];
        const bv = column?.sortValue ? column.sortValue(b) : b[sort.key];
        if (av === bv) return 0;
        if (av === undefined || av === null || av === '') return 1;
        if (bv === undefined || bv === null || bv === '') return -1;
        const result = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv), undefined, { numeric: true });
        return sort.dir === 'asc' ? result : -result;
      });
    }
    return list;
  }, [rows, query, sort, columns, searchText]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = renderCard ? filtered : filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const toggleSort = (key) => {
    setPage(1);
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' };
      if (prev.dir === 'asc') return { key, dir: 'desc' };
      return null;
    });
  };

  const renderActions = (row) => (actions ? actions(row) : null);

  return (
    <section className="bm-panel">
      <div className="table-toolbar">
        <div className="toolbar-search">
          <FaSearch style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted-2)' }} className="ts-icon" />
          <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder={searchPlaceholder} />
        </div>
        {toolbar}
        <div className="spacer" />
        {renderCard ? (
          <div className="view-toggle">
            <button type="button" className={view === 'table' ? 'active' : ''} onClick={() => setView('table')} title="Table view">
              <FaTable />
            </button>
            <button type="button" className={view === 'card' ? 'active' : ''} onClick={() => setView('card')} title="Card view">
              <FaThLarge />
            </button>
          </div>
        ) : null}
        {onExport ? (
          <button type="button" className="btn btn-sm btn-outline-soft" onClick={onExport}>
            <FaDownload /> {exportLabel}
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={emptyState.icon}
          title={emptyState.title || 'No records found'}
          message={emptyState.message || 'Try adjusting your search or filters.'}
          action={emptyState.action}
        />
      ) : view === 'card' && renderCard ? (
        <div className="bm-panel-body">
          <div className="grid-cards g-3">{pageRows.map((row) => renderCard(row))}</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="bm-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className={column.sortable === false ? '' : 'sortable'}
                    style={{ width: column.width, textAlign: column.align || 'left' }}
                    onClick={() => column.sortable === false ? undefined : toggleSort(column.key)}
                  >
                    {column.header}
                    {column.sortable !== false && sort?.key === column.key ? (
                      <span className="sort-ind">{sort.dir === 'asc' ? <FaSortUp /> : <FaSortDown />}</span>
                    ) : column.sortable !== false ? (
                      <span className="sort-ind">
                        <FaSort />
                      </span>
                    ) : null}
                  </th>
                ))}
                {actions ? <th className="cell-actions" style={{ width: 120 }}>Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  style={onRowClick ? { cursor: 'pointer' } : undefined}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`${column.className || ''} ${column.align === 'right' ? 'text-right' : ''} ${column.nowrap ? 'nowrap' : ''}`}
                    >
                      {column.render ? column.render(row) : row[column.key] ?? '—'}
                    </td>
                  ))}
                  {actions ? (
                    <td className="cell-actions" onClick={(e) => e.stopPropagation()}>
                      <div className="row-actions">{renderActions(row)}</div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > 0 ? (
        <div className="table-footer">
          <span>
            Showing {view === 'card' ? filtered.length : (currentPage - 1) * pageSize + 1}–
            {Math.min(currentPage * pageSize, filtered.length)} of {filtered.length} records
          </span>
          <div className="pagination">
            <button type="button" className="page-btn" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>
              <FaChevronLeft />
            </button>
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              const pageNo = totalPages <= 7 ? i + 1 : Math.max(1, Math.min(totalPages - 6, currentPage - 3)) + i;
              if (pageNo > totalPages) return null;
              return (
                <button
                  key={pageNo}
                  type="button"
                  className={`page-btn ${pageNo === currentPage ? 'active' : ''}`}
                  onClick={() => setPage(pageNo)}
                >
                  {pageNo}
                </button>
              );
            })}
            <button type="button" className="page-btn" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>
              <FaChevronRight />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
