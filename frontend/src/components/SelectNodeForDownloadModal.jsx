import { useState, useEffect } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import LoadingButton from './LoadingButton';
import { AlertIcon, CloseIcon, DownloadIcon, ServerIcon } from './ui/Icons';

const SelectNodeForDownloadModal = ({ user, onClose }) => {
  const [nodes, setNodes] = useState([]);
  const [selectedNodeAddress, setSelectedNodeAddress] = useState('');
  const [isLoadingNodes, setIsLoadingNodes] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState('');
  const { t } = useTranslation();

  useEffect(() => {
    const fetchNodes = async () => {
      try {
        const response = await apiClient.get('/nodes/');
        if (response.data.success && response.data.data) {
          const available = response.data.data.filter(
            (node) =>
              (node.status === 'active' || node.status === true) &&
              node.health_status === 'online'
          );
          setNodes(available);
          if (available.length > 0) setSelectedNodeAddress(available[0].address);
        }
      } catch {
        setError(t('loadNodesFailed', 'Failed to load available nodes.'));
      } finally {
        setIsLoadingNodes(false);
      }
    };
    fetchNodes();
  }, [t]);

  const handleDownload = async (e) => {
    e.preventDefault();
    setError('');
    setIsDownloading(true);

    try {
      let downloadUrl;
      let downloadFileName;

      if (!selectedNodeAddress) throw new Error(t('noNodeSelected', 'No node selected for download.'));
      const selectedNode = nodes.find((n) => n.address === selectedNodeAddress);
      if (!selectedNode) throw new Error(t('selectedNodeMissing', 'Selected node not found.'));
      downloadUrl = `/nodes/ovpn/${user.uuid}/${selectedNode.id}`;
      downloadFileName = `${user.name}-${selectedNode.name}.ovpn`;

      const response = await apiClient.get(downloadUrl, { responseType: 'arraybuffer' });
      const contentType = response.headers['content-type'];

      if (contentType && contentType.includes('application/json')) {
        const decoder = new TextDecoder('utf-8');
        const jsonString = decoder.decode(new Uint8Array(response.data));
        const errorData = JSON.parse(jsonString);
        throw new Error(errorData.msg || 'An unknown error occurred on the server.');
      }

      const blob = new Blob([response.data], { type: contentType || 'application/octet-stream' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', downloadFileName);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      onClose();
    } catch (err) {
      setError(err.message || t('downloadConfigFailed', 'Failed to download the configuration.'));
    } finally {
      setIsDownloading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="download-node-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-heading">
            <span className="modal-heading-icon" aria-hidden="true">
              <DownloadIcon size={18} />
            </span>
            <span className="modal-heading-text">
              <h3 id="download-node-title">{t('downloadConfig', 'Download configuration')}</h3>
              <span className="modal-heading-sub mono" dir="ltr">{user.name}</span>
            </span>
          </div>
          <button type="button" onClick={onClose} className="modal-close" aria-label={t('cancelButton')}>
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleDownload}>
          <div className="modal-body">
            <div className="field">
              <label className="field-label" htmlFor="download-node-select">
                {t('downloadSource', 'Download Source')}
              </label>
              {isLoadingNodes ? (
                <div className="loading-inline">
                  <span className="spinner" aria-hidden="true" />
                  <span>{t('loading')}</span>
                </div>
              ) : nodes.length === 0 ? (
                <div className="notice info">
                  <AlertIcon size={16} />
                  <span>{t('noNodesAvailable', 'No nodes available for download.')}</span>
                </div>
              ) : (
                <select
                  id="download-node-select"
                  className="input"
                  value={selectedNodeAddress}
                  onChange={(e) => setSelectedNodeAddress(e.target.value)}
                  required
                >
                  {nodes.map((node) => (
                    <option key={node.address} value={node.address}>
                      {node.name} ({node.address})
                    </option>
                  ))}
                </select>
              )}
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
            <LoadingButton
              isLoading={isDownloading}
              type="submit"
              className="btn btn-primary"
              disabled={isLoadingNodes || nodes.length === 0}
            >
              {t('downloadButton', 'Download')}
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SelectNodeForDownloadModal;
