'use client';

import { useEffect, useRef, useState } from 'react';

export default function Menu({ trigger, children, align = 'right', width = 220 }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="menu-wrap" ref={ref}>
      <span onClick={() => setOpen((v) => !v)}>{trigger}</span>
      {open ? (
        <div className={`menu-pop ${align === 'left' ? 'left' : ''}`} style={{ width }}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function MenuItem({ icon, children, onClick, danger = false, disabled = false }) {
  return (
    <button type="button" className={`menu-item ${danger ? 'danger' : ''}`} onClick={onClick} disabled={disabled}>
      {icon ? <span style={{ width: 14, display: 'inline-block' }}>{icon}</span> : null}
      {children}
    </button>
  );
}

export function MenuSeparator() {
  return <div className="menu-sep" />;
}

export function MenuHeader({ children }) {
  return <div className="menu-header">{children}</div>;
}
