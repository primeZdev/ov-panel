import { useTranslation } from 'react-i18next';
import { FiCopy, FiClock, FiHardDrive, FiUser } from 'react-icons/fi';
import ActionsDropdown from './ActionsDropdown';
import { formatRelativeTime } from '../utils/dateUtils';
import './UserTable.css';

const UserTable = ({ users, onDelete, onDownload, onEdit, onToggleStatus, onResetUsage, getSubscriptionLink }) => {
  const { t } = useTranslation();

  const formatTrafficGB = (bytes) => {
    if (bytes === null || bytes === undefined) return '-';
    const gb = Number(bytes) / 1024 / 1024 / 1024;
    if (!Number.isFinite(gb)) return '-';

    if (gb < 1) return gb.toFixed(1);
    // For values >= 1 GB, remove trailing zeros
    return gb.toFixed(2).replace(/\.00$/, '').replace(/\.0$/, '');
  };

  const formatExpiry = (dateString) => formatRelativeTime(dateString, t);

  const formatTrafficUsage = (used, total) => {
    const usedText = formatTrafficGB(used);
    const totalText = formatTrafficGB(total);
    if (usedText === '-' && totalText === '-') return '-';
    if (usedText === '-') return `- / ${totalText} GB`;
    if (totalText === '-') return `${usedText} / -`;
    return `${usedText} / ${totalText} GB`;
  };

  const getTrafficPercent = (used, total) => {
    const usedNumber = Number(used);
    const totalNumber = Number(total);
    if (!Number.isFinite(usedNumber) || !Number.isFinite(totalNumber) || totalNumber <= 0) return 0;
    return Math.min(100, Math.max(0, (usedNumber / totalNumber) * 100));
  };

  const handleCopyLink = (user) => {
    if (!getSubscriptionLink) return;
    const link = getSubscriptionLink(user) || '';

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(link).then(() => {
        window.alert(t('copied_subscription_link', 'Subscription link copied!'));
      }).catch(() => fallbackCopyTextToClipboard(link));
    } else {
      fallbackCopyTextToClipboard(link);
    }
  };

  // Fallback for insecure context (http)
  function fallbackCopyTextToClipboard(text) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
      window.alert(t('copied_subscription_link', 'Subscription link copied!'));
    } catch {
      window.alert(t('copy_failed', 'Failed to copy link.'));
    }
    document.body.removeChild(textArea);
  }

  if (users.length === 0) {
    return <div className="entity-empty-state table-container"><p>{t('noUsersFound')}</p></div>;
  }

  return (
    <div className="entity-cards-container">
      {users.map((user) => {
        const trafficPercent = getTrafficPercent(user.used, user.total);
        const isOnline = user.is_online === true;
        return (
          <article className="entity-card user-card" key={user.name}>
            <div className="entity-card-header">
              <div className="entity-avatar user-avatar"><FiUser size={22} /></div>
              <div className="entity-heading">
                <h3>
                  <span
                    className={isOnline ? 'user-online-dot' : 'user-offline-dot'}
                    title={isOnline ? 'Online' : 'Offline'}
                    aria-label={isOnline ? 'Online' : 'Offline'}
                  />
                  <span className="user-name-text">{user.name}</span>
                </h3>
                <span className={`entity-status status-${user.is_active ? 'active' : 'inactive'}`}>
                  {user.is_active ? t('status_active') : t('status_inactive')}
                </span>
              </div>
            </div>

            <div className="entity-details">
              <div className="entity-detail">
                <FiClock size={16} />
                <span className="detail-label">{t('th_expiryDate')}</span>
                <strong>{formatExpiry(user.expiry_date)}</strong>
              </div>
              <div className="entity-detail">
                <FiUser size={16} />
                <span className="detail-label">{t('th_owner')}</span>
                <strong>{user.owner || '-'}</strong>
              </div>
            </div>

            <div className="entity-usage-block">
              <div className="entity-usage-heading">
                <span><FiHardDrive size={15} /> {t('th_totalTraffic')}</span>
                <strong>{formatTrafficUsage(user.used, user.total)}</strong>
              </div>
              <div className="usage-progress-track">
                <div
                  className={`usage-progress-bar ${trafficPercent >= 90 ? 'danger' : trafficPercent >= 70 ? 'warning' : ''}`}
                  style={{ width: `${trafficPercent}%` }}
                />
              </div>
            </div>

            <div className="entity-card-actions">
              <button
                className="entity-secondary-action btn-copy"
                title={t('copySubscriptionLink', 'Copy Link')}
                onClick={() => handleCopyLink(user)}
              >
                <FiCopy size={16} />
                <span>{t('copySubscriptionLink', 'Copy Link')}</span>
              </button>
              <ActionsDropdown
                actions={[
                  { label: t('editButton'), onClick: () => onEdit(user) },
                  { label: t('downloadButton'), onClick: () => onDownload(user) },
                  { label: t('resetUsageButton', 'Reset Usage'), onClick: () => onResetUsage && onResetUsage(user), className: 'secondary-action' },
                  { label: user.is_active ? t('deactivateButton', 'Deactivate') : t('activateButton', 'Activate'), onClick: () => onToggleStatus(user), className: user.is_active ? 'warning-action' : 'success-action' },
                  { label: t('deleteButton'), onClick: () => onDelete(user.uuid, user.name), className: 'danger-action' },
                ]}
              />
            </div>
          </article>
        );
      })}
    </div>
  );
};

export default UserTable;