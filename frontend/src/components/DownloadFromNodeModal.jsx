import { useState } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import LoadingButton from './LoadingButton';
import { AlertIcon, CloseIcon, DownloadIcon } from './ui/Icons';

const extractErrorMessage = (data, fallback) => {
  if (!data) return fallback;
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return parsed.detail || parsed.msg || fallback;
    } catch {
      return fallback;
    }
  }
  return data.detail || data.msg || fallback;
};

const DownloadFromNodeModal = ({ node, onClose }) => {
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { t } = useTranslation();

  const handleDownload = async (e) => {
    e.preventDefault();
    if (!username) {
      setError(t('usernameRequired', 'Please enter a username.'));
      return;
    }
    setError('');
    setIsLoading(true);

    try {
      const response = await apiClient.get(`/nodes/ovpn/${node.id}/${username}`, {
        responseType: 'blob',
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${username}-${node.name}.ovpn`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      onClose();
    } catch (err) {
      let serverMessage;
      const data = err.response?.data;
      if (data instanceof Blob) {
        try {
          serverMessage = extractErrorMessage(await data.text(), t('downloadConfigFailed', 'Failed to download the configuration.'));
        } catch {
          serverMessage = t('downloadConfigFailed', 'Failed to download the configuration.');
        }
      } else {
        serverMessage = extractErrorMessage(data, t('downloadConfigFailed', 'Failed to download the configuration.'));
      }
      setError(serverMessage);
    } finally {
      setIsLoading(false);
    }
  };

  if (!node) return null;

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="download-from-node-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-heading">
            <span className="modal-heading-icon" aria-hidden="true">
              <DownloadIcon size={18} />
            </span>
            <span className="modal-heading-text">
              <h3 id="download-from-node-title">{t('downloadConfigFromNode', 'Download configuration')}</h3>
              <span className="modal-heading-sub mono" dir="ltr">{node.name}</span>
            </span>
          </div>
          <button type="button" onClick={onClose} className="modal-close" aria-label={t('cancelButton')}>
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleDownload}>
          <div className="modal-body">
            <div className="field">
              <label className="field-label" htmlFor="username-for-download">{t('th_username', 'Username')}</label>
              <input
                className="input"
                type="text"
                id="username-for-download"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={t('enterUsername', 'Enter username to generate config')}
                autoComplete="off"
                autoFocus
                required
              />
            </div>

            {error && (
              <div className="notice danger" role="alert">
                <AlertIcon size={16} />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              {t('cancelButton')}
            </button>
            <LoadingButton isLoading={isLoading} type="submit" className="btn btn-primary">
              <DownloadIcon size={15} />
              {t('downloadButton', 'Download')}
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DownloadFromNodeModal;
