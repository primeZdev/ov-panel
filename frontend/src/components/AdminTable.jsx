import { useTranslation } from 'react-i18next';
import {
  EditIcon,
  DeleteIcon,
  UserIcon,
  UsersIcon,
  ShieldIcon,
  SearchIcon,
} from './ui/Icons';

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
            </div>
          </div>

          <div className="entity-card-actions admin-card-actions">
            <button type="button" onClick={() => onEdit(admin)} className="btn-admin-edit" title={t('editButton')}>
              <EditIcon size={14} />
              <span>{t('editButton')}</span>
            </button>
            <button type="button" onClick={() => onDelete(admin)} className="btn-admin-delete" title={t('deleteButton')}>
              <DeleteIcon size={14} />
              <span>{t('deleteButton')}</span>
            </button>
          </div>
        </article>
      ))}
    </div>
  );
};

export default AdminTable;
