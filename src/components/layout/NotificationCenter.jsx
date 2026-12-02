'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaBell, FaCheckDouble, FaRegBell } from 'react-icons/fa';
import { useStore } from '../../context/StoreContext';
import { buildNotifications } from '../../services/selectors';
import { formatDate } from '../../lib/format';

const READ_KEY = 'eklakshya_bm:v1:readNotifications';

const LEVEL_STYLE = {
  danger: { background: 'var(--danger-soft)', color: 'var(--danger)' },
  warning: { background: 'var(--warning-soft)', color: '#b4761a' },
  info: { background: 'var(--info-soft)', color: 'var(--info)' },
};

export default function NotificationCenter() {
  const { data, settings } = useStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState([]);
  const wrapRef = useRef(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(READ_KEY);
      if (stored) setReadIds(JSON.parse(stored));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const notifications = useMemo(() => buildNotifications(data, settings), [data, settings]);
  const unread = notifications.filter((n) => !readIds.includes(n.id));

  const persist = (ids) => {
    setReadIds(ids);
    try {
      window.localStorage.setItem(READ_KEY, JSON.stringify(ids));
    } catch {
      /* ignore */
    }
  };

  const markAllRead = () => persist(notifications.map((n) => n.id));

  const openItem = (item) => {
    persist([...readIds, item.id]);
    setOpen(false);
    navigate(item.link);
  };

  return (
    <div className="menu-wrap" ref={wrapRef}>
      <button type="button" className="icon-btn" onClick={() => setOpen((v) => !v)} aria-label="Notifications">
        <FaBell />
        {unread.length ? <span className="dot-badge">{unread.length > 99 ? '99+' : unread.length}</span> : null}
      </button>
      {open ? (
        <div className="menu-pop" style={{ width: 340, padding: 0, maxHeight: 460, overflowY: 'auto' }}>
          <div className="d-flex align-items-center justify-content-between px-3 pt-3 pb-2">
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Notifications</div>
              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{unread.length} unread of {notifications.length}</div>
            </div>
            <button type="button" className="btn btn-sm btn-quiet" onClick={markAllRead}>
              <FaCheckDouble /> Mark read
            </button>
          </div>
          <div className="menu-sep" />
          {notifications.length === 0 ? (
            <div style={{ padding: '26px 16px', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
              <FaRegBell style={{ fontSize: 20, color: 'var(--muted-2)', marginBottom: 8 }} />
              <div>No reminders right now.</div>
            </div>
          ) : (
            notifications.slice(0, 40).map((item) => (
              <div
                key={item.id}
                className={`notif-item ${readIds.includes(item.id) ? '' : 'unread'}`}
                onClick={() => openItem(item)}
              >
                <div className="ni-icon" style={LEVEL_STYLE[item.level]}>
                  <FaBell />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="notif-title">{item.title}</div>
                  <div className="notif-meta">{item.message}</div>
                  <div className="notif-meta" style={{ color: 'var(--muted-2)' }}>
                    {item.type} · {formatDate(item.date)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
