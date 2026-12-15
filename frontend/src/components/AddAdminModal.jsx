import { useState } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import LoadingButton from './LoadingButton';
import { AlertIcon, CloseIcon, ShieldIcon } from './ui/Icons';
import { useToast } from './ui/feedback-context';

const AddAdminModal = ({ onClose, onAdminCreated }) => {
  const { t } = useTranslation();
  const toast = useToast();
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    max_users: '',
    max_traffic_gb: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!formData.username || !formData.password) {
      setError(t('fillAllFields'));
      return;
    }

    setIsLoading(true);

    try {
      const trafficGB = formData.max_traffic_gb.trim();
      const maxUsers = formData.max_users === '' ? null : Number(formData.max_users);
      const trafficBytes = trafficGB === '' ? null : Math.round(Number(trafficGB) * 1024 ** 3);
      if (
        (maxUsers !== null && (!Number.isSafeInteger(maxUsers) || maxUsers < 0)) ||
        (trafficBytes !== null && (!Number.isSafeInteger(trafficBytes) || trafficBytes < 0))
      ) {
        setError(t('invalidAdminQuota'));
        setIsLoading(false);
        return;
      }
      const response = await apiClient.post('/admin/', {
        username: formData.username,
        password: formData.password,
        max_users: maxUsers,
        max_traffic_bytes: trafficBytes,
      });
      if (response.data.success) {
        toast.success(t('adminCreatedSuccess'));
        onAdminCreated();
      } else {
        setError(response.data.msg || t('unableToCreateAdmin'));
      }
    } catch (err) {
      setError(err.response?.data?.detail || t('errorCreatingAdmin'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="add-admin-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-heading">
            <span className="modal-heading-icon" aria-hidden="true">
              <ShieldIcon size={18} />
            </span>
            <span className="modal-heading-text">
              <h3 id="add-admin-title">{t('addNewAdmin')}</h3>
              <span className="modal-heading-sub">{t('modal_addAdminSubtitle', 'Create an administrator with optional quota limits')}</span>
            </span>
          </div>
          <button type="button" onClick={onClose} className="modal-close" aria-label={t('cancelButton')}>
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            <div className="field">
              <label className="field-label" htmlFor="add-admin-username">{t('username')}</label>
              <input
                className="input"
                type="text"
                id="add-admin-username"
                name="username"
                value={formData.username}
                onChange={handleChange}
                autoComplete="off"
                autoFocus
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="add-admin-password">{t('password')}</label>
              <input
                className="input"
                type="password"
                id="add-admin-password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                autoComplete="new-password"
                required
              />
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="add-admin-max-users">{t('adminUserLimit')}</label>
                <input
                  className="input mono"
                  type="number"
                  id="add-admin-max-users"
                  name="max_users"
                  min="0"
                  step="1"
                  value={formData.max_users}
                  onChange={handleChange}
                  placeholder={t('unlimited')}
                />
                <span className="input-hint">{t('adminQuotaHint')}</span>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="add-admin-max-traffic">{t('adminTrafficLimit')}</label>
                <div className="input-with-unit">
                  <input
                    className="input mono"
                    type="number"
                    id="add-admin-max-traffic"
                    name="max_traffic_gb"
                    min="0"
                    step="0.01"
                    value={formData.max_traffic_gb}
                    onChange={handleChange}
                    placeholder={t('unlimited')}
                  />
                  <span className="input-unit">GB</span>
                </div>
              </div>
            </div>

            {error && (
              <div className="notice danger" role="alert">
                <AlertIcon size={16} />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary" disabled={isLoading}>
              {t('cancelButton')}
            </button>
            <LoadingButton type="submit" className="btn btn-primary" isLoading={isLoading}>
              {t('createAdminButton')}
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddAdminModal;
