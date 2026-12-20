import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmContext } from './feedback-context';
import { AlertIcon, CloseIcon } from './Icons';

// Promise-based confirm dialog that replaces window.confirm with a styled,
// keyboard-friendly one. Usage: const confirm = useConfirm(); if (!(await confirm({...}))) return;
export const ConfirmProvider = ({ children }) => {
  const [request, setRequest] = useState(null);
  const closeRef = useRef(null);

  const confirm = useCallback(
    (options = {}) =>
      new Promise((resolve) => {
        setRequest({ ...options, resolve });
      }),
    []
  );

  useEffect(() => {
    if (!request) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        request.resolve(false);
        setRequest(null);
      }
    };
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [request]);

  const finish = (value) => {
    request?.resolve(value);
    setRequest(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && finish(false)}>
          <div
            className="modal confirm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-label={request.title || 'Confirm'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-heading">
                <div className={`modal-heading-icon ${request.tone === 'danger' ? 'is-danger' : ''}`}>
                  <AlertIcon size={18} />
                </div>
                <div className="modal-heading-text">
                  <h3>{request.title || 'Confirm'}</h3>
                </div>
              </div>
              <button type="button" className="modal-close" onClick={() => finish(false)} aria-label="Close" ref={closeRef}>
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="modal-body">
              {request.message && <p className="confirm-message">{request.message}</p>}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => finish(false)} autoFocus>
                {request.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                className={`btn ${request.tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => finish(true)}
              >
                {request.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
};
