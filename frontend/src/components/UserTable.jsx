import { useTranslation } from 'react-i18next';
import ActionsDropdown from './ActionsDropdown';
import { formatRelativeTime } from '../utils/dateUtils';
import { useToast } from './ui/feedback-context';
import {
  CopyIcon,
  ClockIcon,
  DiskIcon,
  UserIcon,
  EditIcon,
  DownloadIcon,
  ResetIcon,
  PowerOnIcon,
  PowerOffIcon,
  DeleteIcon,
  UsersIcon,
  SearchIcon,
} from './ui/Icons';

const UserTable = ({ users, onDelete, onDownload, onEdit, onToggleStatus, onResetUsage, getSubscriptionLink, hasSearch }) => {
  const { t } = useTranslation();
  const toast = useToast();

  const formatTrafficGB = (bytes) => {
    if (bytes === null || bytes === undefined) return '-';
    const gb = Number(bytes) / 1024 / 1024 / 1024;
    if (!Number.isFinite(gb)) return '-';
    if (gb < 1) return gb.toFixed(1);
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

  const copyLink = (user) => {
    if (!getSubscriptionLink) return;
    const link = getSubscriptionLink(user) || '';
    if (!link) {
      toast.error(t('copy_failed'));
      return;
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard
        .writeText(link)
        .then(() => toast.success(t('copied_subscription_link')))
        .catch(() => fallbackCopyTextToClipboard(link));
    } else {
      fallbackCopyTextToClipboard(link);
    }
  };

  function fallbackCopyTextToClipboard(text) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
      toast.success(t('copied_subscription_link'));
    } catch {
      toast.error(t('copy_failed'));
    }
    document.body.removeChild(textArea);
  }

  if (users.length === 0) {
    return (
      <div className="entity-empty-state">
        <span className="empty-icon">{hasSearch ? <SearchIcon size={18} /> : <UsersIcon size={18} />}</span>
        <h4>{hasSearch ? t('noSearchResults') : t('noUsersFound')}</h4>
        <p>{hasSearch ? t('noSearchResultsHint') : t('noUsersFoundHint')}</p>
      </div>
    );
  }

  return (
    <div className="entity-cards-container">
      {users.map((user) => {
        const trafficPercent = getTrafficPercent(user.used, user.total);
        const isOnline = user.is_online === true;
        const expiryText = formatExpiry(user.expiry_date);
        const expiryDate = user.expiry_date ? new Date(user.expiry_date) : null;
        const daysLeft = expiryDate && !Number.isNaN(expiryDate.getTime())
          ? Math.ceil((expiryDate - new Date()) / 86400000)
          : null;
        const expiryTone = daysLeft !== null && daysLeft <= 0 ? 'is-expired' : daysLeft !== null && daysLeft <= 3 ? 'is-soon' : '';

        return (
          <article className="entity-card user-card" key={user.name}>
            <div className="entity-card-header">
              <div className="entity-avatar user-avatar"><UserIcon size={18} /></div>
              <div className="entity-heading">
                <h3>
                  <span
                    className={isOnline ? 'user-online-dot' : 'user-offline-dot'}
                    title={isOnline ? t('status_online') : t('status_offline')}
                    aria-label={isOnline ? t('status_online') : t('status_offline')}
                  />
                  <span className="user-name-text">{user.name}</span>
                </h3>
                <span className={`entity-status status-${user.is_active ? 'active' : 'inactive'}`}>
                  {user.is_active ? t('status_active') : t('status_inactive')}
                </span>
              </div>
            </div>

            <div className="entity-card-body">
              <div className="entity-details">
                <div className="entity-detail">
                  <span className="entity-detail-top"><ClockIcon size={14} /> {t('th_expiryDate')}</span>
                  <strong className={expiryTone} title={expiryDate && !Number.isNaN(expiryDate.getTime()) ? expiryDate.toLocaleDateString('en-CA') : expiryText}>
                    {expiryText}
                  </strong>
                </div>
                <div className="entity-detail">
                  <span className="entity-detail-top"><UserIcon size={14} /> {t('th_owner')}</span>
                  <strong dir="auto">{user.owner || '-'}</strong>
                </div>
              </div>

              <div className="entity-usage-block">
                <div className="entity-usage-heading">
                  <span><DiskIcon size={14} /> {t('th_totalTraffic')}</span>
                  <strong dir="ltr">{formatTrafficUsage(user.used, user.total)}</strong>
                </div>
                <div className="usage-progress-track" role="progressbar" aria-valuenow={Math.round(trafficPercent)} aria-valuemin={0} aria-valuemax={100}>
                  <div
                    className={`usage-progress-bar ${trafficPercent >= 90 ? 'danger' : trafficPercent >= 70 ? 'warning' : ''}`}
                    style={{ width: `${trafficPercent}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="entity-card-actions">
              <button
                type="button"
                className="entity-secondary-action btn-copy"
                title={t('copySubscriptionLink')}
                onClick={() => copyLink(user)}
              >
                <CopyIcon size={15} />
                <span>{t('copySubscriptionLink')}</span>
              </button>
              <ActionsDropdown
                label={`${t('actionsFor', 'Actions for')} ${user.name}`}
                actions={[
                  { label: t('editButton'), icon: <EditIcon size={15} />, onClick: () => onEdit(user) },
                  { label: t('downloadButton'), icon: <DownloadIcon size={15} />, onClick: () => onDownload(user) },
                  { label: t('resetUsageButton'), icon: <ResetIcon size={15} />, onClick: () => onResetUsage && onResetUsage(user), className: 'secondary-action' },
                  {
                    label: user.is_active ? t('deactivateButton') : t('activateButton'),
                    icon: user.is_active ? <PowerOffIcon size={15} /> : <PowerOnIcon size={15} />,
                    onClick: () => onToggleStatus(user),
                    className: user.is_active ? 'warning-action' : 'success-action',
                  },
                  { label: t('deleteButton'), icon: <DeleteIcon size={15} />, onClick: () => onDelete(user.uuid, user.name), className: 'danger-action' },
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
