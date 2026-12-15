import { FiEdit, FiTrash2, FiUser, FiUsers, FiShield } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';

const AdminTable = ({ admins, isLoading, onEdit, onDelete }) => {
    const { t } = useTranslation();

    if (isLoading) {
        return <div className="entity-empty-state table-container"><p>{t('loading')}</p></div>;
    }

    if (!admins || admins.length === 0) {
        return <div className="entity-empty-state table-container"><p>{t('noAdminsFound')}</p></div>;
    }

    return (
        <div className="entity-cards-container admin-cards-container">
            {admins.map((admin) => (
                <article key={admin.id} className="entity-card admin-card">
                    <div className="entity-card-header">
                        <div className="entity-avatar admin-avatar"><FiUser size={22} /></div>
                        <div className="entity-heading">
                            <h3>{admin.username}</h3>
                            <span className="entity-role"><FiShield size={13} /> Administrator</span>
                        </div>
                    </div>

                    <div className="admin-card-metrics">
                        <div className="admin-card-stat">
                            <div className="admin-stat-icon"><FiUsers size={18} /></div>
                            <div className="admin-stat-content">
                                <span className="detail-label">{t('adminUsersUsage')}</span>
                                <strong>
                                    {admin.users_count || 0}
                                    <span className="admin-stat-separator"> / </span>
                                    {admin.max_users ?? t('unlimited')}
                                </strong>
                                <small>{t('adminUserLimit')}</small>
                            </div>
                        </div>

                        <div className="admin-card-stat">
                            <div className="admin-stat-icon"><FiShield size={18} /></div>
                            <div className="admin-stat-content">
                                <span className="detail-label">{t('adminTrafficUsage')}</span>
                                <strong>
                                    {(Number(admin.traffic_allocated_bytes || 0) / 1024 ** 3).toFixed(2)} GB
                                    <span className="admin-stat-separator"> / </span>
                                    {admin.max_traffic_bytes == null
                                        ? t('unlimited')
                                        : `${(Number(admin.max_traffic_bytes) / 1024 ** 3).toFixed(2)} GB`}
                                </strong>
                                <small>{t('adminTrafficLimit')}</small>
                            </div>
                        </div>
                    </div>

                    <div className="entity-card-actions admin-card-actions">
                        <button onClick={() => onEdit(admin)} className="entity-secondary-action btn-admin-edit" title={t('editButton')}>
                            <FiEdit size={16} />
                            <span>{t('editButton')}</span>
                        </button>
                        <button onClick={() => onDelete(admin)} className="entity-danger-action btn-admin-delete" title={t('deleteButton')}>
                            <FiTrash2 size={16} />
                            <span>{t('deleteButton')}</span>
                        </button>
                    </div>
                </article>
            ))}
        </div>
    );
};

export default AdminTable;
