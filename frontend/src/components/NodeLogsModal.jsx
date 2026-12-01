import { useEffect, useState, useRef, useCallback } from 'react';
import { FiRefreshCw, FiRotateCw } from 'react-icons/fi';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';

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
      setError('Failed to fetch logs');
      console.error('Error fetching logs:', err);
    } finally {
      setIsLoading(false);
    }
  }, [node, lines, level]);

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

  return (
    isOpen && (
      <div className="modal-overlay" onClick={handleClose}>
        <div className="modal logs-modal" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3>{t('nodeLogs')} - {node?.name}</h3>
          </div>

          <div className="logs-toolbar">
            <div className="toolbar-group">
              <label>{t('lines')}</label>
              <select value={lines} onChange={(e) => setLines(Number(e.target.value))} className="toolbar-select">
                {LINES_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
            <div className="toolbar-group">
              <label>{t('logLevel')}</label>
              <select value={level} onChange={(e) => setLevel(e.target.value)} className="toolbar-select">
                {LOG_LEVELS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{t(opt.label)}</option>
                ))}
              </select>
            </div>
            <div className="toolbar-group">
              <div className="refresh-button-group">
                <button
                  className={`btn ${isLoading ? 'loading' : ''} ${autoRefresh ? 'auto-refresh-active' : ''}`}
                  onClick={fetchLogs}
                  disabled={isLoading}
                  title={autoRefresh ? 'Auto-refresh enabled (click to disable)' : 'Refresh logs'}
                >
                  <FiRefreshCw size={16} className={isLoading ? 'spin' : (autoRefresh ? 'rotate' : '')} />
                  <span>{t('refreshLogs')}</span>
                </button>
                <button
                  className={`btn btn-secondary ${autoRefresh ? 'active' : ''}`}
                  onClick={toggleAutoRefresh}
                  onMouseDown={(e) => e.preventDefault()}
                  title={autoRefresh ? 'Disable auto-refresh' : 'Enable auto-refresh (5s)'}
                >
                  <FiRotateCw size={16} />
                </button>
              </div>
            </div>
          </div>

          {error && <div className="logs-error">{error}</div>}

          <div className="logs-container">
            {isLoading && logs.length === 0 ? (
              <div className="logs-loading">{t('loading')}</div>
            ) : logs.length === 0 ? (
              <div className="logs-empty">No logs available</div>
            ) : (
              <pre className="logs-content">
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
    )
  );
};

export default NodeLogsModal;