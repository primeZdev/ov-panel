import { useState } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import LoadingButton from './LoadingButton';
import { useToast } from './ui/feedback-context';
import {
  UserIcon,
  CloseIcon,
  AlertIcon,
} from './ui/Icons';

const AddUserModal = ({ onClose, onUserAdded }) => {
  const [name, setName] = useState('');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const total = bytesFromGB(totalTraffic);
      const expiryDate = parseExpiryInput(expiryInput);
      if (!expiryDate) {
        setError(t('expiryRequired'));
        setIsLoading(false);
        return;
      }
      const payload = { name, expiry_date: expiryDate, total };
      const response = await apiClient.post('/users/', payload);
      if (response.data.success) {
        toast.success(t('userCreatedSuccess'));
        onUserAdded();
      } else {
        setError(response.data.msg);
      }
    } catch (err) {
      setError(err.response?.data?.detail || t('userCreateFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={t('modal_createUserTitle')} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-heading">
            <div className="modal-heading-icon"><UserIcon size={18} /></div>
            <div className="modal-heading-text">
              <h3>{t('modal_createUserTitle')}</h3>
              <span className="modal-heading-sub">{t('modal_createUserSubtitle')}</span>
            </div>
          </div>
          <button type="button" onClick={onClose} className="modal-close" aria-label={t('cancelButton')}>
            <CloseIcon size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} noValidate>
          <div className="input-group">
            <label htmlFor="new-user-name">{t('username')}</label>
            <input
              type="text"
              id="new-user-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={3}
              maxLength={10}
              autoComplete="off"
              autoFocus
            />
          </div>

          <div className="input-group">
            <label htmlFor="new-user-expiry">{t('modal_expiryDate')}</label>
            <input
              type="text"
              id="new-user-expiry"
              value={expiryInput}
              onChange={(e) => setExpiryInput(e.target.value)}
              required
              placeholder={t('modal_expiryPlaceholder')}
              autoComplete="off"
            />
            <small className="input-hint">{t('modal_expiryHint')}</small>
          </div>

          <div className="input-group">
            <label htmlFor="new-user-total">{t('modal_totalTraffic')}</label>
            <div className="input-with-unit">
              <input
                type="number"
                id="new-user-total"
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

          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">{t('cancelButton')}</button>
            <LoadingButton isLoading={isLoading} type="submit" className="btn btn-primary">
              {t('createUserButton')}
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddUserModal;
