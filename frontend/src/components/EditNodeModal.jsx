import { useState, useEffect } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import LoadingButton from './LoadingButton';

const EditNodeModal = ({ node, onClose, onNodeUpdated }) => {
  const { t } = useTranslation();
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
  const [originalAddress, setOriginalAddress] = useState('');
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
      setOriginalAddress(node.address);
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
        alert('Node updated successfully.');
        onNodeUpdated();
      } else {
        setError(response.data.msg || 'Unable to update node.');
      }
    } catch (err) {
      const errorData = err.response?.data;
      let errorMessage = 'An error occurred while updating the node.';
      if (errorData?.detail) {
        if (Array.isArray(errorData.detail)) {
          errorMessage = errorData.detail.map(item => item.msg).join(', ');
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
    <div className="modal-overlay">
      <div className="modal" style={{ maxHeight: '80vh', overflowY: 'auto' }}>
        <div className="modal-header">
          <h3>{t('modal_editNodeTitle', 'Edit Node')}</h3>
          <button onClick={onClose} className="close-modal-btn">&times;</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="edit-name">{t('nodeName')}</label>
            <input type="text" id="edit-name" name="name" value={formData.name} onChange={handleChange} required />
          </div>

          {/* */}
          <div className="input-group">
            <label htmlFor="edit-address">{t('th_address')}</label>
            <input type="text" id="edit-address" name="address" value={formData.address} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <label htmlFor="edit-port">{t('nodePort')}</label>
            <input type="number" id="edit-port" name="port" value={formData.port} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <label htmlFor="edit-tunnel_address">
              {t('tunnelAddress')}
              <span style={{ color: 'var(--text-secondary)', fontSize: '12px', marginLeft: '8px' }}>
                ({t('optional', 'Optional')})
              </span>
            </label>
            <input type="text" id="edit-tunnel_address" name="tunnel_address" value={formData.tunnel_address} onChange={handleChange} />
          </div>

          <div className="input-group">
            <label htmlFor="edit-protocol">{t('th_protocol')}</label>
            <select id="edit-protocol" name="protocol" value={formData.protocol} onChange={handleChange}>
              <option value="tcp">TCP</option>
              <option value="udp">UDP</option>
            </select>
          </div>
          <div className="input-group">
            <label htmlFor="edit-ovpn_port">{t('ovpnPort')}</label>
            <input type="number" id="edit-ovpn_port" name="ovpn_port" value={formData.ovpn_port} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <label htmlFor="edit-key">{t('key')}</label>
            <input type="text" id="edit-key" name="key" value={formData.key} onChange={handleChange} required />
          </div>
          <div className="node-enable-row">
            <div>
              <span className="node-enable-title">{t('status_active')}</span>
              <span className="node-enable-description">
                {formData.status ? t('nodeEnabledDescription', 'Node is enabled') : t('nodeDisabledDescription', 'Node is disabled')}
              </span>
            </div>
            <label className="node-switch" htmlFor="edit-status">
              <input
                type="checkbox"
                id="edit-status"
                name="status"
                checked={formData.status}
                onChange={handleChange}
              />
              <span className="node-switch-track" aria-hidden="true">
                <span className="node-switch-thumb" />
              </span>
            </label>
          </div>

          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">{t('cancelButton')}</button>
            <LoadingButton isLoading={isLoading} type="submit" className="btn">
              {t('updateNodeButton', 'Update Node')}
            </LoadingButton>
          </div>
          {error && <p className="error-message">{error}</p>}
        </form>
      </div>
    </div>
  );
};

export default EditNodeModal;