import { useState, useEffect, useCallback } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import {
  AlertIcon,
  CheckCircleIcon,
  CloseIcon,
  DatabaseIcon,
  DeleteIcon,
  DownloadIcon,
  FileIcon,
  RefreshIcon,
  UploadIcon,
} from './ui/Icons';
import { useToast } from './ui/feedback-context';
import { useConfirm } from './ui/feedback-context';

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
  const toast = useToast();
  const confirm = useConfirm();
  const [backups, setBackups] = useState([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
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
    try {
      const response = await apiClient.get('/server/backup');
      if (response.data.success) {
        toast.success(t('backupCreatedSuccess'));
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
    const ok = await confirm({
      title: t('deleteBackupTitle', 'Delete backup'),
      message: t('deleteBackupConfirm'),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const response = await apiClient.delete(`/server/backup/${filename}`);
      if (response.data.success) {
        toast.success(t('backupDeletedSuccess'));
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
    }
  };

  const clearSelectedBackup = () => {
    setSelectedBackup(null);
    const input = document.getElementById('restore-file-input');
    if (input) input.value = '';
  };

  const handleRestoreBackup = async () => {
    if (!selectedBackup) return;
    const ok = await confirm({
      title: t('restoreBackup'),
      message: t('restoreWarning'),
      confirmLabel: t('confirmRestore'),
      cancelLabel: t('cancel'),
      tone: 'danger',
    });
    if (!ok) return;

    setIsRestoring(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', selectedBackup);
      const response = await apiClient.post('/server/backup/restore', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (response.data.success) {
        toast.success(t('restoreSuccess'));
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
    }
  }, [isOpen, fetchBackups]);

  const handleClose = () => {
    clearSelectedBackup();
    setError('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay backup-modal-overlay" onClick={(e) => e.target === e.currentTarget && handleClose()}>
      <div
        className="modal backup-restore-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header backup-modal-header">
          <div className="modal-heading">
            <span className="modal-heading-icon" aria-hidden="true">
              <DatabaseIcon size={18} />
            </span>
            <span className="modal-heading-text">
              <h3 id="backup-modal-title">{t('backupRestore')}</h3>
              <span className="modal-heading-sub">{t('databaseBackups')}</span>
            </span>
          </div>
          <button type="button" className="modal-close" onClick={handleClose} aria-label={t('cancel')}>
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="backup-restore-content">
          <div className="backup-toolbar">
            <button
              type="button"
              className="btn btn-primary backup-primary-action"
              onClick={handleCreateBackup}
              disabled={isCreating}
            >
              {isCreating ? <RefreshIcon className="spin" size={16} /> : <DatabaseIcon size={16} />}
              <span>{isCreating ? t('creatingBackup') : t('createBackup')}</span>
            </button>

            <label className="btn btn-secondary backup-upload-action">
              <UploadIcon size={16} />
              <span>{t('restoreBackup')}</span>
              <input
                id="restore-file-input"
                type="file"
                accept=".db"
                onChange={handleFileSelect}
                aria-label={t('restoreBackup')}
              />
            </label>
          </div>

          {selectedBackup && (
            <div className="selected-backup">
              <div className="selected-backup-info">
                <div className="selected-file-icon" aria-hidden="true">
                  <FileIcon size={18} />
                </div>
                <div className="selected-backup-meta">
                  <strong>{selectedBackup.name}</strong>
                  <span>{formatFileSize(selectedBackup.size)}</span>
                </div>
              </div>
              <div className="selected-backup-actions">
                <button
                  type="button"
                  className="modal-close"
                  onClick={clearSelectedBackup}
                  title={t('cancel')}
                  aria-label={t('cancel')}
                >
                  <CloseIcon size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn-primary backup-confirm-restore"
                  onClick={handleRestoreBackup}
                  disabled={isRestoring}
                >
                  {isRestoring ? <RefreshIcon className="spin" size={15} /> : <CheckCircleIcon size={15} />}
                  <span>{t('confirmRestore')}</span>
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="notice danger" role="alert">
              <AlertIcon size={16} />
              <span>{error}</span>
            </div>
          )}

          <section className="backups-list">
            <div className="backups-list-header">
              <h4>{t('availableBackups')}</h4>
              <span className="backup-count">{t('backupCount', { count: backups.length })}</span>
            </div>

            {isLoading ? (
              <div className="backups-empty">
                <span className="spinner" aria-hidden="true" />
                <p>{t('loading')}</p>
              </div>
            ) : backups.length === 0 ? (
              <div className="backups-empty">
                <div className="backup-empty-icon" aria-hidden="true">
                  <DatabaseIcon size={26} />
                </div>
                <p>{t('noBackupsFound')}</p>
                <button
                  type="button"
                  className="btn btn-secondary backup-empty-create"
                  onClick={handleCreateBackup}
                  disabled={isCreating}
                >
                  {isCreating ? <RefreshIcon className="spin" size={15} /> : <DatabaseIcon size={15} />}
                  {t('createFirstBackup')}
                </button>
              </div>
            ) : (
              <div className="backups-grid">
                {backups.map((backup) => (
                  <div key={backup.filename} className="backup-card">
                    <div className="backup-card-info">
                      <div className="backup-card-icon" aria-hidden="true">
                        <DatabaseIcon size={18} />
                      </div>
                      <div className="backup-card-details">
                        <span className="backup-card-name" title={backup.filename}>{backup.filename}</span>
                        <span className="backup-card-meta">
                          {formatFileSize(backup.size)} · {formatDate(backup.created_at)}
                        </span>
                      </div>
                    </div>
                    <div className="backup-card-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-icon"
                        onClick={() => handleDownloadBackup(backup.filename)}
                        title={t('download')}
                        aria-label={`${t('download')} ${backup.filename}`}
                      >
                        <DownloadIcon size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger soft btn-icon"
                        onClick={() => handleDeleteBackup(backup.filename)}
                        title={t('delete')}
                        aria-label={`${t('delete')} ${backup.filename}`}
                      >
                        <DeleteIcon size={15} />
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
  );
};

export default BackupRestoreModal;
