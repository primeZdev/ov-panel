import { useTranslation } from 'react-i18next';
import ActionsDropdown from './ActionsDropdown';

function getUsageColor(value) {
  if (value === undefined || value === null) return '';
  if (value <= 50) return 'usage-green';
  if (value <= 80) return 'usage-yellow';
  return 'usage-red';
}

const NodeTable = ({ nodes, isLoading, nodeInfo = {}, onDelete, onCheckStatus, onEdit, onViewLogs }) => {
  const { t } = useTranslation();

  return (
    <div className="table-container">
      <table>
        <thead>
          <tr>
            <th>{t('th_nodeName')}</th>
            <th>{t('th_address')}</th>
            <th>{t('th_protocol')}</th>
            <th>{t('th_status')}</th>
            <th>{t('cpuUsage', 'CPU')}</th>
            <th>{t('memoryUsage', 'RAM')}</th>
            <th>{t('th_actions')}</th>
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            <tr>
              <td colSpan="7" style={{ textAlign: 'center' }}>Loading...</td>
            </tr>
          ) : nodes.length === 0 ? (
            <tr>
              <td colSpan="7" style={{ textAlign: 'center' }}>{t('noNodesFound')}</td>
            </tr>
          ) : (
            nodes.map((node) => {
              const info = nodeInfo[node.id] || {};
              const isActive = info.status === 'active' || info.status === true;
              return (
                <tr key={node.id}>
                  <td data-label={t('th_nodeName')}>{node.name}</td>
                  <td data-label={t('th_address')}>{node.address}</td>
                  <td data-label={t('th_protocol')}>{node.protocol}</td>
                  <td data-label={t('th_status')}>
                    <span className={`status-${isActive ? 'active' : 'inactive'}`}>
                      {isActive ? t('status_active') : t('status_inactive')}
                    </span>
                  </td>
                  <td data-label={t('cpuUsage', 'CPU')}>
                    {info.cpu_usage !== undefined ? (
                      <span className={getUsageColor(info.cpu_usage)}>{info.cpu_usage + '%'}</span>
                    ) : '-'}
                  </td>
                  <td data-label={t('memoryUsage', 'RAM')}>
                    {info.memory_usage !== undefined ? (
                      <span className={getUsageColor(info.memory_usage)}>{info.memory_usage + '%'}</span>
                    ) : '-'}
                  </td>
                  <td data-label={t('th_actions')} style={{ textAlign: 'right' }}>
                    <ActionsDropdown
                      actions={[
                        { label: t('viewLogs'), onClick: () => onViewLogs(node) },
                        { label: t('editButton'), onClick: () => onEdit(node) },
                        { label: t('checkStatus'), onClick: () => onCheckStatus(node.id) },
                        {
                          label: t('deleteButton'),
                          onClick: () => onDelete(node.id, node.name),
                          className: 'danger-action',
                        },
                      ]}
                    />
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};

export default NodeTable;