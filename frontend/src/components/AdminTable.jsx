import { useTranslation } from 'react-i18next';
import {
  EditIcon,
  DeleteIcon,
  UserIcon,
  UsersIcon,
  ShieldIcon,
  SearchIcon,
} from './ui/Icons';

const usagePercent = (used, limit) => {
  const u = Number(used);
  const l = Number(limit);
  if (!Number.isFinite(u) || !Number.isFinite(l) || l <= 0) return 0;
  return Math.min(100, Math.max(0, (u / l) * 100));
};

const AdminTable = ({ admins, isLoading, onEdit, onDelete, hasSearch }) => {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="entity-empty-state">
        <span className="spinner" aria-hidden="true" />
        <p>{t('loading')}</p>
      </div>
    );
  }

  if (!admins || admins.length === 0) {
    return (
      <div className="entity-empty-state">
        <span className="empty-icon">{hasSearch ? <SearchIcon size={18} /> : <ShieldIcon size={18} />}</span>
        <h4>{hasSearch ? t('noSearchResults') : t('noAdminsFound')}</h4>
        <p>{hasSearch ? t('noSearchResultsHint') : t('noAdminsFoundHint')}</p>
      </div>
    );
  }

  return (
    <div className="entity-cards-container admin-cards-container">
      {admins.map((admin) => (
        <article key={admin.id} className="entity-card admin-card">
          <div className="entity-card-header">
            <div className="entity-avatar admin-avatar"><UserIcon size={18} /></div>
            <div className="entity-heading">
              <h3>{admin.username}</h3>
              <span className="entity-role"><ShieldIcon size={12} /> {t('administratorRole')}</span>
            </div>
          </div>

          <div className="admin-card-metrics">
            <div className="admin-card-stat">
              <div className="admin-stat-icon"><UsersIcon size={16} /></div>
              <div className="admin-stat-content">
                <span className="detail-label">{t('adminUsersUsage')}</span>
                <strong dir="ltr">
                  {admin.users_count || 0}
                  <span className="admin-stat-separator"> / </span>
                  {admin.max_users ?? t('unlimited')}
                </strong>
              </div>
              <div className="usage-progress-track admin-stat-meter" aria-hidden="true">
                <div className="usage-progress-bar" style={{ width: `${usagePercent(admin.users_count, admin.max_users)}%` }} />
              </div>
            </div>

            <div className="admin-card-stat">
              <div className="admin-stat-icon"><ShieldIcon size={16} /></div>
              <div className="admin-stat-content">
                <span className="detail-label">{t('adminTrafficUsage')}</span>
                <strong dir="ltr">
                  {(Number(admin.traffic_allocated_bytes || 0) / 1024 ** 3).toFixed(2)} GB
                  <span className="admin-stat-separator"> / </span>
                  {admin.max_traffic_bytes == null
                    ? t('unlimited')
                    : `${(Number(admin.max_traffic_bytes) / 1024 ** 3).toFixed(2)} GB`}
                </strong>
              </div>
              <div className="usage-progress-track admin-stat-meter" aria-hidden="true">
                <div
                  className={`usage-progress-bar ${usagePercent(admin.traffic_allocated_bytes, admin.max_traffic_bytes) >= 90 ? 'danger' : usagePercent(admin.traffic_allocated_bytes, admin.max_traffic_bytes) >= 70 ? 'warning' : ''}`}
                  style={{ width: `${usagePercent(admin.traffic_allocated_bytes, admin.max_traffic_bytes)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="entity-card-actions admin-card-actions">
            <button type="button" onClick={() => onEdit(admin)} className="entity-secondary-action btn-admin-edit" title={t('editButton')}>
              <EditIcon size={15} />
              <span>{t('editButton')}</span>
            </button>
            <button type="button" onClick={() => onDelete(admin)} className="entity-danger-action btn-admin-delete" title={t('deleteButton')}>
              <DeleteIcon size={15} />
              <span>{t('deleteButton')}</span>
            </button>
          </div>
        </article>
      ))}
    </div>
  );
};

export default AdminTable;
