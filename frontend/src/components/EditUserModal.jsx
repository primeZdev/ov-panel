import { useState, useEffect } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import LoadingButton from './LoadingButton';
import { useToast } from './ui/feedback-context';
import { EditIcon, CloseIcon, AlertIcon } from './ui/Icons';

const EditUserModal = ({ user, onClose, onUserUpdated }) => {
  const [expiryInput, setExpiryInput] = useState('');
  const [totalTraffic, setTotalTraffic] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { t } = useTranslation();
  const toast = useToast();

  const bytesFromGB = (value) => {
    const cleaned = value?.toString().trim();
    if (!cleaned) return null;
    const parsed = parseFloat(cleaned);
    return Number.isNaN(parsed) ? null : Math.round(parsed * 1024 * 1024 * 1024);
  };

  const gbFromBytes = (bytes) => {
    if (bytes === null || bytes === undefined) return '';
    const gb = Number(bytes) / 1024 / 1024 / 1024;
    if (!Number.isFinite(gb)) return '';
    return parseFloat(gb.toFixed(2)).toString().replace(/\.00$/, '');
  };

  const parseExpiryInput = (input) => {
    const trimmed = input?.toString().trim();
    if (!trimmed) return null;
    const asNumber = parseInt(trimmed, 10);
    if (!Number.isNaN(asNumber) && trimmed === asNumber.toString()) {
      const date = new Date();
      date.setDate(date.getDate() + asNumber);
      return date.toISOString().split('T')[0];
    }
    return trimmed;
  };

  useEffect(() => {
    if (user && user.expiry_date) {
      const date = new Date(user.expiry_date);
      setExpiryInput(date.toISOString().split('T')[0]);
    }
    if (user) {
      setTotalTraffic(gbFromBytes(user.total));
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const expiryDate = parseExpiryInput(expiryInput);
    if (!expiryDate) {
      setError(t('expiryRequired'));
      setIsLoading(false);
      return;
    }

    const payload = { name: user.name, expiry_date: expiryDate, total: bytesFromGB(totalTraffic) };

    try {
      const response = await apiClient.put(`/users/${user.uuid}`, payload);
      if (response.data.success) {
        toast.success(t('userUpdatedSuccess'));
        onUserUpdated();
      } else {
        setError(response.data.msg || t('userUpdateFailed'));
      }
    } catch (err) {
      setError(err.response?.data?.detail || t('userUpdateFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={t('modal_editUserTitle')} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-heading">
            <div className="modal-heading-icon"><EditIcon size={18} /></div>
            <div className="modal-heading-text">
              <h3>{t('modal_editUserTitle')}</h3>
              <span className="modal-heading-sub">{user.name}</span>
            </div>
          </div>
          <button type="button" onClick={onClose} className="modal-close" aria-label={t('cancelButton')}>
            <CloseIcon size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
          <div className="input-group">
            <label htmlFor="edit-user-name">{t('username')}</label>
            <input type="text" id="edit-user-name" value={user.name} disabled />
          </div>

          <div className="input-group">
            <label htmlFor="edit-user-expiry">{t('modal_expiryDate')}</label>
            <input
              type="text"
              id="edit-user-expiry"
              value={expiryInput}
              onChange={(e) => setExpiryInput(e.target.value)}
              required
              placeholder={t('modal_expiryPlaceholder')}
              autoComplete="off"
            />
            <small className="input-hint">{t('modal_expiryHint')}</small>
          </div>

          <div className="input-group">
            <label htmlFor="edit-user-total">{t('modal_totalTraffic')}</label>
            <div className="input-with-unit">
              <input
                type="number"
                id="edit-user-total"
                value={totalTraffic}
                onChange={(e) => setTotalTraffic(e.target.value)}
                min="0"
                step="0.01"
                placeholder="0"
              />
              <span className="input-unit">GB</span>
            </div>
          </div>

          {error && (
            <div className="error-message" role="alert">
              <AlertIcon size={16} />
              <span>{error}</span>
            </div>
          )}

          </div>
          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">{t('cancelButton')}</button>
            <LoadingButton isLoading={isLoading} type="submit" className="btn btn-primary">
              {t('updateUserButton')}
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditUserModal;
