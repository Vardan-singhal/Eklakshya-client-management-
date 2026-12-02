'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaFileInvoiceDollar, FaFolder, FaGlobe, FaProjectDiagram, FaReceipt, FaSearch, FaUsers } from 'react-icons/fa';
import { useStore } from '../../context/StoreContext';
import { formatCurrency } from '../../lib/format';

export default function GlobalSearch() {
  const { data } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const onClick = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        event.preventDefault();
        inputRef.current?.focus();
      }
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 1) return null;
    const match = (value) => String(value || '').toLowerCase().includes(q);
    const clients = data.clients
      .filter((c) => [c.id, c.name, c.company, c.phone, c.email].some(match))
      .slice(0, 5)
      .map((c) => ({
        group: 'Clients',
        icon: <FaUsers />,
        title: c.company || c.name,
        sub: `${c.id} · ${c.phone || c.email || 'No contact'}`,
        to: `/clients/${c.id}`,
      }));
    const projects = data.projects
      .filter((p) => [p.id, p.name, p.serviceCategory].some(match))
      .slice(0, 5)
      .map((p) => ({
        group: 'Projects',
        icon: <FaProjectDiagram />,
        title: p.name,
        sub: `${p.id} · ${p.serviceCategory}`,
        to: `/projects/${p.id}`,
      }));
    const domains = data.domains
      .filter((d) => match(d.domainName) || match(d.id))
      .slice(0, 4)
      .map((d) => ({ group: 'Domains', icon: <FaGlobe />, title: d.domainName, sub: `${d.id} · expires ${d.expiryDate}`, to: '/domains' }));
    const invoices = data.invoices
      .filter((i) => match(i.invoiceId))
      .slice(0, 4)
      .map((i) => ({ group: 'Invoices', icon: <FaReceipt />, title: i.invoiceId, sub: `Invoice · ${i.issueDate}`, to: '/invoices' }));
    const quotations = data.quotations
      .filter((x) => match(x.quotationId))
      .slice(0, 4)
      .map((x) => ({ group: 'Quotations', icon: <FaFileInvoiceDollar />, title: x.quotationId, sub: `Quotation · ${x.issueDate}`, to: '/quotations' }));
    const expenses = data.expenses
      .filter((e) => match(e.id) || match(e.title))
      .slice(0, 4)
      .map((e) => ({ group: 'Expenses', icon: <FaFolder />, title: e.title, sub: `${e.id} · ${formatCurrency(e.amount)}`, to: '/expenses' }));
    return { clients, projects, domains, invoices, quotations, expenses };
  }, [query, data]);

  const groups = results ? Object.entries(results).filter(([, list]) => list.length) : [];

  return (
    <div className="global-search" ref={wrapRef}>
      <FaSearch className="gs-icon" />
      <input
        ref={inputRef}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder="Search clients, projects, invoices…"
      />
      <span className="gs-kbd">/</span>
      {open && results ? (
        <div className="search-results">
          {groups.length === 0 ? (
            <div style={{ padding: '18px 12px', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
              No matches for “{query}”
            </div>
          ) : (
            groups.map(([group, list]) => (
              <div key={group}>
                <div className="search-group-label">{group}</div>
                {list.map((item, idx) => (
                  <div
                    key={`${group}-${idx}`}
                    className="search-result-item"
                    onClick={() => {
                      navigate(item.to);
                      setOpen(false);
                      setQuery('');
                    }}
                  >
                    <span style={{ color: 'var(--gold-hover)' }}>{item.icon}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600 }}>{item.title}</div>
                      <div className="sr-sub">{item.sub}</div>
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
