import { useState, useEffect } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import LoadingButton from './LoadingButton';
import { AlertIcon, CloseIcon, ShieldIcon } from './ui/Icons';
import { useToast } from './ui/feedback-context';

const EditAdminModal = ({ admin, onClose, onAdminUpdated }) => {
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

  useEffect(() => {
    if (admin) {
      setFormData({
        username: admin.username,
        password: '',
        max_users: admin.max_users ?? '',
        max_traffic_gb: admin.max_traffic_bytes == null
          ? ''
          : (Number(admin.max_traffic_bytes) / 1024 ** 3).toFixed(2).replace(/\.00$/, ''),
      });
    }
  }, [admin]);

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
      const response = await apiClient.put('/admin/', {
        username: formData.username,
        password: formData.password,
        max_users: maxUsers,
        max_traffic_bytes: trafficBytes,
      });
      if (response.data.success) {
        toast.success(t('adminUpdatedSuccess'));
        onAdminUpdated();
      } else {
        setError(response.data.msg || t('unableToUpdateAdmin'));
      }
    } catch (err) {
      setError(err.response?.data?.detail || t('errorUpdatingAdmin'));
    } finally {
      setIsLoading(false);
    }
  };

  if (!admin) return null;

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-admin-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-heading">
            <span className="modal-heading-icon" aria-hidden="true">
              <ShieldIcon size={18} />
            </span>
            <span className="modal-heading-text">
              <h3 id="edit-admin-title">{t('editAdmin')}</h3>
              <span className="modal-heading-sub mono" dir="ltr">{admin.username}</span>
            </span>
          </div>
          <button type="button" onClick={onClose} className="modal-close" aria-label={t('cancelButton')}>
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            <div className="field">
              <label className="field-label" htmlFor="edit-admin-username">{t('username')}</label>
              <input
                className="input"
                type="text"
                id="edit-admin-username"
                name="username"
                value={formData.username}
                disabled
                readOnly
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="edit-admin-password">{t('newPassword')}</label>
              <input
                className="input"
                type="password"
                id="edit-admin-password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder={t('enterNewPassword')}
                autoComplete="new-password"
              />
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="edit-admin-max-users">{t('adminUserLimit')}</label>
                <input
                  className="input mono"
                  type="number"
                  id="edit-admin-max-users"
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
                <label className="field-label" htmlFor="edit-admin-max-traffic">{t('adminTrafficLimit')}</label>
                <div className="input-with-unit">
                  <input
                    className="input mono"
                    type="number"
                    id="edit-admin-max-traffic"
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
              {t('updateAdminButton')}
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditAdminModal;
