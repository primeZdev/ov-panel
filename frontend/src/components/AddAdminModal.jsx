import { useState } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import LoadingButton from './LoadingButton';

const AddAdminModal = ({ onClose, onAdminCreated }) => {
    const { t } = useTranslation();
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
                alert(t('adminCreatedSuccess'));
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
        <div className="modal-overlay">
            <div className="modal">
                <div className="modal-header">
                    <h3>{t('addNewAdmin')}</h3>
                    <button onClick={onClose} className="close-modal-btn">&times;</button>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="input-group">
                        <label htmlFor="username">{t('username')}</label>
                        <input
                            type="text"
                            id="username"
                            name="username"
                            value={formData.username}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="input-group">
                        <label htmlFor="password">{t('password')}</label>
                        <input
                            type="password"
                            id="password"
                            name="password"
                            value={formData.password}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="input-group">
                        <label htmlFor="max_users">{t('adminUserLimit')}</label>
                        <input
                            type="number"
                            id="max_users"
                            name="max_users"
                            min="0"
                            step="1"
                            value={formData.max_users}
                            onChange={handleChange}
                            placeholder={t('unlimited')}
                        />
                        <small className="input-hint">{t('adminQuotaHint')}</small>
                    </div>

                    <div className="input-group">
                        <label htmlFor="max_traffic_gb">{t('adminTrafficLimit')}</label>
                        <input
                            type="number"
                            id="max_traffic_gb"
                            name="max_traffic_gb"
                            min="0"
                            step="0.01"
                            value={formData.max_traffic_gb}
                            onChange={handleChange}
                            placeholder={t('unlimited')}
                        />
                    </div>

                    <div className="modal-footer">
                        <button type="button" onClick={onClose} className="btn btn-secondary">
                            {t('cancelButton')}
                        </button>
                        <LoadingButton
                            type="submit"
                            className="btn"
                            isLoading={isLoading}
                        >
                            {t('createAdminButton')}
                        </LoadingButton>
                    </div>
                    {error && <p className="error-message">{error}</p>}
                </form>
            </div>
        </div>
    );
};

export default AddAdminModal;
