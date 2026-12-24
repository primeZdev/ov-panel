import { useEffect, useState, useRef, useCallback } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import { CloseIcon, LogsIcon, RefreshIcon } from './ui/Icons';

const LOG_LEVELS = [
  { value: '', label: 'allLevels' },
  { value: 'debug', label: 'DEBUG' },
  { value: 'info', label: 'INFO' },
  { value: 'warning', label: 'WARNING' },
  { value: 'error', label: 'ERROR' },
];

const LINES_OPTIONS = [50, 100, 200, 500, 1000];

const NodeLogsModal = ({ node, isOpen, onClose }) => {
  const { t } = useTranslation();
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [lines, setLines] = useState(100);
  const [level, setLevel] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [error, setError] = useState('');
  const logsEndRef = useRef(null);
  const intervalRef = useRef(null);

  const fetchLogs = useCallback(async () => {
    if (!node) return;
    setIsLoading(true);
    setError('');
    try {
      const response = await apiClient.get(`/nodes/${node.id}/logs/`, {
        params: { lines, follow: false, level },
      });
      if (response.data.success && response.data.data) {
        setLogs(response.data.data.lines || []);
      }
    } catch (err) {
      setError(t('logsFetchFailed', 'Failed to fetch logs'));
      console.error('Error fetching logs:', err);
    } finally {
      setIsLoading(false);
    }
  }, [node, lines, level, t]);

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen, fetchLogs]);

  useEffect(() => {
    if (autoRefresh && isOpen) {
      intervalRef.current = setInterval(fetchLogs, 5000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [autoRefresh, isOpen, fetchLogs]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const handleClose = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    onClose();
  };

  const toggleAutoRefresh = () => {
    setAutoRefresh(!autoRefresh);
  };

  const getLogClass = (log) => {
    if (log.includes('ERROR') || log.includes('error')) return 'log-error';
    if (log.includes('WARN') || log.includes('warn')) return 'log-warning';
    if (log.includes('INFO') || log.includes('info')) return 'log-info';
    if (log.includes('DEBUG') || log.includes('debug')) return 'log-debug';
    return '';
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && handleClose()}>
      <div className="modal logs-modal" role="dialog" aria-modal="true" aria-labelledby="logs-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-heading">
            <span className="modal-heading-icon" aria-hidden="true">
              <LogsIcon size={18} />
            </span>
            <span className="modal-heading-text">
              <h3 id="logs-title">{t('nodeLogs')}</h3>
              <span className="modal-heading-sub mono" dir="ltr">{node?.name}</span>
            </span>
          </div>
          <button type="button" className="modal-close" onClick={handleClose} aria-label={t('cancelButton')}>
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="logs-toolbar">
          <div className="toolbar-group">
            <label className="field-label" htmlFor="logs-lines">{t('lines')}</label>
            <select id="logs-lines" value={lines} onChange={(e) => setLines(Number(e.target.value))} className="toolbar-select">
              {LINES_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
          <div className="toolbar-group">
            <label className="field-label" htmlFor="logs-level">{t('logLevel')}</label>
            <select id="logs-level" value={level} onChange={(e) => setLevel(e.target.value)} className="toolbar-select">
              {LOG_LEVELS.map((opt) => (
                <option key={opt.value} value={opt.value}>{t(opt.label)}</option>
              ))}
            </select>
          </div>
          <div className="toolbar-group">
            <div className="refresh-button-group">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={fetchLogs}
                disabled={isLoading}
                title={t('refreshLogs')}
              >
                <RefreshIcon size={15} className={isLoading ? 'spin' : ''} />
                <span>{t('refreshLogs')}</span>
              </button>
              <button
                type="button"
                className={`btn btn-secondary ${autoRefresh ? 'is-active' : ''}`}
                onClick={toggleAutoRefresh}
                onMouseDown={(e) => e.preventDefault()}
                aria-pressed={autoRefresh}
                title={autoRefresh ? t('disableAutoRefresh') : t('enableAutoRefresh')}
              >
                <span className={`live-dot ${autoRefresh ? 'is-live' : ''}`} aria-hidden="true" />
                <span>{t('autoRefresh')}</span>
              </button>
            </div>
          </div>
        </div>

        {error && <div className="logs-error">{error}</div>}

        <div className="logs-container">
          {isLoading && logs.length === 0 ? (
            <div className="logs-loading">
              <span className="spinner" aria-hidden="true" />
              <span>{t('loading')}</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="logs-empty">{t('noLogsAvailable', 'No logs available')}</div>
          ) : (
            <pre className="logs-content" dir="ltr">
              {logs.map((log, index) => (
                <div key={index} className={`log-line ${getLogClass(log)}`}>
                  {log}
                </div>
              ))}
              <div ref={logsEndRef} />
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};

export default NodeLogsModal;
