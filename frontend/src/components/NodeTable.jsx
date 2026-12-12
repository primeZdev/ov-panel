import { useTranslation } from 'react-i18next';
import { FiServer, FiCpu, FiHardDrive, FiGlobe } from 'react-icons/fi';
import ActionsDropdown from './ActionsDropdown';

function getUsageColor(value) {
  if (value === undefined || value === null) return '';
  if (value <= 50) return 'usage-green';
  if (value <= 80) return 'usage-yellow';
  return 'usage-red';
}

const NodeTable = ({ nodes, isLoading, nodeInfo = {}, onDelete, onCheckStatus, onEdit, onViewLogs }) => {
  const { t } = useTranslation();

  if (isLoading) {
    return <div className="entity-empty-state table-container"><p>{t('loading')}</p></div>;
  }

  if (nodes.length === 0) {
    return <div className="entity-empty-state table-container"><p>{t('noNodesFound')}</p></div>;
  }

  return (
    <div className="entity-cards-container">
      {nodes.map((node) => {
        const info = nodeInfo[node.id] || {};
        const isActive = info.status === 'active' || info.status === true;
        const cpu = info.cpu_usage !== undefined ? Number(info.cpu_usage) : null;
        const memory = info.memory_usage !== undefined ? Number(info.memory_usage) : null;

        return (
          <article className="entity-card node-card" key={node.id}>
            <div className="entity-card-header">
              <div className="entity-avatar node-avatar"><FiServer size={22} /></div>
              <div className="entity-heading">
                <h3>{node.name}</h3>
                <span className={`entity-status status-${isActive ? 'active' : 'inactive'}`}>
                  {isActive ? t('status_active') : t('status_inactive')}
                </span>
              </div>
            </div>

            <div className="entity-details">
              <div className="entity-detail">
                <FiGlobe size={16} />
                <span className="detail-label">{t('th_address')}</span>
                <strong title={node.address}>{node.address || '-'}</strong>
              </div>
              <div className="entity-detail">
                <FiServer size={16} />
                <span className="detail-label">{t('th_protocol')}</span>
                <strong>{node.protocol || '-'}</strong>
              </div>
            </div>

            <div className="resource-grid">
              <div className="resource-item">
                <div className="resource-heading"><span><FiCpu size={15} /> CPU</span><strong className={getUsageColor(cpu)}>{cpu !== null && Number.isFinite(cpu) ? `${cpu}%` : '-'}</strong></div>
                <div className="usage-progress-track">
                  <div className="usage-progress-bar cpu" style={{ width: `${cpu !== null && Number.isFinite(cpu) ? Math.min(100, Math.max(0, cpu)) : 0}%` }} />
                </div>
              </div>
              <div className="resource-item">
                <div className="resource-heading"><span><FiHardDrive size={15} /> RAM</span><strong className={getUsageColor(memory)}>{memory !== null && Number.isFinite(memory) ? `${memory}%` : '-'}</strong></div>
                <div className="usage-progress-track">
                  <div className="usage-progress-bar memory" style={{ width: `${memory !== null && Number.isFinite(memory) ? Math.min(100, Math.max(0, memory)) : 0}%` }} />
                </div>
              </div>
            </div>

            <div className="entity-card-actions">
              <ActionsDropdown
                actions={[
                  { label: t('viewLogs'), onClick: () => onViewLogs(node) },
                  { label: t('editButton'), onClick: () => onEdit(node) },
                  { label: t('checkStatus'), onClick: () => onCheckStatus(node.id) },
                  { label: t('deleteButton'), onClick: () => onDelete(node.id, node.name), className: 'danger-action' },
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