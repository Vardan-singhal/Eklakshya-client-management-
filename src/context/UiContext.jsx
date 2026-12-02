'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { FaCheckCircle, FaExclamationCircle, FaInfoCircle } from 'react-icons/fa';

const UiContext = createContext(null);

let toastSeq = 0;

export function UiProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const confirmResolver = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (type, title, message = '') => {
      toastSeq += 1;
      const id = toastSeq;
      setToasts((prev) => [...prev, { id, type, title, message }]);
      setTimeout(() => dismissToast(id), 4200);
    },
    [dismissToast],
  );

  const confirm = useCallback(
    ({ title = 'Are you sure?', message = '', confirmText = 'Confirm', cancelText = 'Cancel', tone = 'danger' }) =>
      new Promise((resolve) => {
        confirmResolver.current = resolve;
        setConfirmState({ title, message, confirmText, cancelText, tone });
      }),
    [],
  );

  const resolveConfirm = useCallback((value) => {
    setConfirmState(null);
    if (confirmResolver.current) {
      confirmResolver.current(value);
      confirmResolver.current = null;
    }
  }, []);

  const value = useMemo(
    () => ({
      toasts,
      toast,
      dismissToast,
      confirm,
      confirmState,
      resolveConfirm,
      sidebarCollapsed,
      setSidebarCollapsed,
      mobileNavOpen,
      setMobileNavOpen,
    }),
    [toasts, toast, dismissToast, confirm, confirmState, resolveConfirm, sidebarCollapsed, mobileNavOpen],
  );

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi() {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error('useUi must be used inside UiProvider');
  return ctx;
}

export function ToastStack() {
  const { toasts, dismissToast } = useUi();
  if (!toasts.length) return null;
  return (
    <div className="toast-stack">
      {toasts.map((t) => {
        const Icon = t.type === 'error' ? FaExclamationCircle : t.type === 'info' ? FaInfoCircle : FaCheckCircle;
        return (
          <div key={t.id} className={`toast-item ${t.type || 'success'}`} onClick={() => dismissToast(t.id)}>
            <Icon className="ti-icon" />
            <div>
              <div className="ti-title">{t.title}</div>
              {t.message ? <div className="ti-msg">{t.message}</div> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
