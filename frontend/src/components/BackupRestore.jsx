import { useState, useEffect, useCallback } from 'react';
import { FiDownload, FiUpload, FiTrash2, FiRefreshCw, FiCheck, FiX, FiDatabase, FiFile } from 'react-icons/fi';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';

const formatFileSize = (bytes) => {
  if (!bytes) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const formatDate = (timestamp) => {
  if (!timestamp || timestamp.length < 12) return timestamp;
  const year = timestamp.slice(0, 4);
  const month = timestamp.slice(4, 6);
  const day = timestamp.slice(6, 8);
  const hour = timestamp.slice(8, 10);
  const minute = timestamp.slice(10, 12);
  return `${year}-${month}-${day} ${hour}:${minute}`;
};

const BackupRestoreModal = ({ isOpen, onClose }) => {
  const { t } = useTranslation();
  const [backups, setBackups] = useState([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedBackup, setSelectedBackup] = useState(null);

  const fetchBackups = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await apiClient.get('/server/backups');
      if (response.data.success) {
        setBackups(response.data.data || []);
      }
    } catch {
      setError(t('backupFailed'));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  const handleCreateBackup = async () => {
    setIsCreating(true);
    setError('');
    setSuccess('');
    try {
      const response = await apiClient.get('/server/backup');
      if (response.data.success) {
        setSuccess(t('backupCreatedSuccess'));
        fetchBackups();
      } else {
        setError(response.data.msg || t('backupFailed'));
      }
    } catch (err) {
      setError(err.response?.data?.msg || t('backupFailed'));
    } finally {
      setIsCreating(false);
    }
  };

  const handleDownloadBackup = async (filename) => {
    try {
      const response = await apiClient.get(`/server/backup/download/${filename}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError(t('downloadFailed'));
    }
  };

  const handleDeleteBackup = async (filename) => {
    if (!window.confirm(t('deleteBackupConfirm'))) return;
    try {
      const response = await apiClient.delete(`/server/backup/${filename}`);
      if (response.data.success) {
        setSuccess(t('backupDeletedSuccess'));
        fetchBackups();
      } else {
        setError(response.data.msg || t('deleteFailed'));
      }
    } catch (err) {
      setError(err.response?.data?.msg || t('deleteFailed'));
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedBackup(file);
      setError('');
      setSuccess('');
    }
  };

  const clearSelectedBackup = () => {
    setSelectedBackup(null);
    const input = document.getElementById('restore-file-input');
    if (input) input.value = '';
  };

  const handleRestoreBackup = async () => {
    if (!selectedBackup) return;
    if (!window.confirm(t('restoreWarning'))) return;

    setIsRestoring(true);
    setError('');
    setSuccess('');
    try {
      const formData = new FormData();
      formData.append('file', selectedBackup);
      const response = await apiClient.post('/server/backup/restore', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (response.data.success) {
        setSuccess(t('restoreSuccess'));
        clearSelectedBackup();
        fetchBackups();
      } else {
        setError(response.data.msg || t('restoreFailed'));
      }
    } catch (err) {
      setError(err.response?.data?.msg || t('restoreFailed'));
    } finally {
      setIsRestoring(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchBackups();
      setError('');
      setSuccess('');
    }
  }, [isOpen, fetchBackups]);

  const handleClose = () => {
    clearSelectedBackup();
    setError('');
    setSuccess('');
    onClose();
  };

  return (
    isOpen && (
      <div className="modal-overlay backup-modal-overlay" onClick={handleClose}>
        <div className="modal backup-restore-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header backup-modal-header">
            <div className="backup-modal-title">
              <div className="backup-modal-icon"><FiDatabase size={22} /></div>
              <div>
                <h3>{t('backupRestore')}</h3>
                <p>{t('databaseBackups')}</p>
              </div>
            </div>
            <button className="modal-close" onClick={handleClose} aria-label={t('cancel')}>
              <FiX size={20} />
            </button>
          </div>

          <div className="backup-restore-content">
            <div className="backup-toolbar">
              <button className="btn backup-primary-action" onClick={handleCreateBackup} disabled={isCreating}>
                {isCreating ? <FiRefreshCw className="spin" size={17} /> : <FiDatabase size={17} />}
                <span>{isCreating ? t('creatingBackup') : t('createBackup')}</span>
              </button>

              <label className="btn btn-secondary backup-upload-action">
                <FiUpload size={17} />
                <span>{t('restoreBackup')}</span>
                <input id="restore-file-input" type="file" accept=".db" onChange={handleFileSelect} />
              </label>
            </div>

            {selectedBackup && (
              <div className="selected-backup">
                <div className="selected-backup-info">
                  <div className="selected-file-icon"><FiFile size={18} /></div>
                  <div>
                    <strong>{selectedBackup.name}</strong>
                    <span>{formatFileSize(selectedBackup.size)}</span>
                  </div>
                </div>
                <div className="selected-backup-actions">
                  <button className="icon-btn selected-file-remove" onClick={clearSelectedBackup} title={t('cancel')}>
                    <FiX size={16} />
                  </button>
                  <button className="btn backup-confirm-restore" onClick={handleRestoreBackup} disabled={isRestoring}>
                    {isRestoring ? <FiRefreshCw className="spin" size={16} /> : <FiCheck size={16} />}
                    <span>{t('confirmRestore')}</span>
                  </button>
                </div>
              </div>
            )}

            {error && <div className="backup-error">{error}</div>}
            {success && <div className="backup-success">{success}</div>}

            <section className="backups-list">
              <div className="backups-list-header">
                <h4>{t('availableBackups')}</h4>
                <span className="backup-count">{backups.length} {t('backups')}</span>
              </div>

              {isLoading ? (
                <div className="backups-empty"><FiRefreshCw className="spin" size={24} /><p>{t('loading')}</p></div>
              ) : backups.length === 0 ? (
                <div className="backups-empty">
                  <div className="backup-empty-icon"><FiDatabase size={28} /></div>
                  <p>{t('noBackupsFound')}</p>
                  <button className="btn backup-empty-create" onClick={handleCreateBackup} disabled={isCreating}>
                    {isCreating ? <FiRefreshCw className="spin" size={15} /> : <FiDatabase size={15} />}
                    {t('createFirstBackup')}
                  </button>
                </div>
              ) : (
                <div className="backups-grid">
                  {backups.map((backup) => (
                    <div key={backup.filename} className="backup-card">
                      <div className="backup-card-info">
                        <div className="backup-card-icon"><FiDatabase size={18} /></div>
                        <div className="backup-card-details">
                          <span className="backup-card-name" title={backup.filename}>{backup.filename}</span>
                          <span className="backup-card-meta">{formatFileSize(backup.size)} · {formatDate(backup.created_at)}</span>
                        </div>
                      </div>
                      <div className="backup-card-actions">
                        <button className="icon-btn" onClick={() => handleDownloadBackup(backup.filename)} title={t('download')} aria-label={t('download')}>
                          <FiDownload size={15} />
                        </button>
                        <button className="icon-btn danger" onClick={() => handleDeleteBackup(backup.filename)} title={t('delete')} aria-label={t('delete')}>
                          <FiTrash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    )
  );
};

export default BackupRestoreModal;