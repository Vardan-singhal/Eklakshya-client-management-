'use client';

import { useEffect } from 'react';
import { FaTimes } from 'react-icons/fa';
import { useUi } from '../../context/UiContext';

export function Modal({ open, onClose, title, subtitle, children, footer, size = '' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop-custom"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className={`modal-card ${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-head">
          <div>
            <div className="modal-title">{title}</div>
            {subtitle ? <div className="modal-sub">{subtitle}</div> : null}
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <FaTimes />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer ? <footer className="modal-foot">{footer}</footer> : null}
      </div>
    </div>
  );
}

export function ConfirmDialog() {
  const { confirmState, resolveConfirm } = useUi();
  if (!confirmState) return null;
  return (
    <Modal
      open
      onClose={() => resolveConfirm(false)}
      title={confirmState.title}
      size=""
      footer={
        <>
          <button type="button" className="btn btn-outline-soft" onClick={() => resolveConfirm(false)}>
            {confirmState.cancelText || 'Cancel'}
          </button>
          <button
            type="button"
            className={`btn ${confirmState.tone === 'danger' ? 'btn-danger-soft' : 'btn-gold'}`}
            onClick={() => resolveConfirm(true)}
          >
            {confirmState.confirmText || 'Confirm'}
          </button>
        </>
      }
    >
      <div style={{ fontSize: 13.5, color: 'var(--text-2)', lineHeight: 1.65 }}>{confirmState.message}</div>
    </Modal>
  );
}
