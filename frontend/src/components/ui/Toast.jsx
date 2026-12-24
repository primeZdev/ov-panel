import { useCallback, useMemo, useRef, useState } from 'react';
import { ToastContext } from './feedback-context';
import { CheckCircleIcon, AlertIcon, XCircleIcon, CloseIcon } from './Icons';

// Bottom-right toast stack. Replaces window.alert with non-blocking feedback
// that names what happened and disappears on its own.
export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message, tone = 'success', duration = 3200) => {
      if (!message) return;
      const id = ++idRef.current;
      setToasts((list) => [...list.slice(-3), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({
      toast,
      success: (m) => toast(m, 'success'),
      error: (m) => toast(m, 'danger', 5000),
      info: (m) => toast(m, 'info'),
    }),
    [toast]
  );

  const iconFor = (tone) => {
    if (tone === 'danger') return <XCircleIcon size={18} />;
    if (tone === 'info') return <AlertIcon size={18} />;
    return <CheckCircleIcon size={18} />;
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            <span className="toast-icon">{iconFor(t.tone)}</span>
            <span className="toast-message">{t.message}</span>
            <button type="button" className="toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <CloseIcon size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
