import { useState, useEffect } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import LoadingButton from './LoadingButton';
import { AlertIcon, CloseIcon, ServerIcon } from './ui/Icons';
import { useToast } from './ui/feedback-context';

const EditNodeModal = ({ node, onClose, onNodeUpdated }) => {
  const { t } = useTranslation();
  const toast = useToast();
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    tunnel_address: '',
    protocol: 'tcp',
    ovpn_port: 1194,
    port: 0,
    key: '',
    status: true,
    set_new_setting: true,
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (node) {
      setFormData({
        name: node.name || '',
        address: node.address || '',
        tunnel_address: node.tunnel_address || '',
        protocol: node.protocol || 'tcp',
        ovpn_port: node.ovpn_port || 1194,
        port: node.port || 0,
        key: node.key || '',
        status: node.status === 'active' || node.status === true,
        set_new_setting: true,
      });
    }
  }, [node]);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setIsLoading(true);

    const payload = {
      ...formData,
      ovpn_port: Number(formData.ovpn_port),
      port: Number(formData.port),
      status: Boolean(formData.status),
      set_new_setting: Boolean(formData.status && formData.set_new_setting),
    };

    try {
      const response = await apiClient.put(`/nodes/${node.id}`, payload);
      if (response.data.success) {
        toast.success(t('nodeUpdatedSuccess'));
        onNodeUpdated();
      } else {
        setError(response.data.msg || t('nodeUpdateFailed'));
      }
    } catch (err) {
      const errorData = err.response?.data;
      let errorMessage = t('nodeUpdateFailed');
      if (errorData?.detail) {
        if (Array.isArray(errorData.detail)) {
          errorMessage = errorData.detail.map((item) => item.msg).join(', ');
        } else if (typeof errorData.detail === 'string') {
          errorMessage = errorData.detail;
        } else {
          errorMessage = JSON.stringify(errorData.detail);
        }
      }
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  if (!node) return null;

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-node-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-heading">
            <span className="modal-heading-icon" aria-hidden="true">
              <ServerIcon size={18} />
            </span>
            <span className="modal-heading-text">
              <h3 id="edit-node-title">{t('modal_editNodeTitle')}</h3>
              <span className="modal-heading-sub mono" dir="ltr">{node.name}</span>
            </span>
          </div>
          <button type="button" onClick={onClose} className="modal-close" aria-label={t('cancelButton')}>
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="field">
              <label className="field-label" htmlFor="edit-node-name">{t('nodeName')}</label>
              <input className="input" type="text" id="edit-node-name" name="name" value={formData.name} onChange={handleChange} required autoFocus />
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="edit-node-address">{t('th_address')}</label>
                <input className="input mono" type="text" id="edit-node-address" name="address" value={formData.address} onChange={handleChange} dir="ltr" required />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="edit-node-port">{t('nodePort')}</label>
                <input className="input mono" type="number" id="edit-node-port" name="port" value={formData.port} onChange={handleChange} required />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="edit-node-protocol">{t('th_protocol')}</label>
                <select className="input" id="edit-node-protocol" name="protocol" value={formData.protocol} onChange={handleChange}>
                  <option value="tcp">TCP</option>
                  <option value="udp">UDP</option>
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="edit-node-ovpn-port">{t('ovpnPort')}</label>
                <input className="input mono" type="number" id="edit-node-ovpn-port" name="ovpn_port" value={formData.ovpn_port} onChange={handleChange} required />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="edit-node-tunnel-address">
                {t('tunnelAddress')}
                <span className="field-label-hint">({t('optional')})</span>
              </label>
              <input className="input mono" type="text" id="edit-node-tunnel-address" name="tunnel_address" value={formData.tunnel_address} onChange={handleChange} dir="ltr" />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="edit-node-key">{t('key')}</label>
              <input className="input mono" type="text" id="edit-node-key" name="key" value={formData.key} onChange={handleChange} dir="ltr" required />
            </div>

            <div className="node-enable-row">
              <div>
                <span className="node-enable-title">{t('status_active')}</span>
                <span className="node-enable-description">
                  {formData.status ? t('nodeEnabledDescription') : t('nodeDisabledDescription')}
                </span>
              </div>
              <label className="node-switch" htmlFor="edit-node-status">
                <input
                  type="checkbox"
                  id="edit-node-status"
                  name="status"
                  checked={formData.status}
                  onChange={handleChange}
                />
                <span className="node-switch-track" aria-hidden="true">
                  <span className="node-switch-thumb" />
                </span>
              </label>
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
            <LoadingButton isLoading={isLoading} type="submit" className="btn btn-primary">
              {t('updateNodeButton')}
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditNodeModal;
