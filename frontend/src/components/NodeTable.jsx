import { useTranslation } from 'react-i18next';
import ActionsDropdown from './ActionsDropdown';
import {
  ServerIcon,
  CpuIcon,
  MemoryIcon,
  DiskIcon,
  GlobeIcon,
  LogsIcon,
  EditIcon,
  ActivityIcon,
  DeleteIcon,
  SearchIcon,
} from './ui/Icons';

function getUsageColor(value) {
  if (value === undefined || value === null) return '';
  if (value <= 50) return 'usage-green';
  if (value <= 80) return 'usage-yellow';
  return 'usage-red';
}

const NodeTable = ({ nodes, isLoading, nodeInfo = {}, onDelete, onCheckStatus, onEdit, onViewLogs, hasSearch }) => {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="entity-empty-state">
        <span className="spinner" aria-hidden="true" />
        <p>{t('loading')}</p>
      </div>
    );
  }

  if (nodes.length === 0) {
    return (
      <div className="entity-empty-state">
        <span className="empty-icon">{hasSearch ? <SearchIcon size={18} /> : <ServerIcon size={18} />}</span>
        <h4>{hasSearch ? t('noSearchResults') : t('noNodesFound')}</h4>
        <p>{hasSearch ? t('noSearchResultsHint') : t('noNodesFoundHint')}</p>
      </div>
    );
  }

  return (
    <div className="entity-cards-container">
      {nodes.map((node) => {
        const info = nodeInfo[node.id] || {};
        const isActive = info.status === 'active' || info.status === true;
        const isOffline = info.health_status === 'offline' || info.status === 'offline';
        const statusClass = isActive ? 'active' : isOffline ? 'offline' : 'inactive';
        const statusLabel = isActive
          ? t('status_active')
          : isOffline
            ? t('node_status_offline')
            : t('status_inactive');
        const cpu = info.cpu_usage !== undefined ? Number(info.cpu_usage) : null;
        const memory = info.memory_usage !== undefined ? Number(info.memory_usage) : null;

        return (
          <article className="entity-card node-card" key={node.id}>
            <div className="entity-card-header">
              <div className="entity-avatar node-avatar"><ServerIcon size={18} /></div>
              <div className="entity-heading">
                <h3>{node.name}</h3>
                <span className={`entity-status status-${statusClass}`}>
                  {statusLabel}
                </span>
              </div>
            </div>

            <div className="entity-card-body">
              <div className="entity-details">
                <div className="entity-detail">
                  <span className="entity-detail-top"><GlobeIcon size={14} /> {t('th_address')}</span>
                  <strong title={node.address} className="mono">{node.address || '-'}</strong>
                </div>
                <div className="entity-detail">
                  <span className="entity-detail-top"><DiskIcon size={14} /> {t('th_protocol')}</span>
                  <strong>{(node.protocol || '-').toUpperCase()}</strong>
                </div>
              </div>

              <div className="resource-grid">
                <div className="resource-item">
                  <div className="resource-heading">
                    <span><CpuIcon size={14} /> {t('cpuLabel')}</span>
                    <strong className={getUsageColor(cpu)}>{cpu !== null && Number.isFinite(cpu) ? `${cpu}%` : '-'}</strong>
                  </div>
                  <div className="usage-progress-track">
                    <div className="usage-progress-bar cpu" style={{ width: `${cpu !== null && Number.isFinite(cpu) ? Math.min(100, Math.max(0, cpu)) : 0}%` }} />
                  </div>
                </div>
                <div className="resource-item">
                  <div className="resource-heading">
                    <span><MemoryIcon size={14} /> {t('ramLabel')}</span>
                    <strong className={getUsageColor(memory)}>{memory !== null && Number.isFinite(memory) ? `${memory}%` : '-'}</strong>
                  </div>
                  <div className="usage-progress-track">
                    <div className="usage-progress-bar memory" style={{ width: `${memory !== null && Number.isFinite(memory) ? Math.min(100, Math.max(0, memory)) : 0}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="entity-card-actions">
              <ActionsDropdown
                label={`${t('actionsFor', 'Actions for')} ${node.name}`}
                actions={[
                  { label: t('viewLogs'), icon: <LogsIcon size={15} />, onClick: () => onViewLogs(node) },
                  { label: t('editButton'), icon: <EditIcon size={15} />, onClick: () => onEdit(node) },
                  { label: t('checkStatus'), icon: <ActivityIcon size={15} />, onClick: () => onCheckStatus(node.id) },
                  { label: t('deleteButton'), icon: <DeleteIcon size={15} />, onClick: () => onDelete(node.id, node.name), className: 'danger-action' },
                ]}
              />
            </div>
          </article>
        );
      })}
    </div>
  );
};

export default NodeTable;
