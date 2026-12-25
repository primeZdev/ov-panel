import { useState, useEffect, useMemo } from 'react';
import apiClient from '../services/api';
import UserTable from '../components/UserTable';
import AddUserModal from '../components/AddUserModal';
import EditUserModal from '../components/EditUserModal';
import SelectNodeForDownloadModal from '../components/SelectNodeForDownloadModal';
import Pagination from '../components/Pagination';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../components/ui/feedback-context';
import { useToast } from '../components/ui/feedback-context';
import { PlusIcon, SearchIcon, UsersIcon, CheckCircleIcon, XCircleIcon, ActivityIcon } from '../components/ui/Icons';

const ITEMS_PER_PAGE = 10;

const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [subscriptionSettings, setSubscriptionSettings] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const { t } = useTranslation();
  const confirm = useConfirm();
  const toast = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const fetchUsers = async () => {
    try {
      const response = await apiClient.get('/users/');
      if (response.data.success && Array.isArray(response.data.data)) {
        setUsers(response.data.data.slice().reverse());
      } else {
        setUsers([]);
      }
    } catch (err) {
      console.error('Error fetching users:', err);
      setUsers([]);
    }
  };

  const fetchSubscriptionSettings = async () => {
    try {
      const response = await apiClient.get('/server/settings');
      if (response.data.success && response.data.data) {
        setSubscriptionSettings(response.data.data);
      }
    } catch (err) {
      console.error('Error fetching subscription settings:', err);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchSubscriptionSettings();
  }, []);

  const userStats = useMemo(() => {
    const activeUsersCount = users.filter((user) => user.is_active).length;
    const onlineUsersCount = users.filter((user) => user.is_online).length;
    return {
      total: users.length,
      active: activeUsersCount,
      inactive: users.length - activeUsersCount,
      online: onlineUsersCount,
    };
  }, [users]);

  const filteredUsers = useMemo(
    () => users.filter((user) => user.name.toLowerCase().includes(searchTerm.toLowerCase())),
    [users, searchTerm]
  );

  const totalPages = Math.ceil(filteredUsers.length / ITEMS_PER_PAGE);

  const paginatedUsers = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredUsers.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredUsers, currentPage]);

  const handleSearchChange = (event) => {
    setSearchTerm(event.target.value);
    setCurrentPage(1);
  };

  const handleDelete = async (uuid, name) => {
    const ok = await confirm({
      title: t('deleteUserTitle'),
      message: t('deleteUserConfirm', { name }),
      confirmLabel: t('deleteButton'),
      cancelLabel: t('cancelButton'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await apiClient.delete(`/users/${uuid}`);
      toast.success(t('userDeletedSuccess', { name }));
      fetchUsers();
    } catch {
      toast.error(t('userDeleteFailed'));
    }
  };

  const handleToggleStatus = async (user) => {
    const newStatus = !user.is_active;
    const ok = await confirm({
      title: newStatus ? t('activateUserTitle') : t('deactivateUserTitle'),
      message: newStatus
        ? t('activateUserConfirm', { name: user.name })
        : t('deactivateUserConfirm', { name: user.name }),
      confirmLabel: t('confirmButton'),
      cancelLabel: t('cancelButton'),
      tone: newStatus ? 'default' : 'danger',
    });
    if (!ok) return;

    try {
      const response = await apiClient.put(`/users/${user.uuid}/status`, {
        name: user.name,
        status: !user.is_active,
        expiry_date: null,
      });
      if (response.data.success) {
        toast.success(newStatus ? t('userActivatedSuccess', { name: user.name }) : t('userDeactivatedSuccess', { name: user.name }));
        fetchUsers();
      } else {
        toast.error(t('userStatusFailed'));
      }
    } catch {
      toast.error(t('userStatusFailed'));
    }
  };

  const handleResetUsage = async (user) => {
    const ok = await confirm({
      title: t('resetUsageTitle'),
      message: t('resetUsageConfirm', { name: user.name }),
      confirmLabel: t('resetUsageButton'),
      cancelLabel: t('cancelButton'),
      tone: 'default',
    });
    if (!ok) return;

    try {
      const response = await apiClient.get(`/users/${user.uuid}`);
      if (response.data.success) {
        toast.success(t('usageResetSuccess', { name: user.name }));
        fetchUsers();
      } else {
        toast.error(t('usageResetFailed', { name: user.name }));
      }
    } catch {
      toast.error(t('usageResetFailed', { name: user.name }));
    }
  };

  const handleOpenDownloadModal = (user) => {
    setSelectedUser(user);
    setIsDownloadModalOpen(true);
  };

  const handleUserAdded = () => {
    setIsAddModalOpen(false);
    fetchUsers();
  };

  const handleEdit = (user) => {
    setSelectedUser(user);
    setIsEditModalOpen(true);
  };

  const handleUserUpdated = () => {
    setIsEditModalOpen(false);
    setSelectedUser(null);
    fetchUsers();
  };

  const getSubscriptionLink = (user) => {
    if (!subscriptionSettings || !user || !user.uuid) return '';
    let prefix = subscriptionSettings.subscription_url_prefix;
    let path = subscriptionSettings.subscription_path || '';
    if (!prefix.endsWith('/')) prefix += '/';
    if (path.startsWith('/')) path = path.slice(1);
    if (path && !path.endsWith('/')) path += '/';
    return `${prefix}${path}${user.uuid}`;
  };

  return (
    <div id="users-view" className="view">
      <div className="view-header">
        <div className="view-heading">
          <h1 className="view-title">{t('userManagement')}</h1>
          <p className="view-subtitle">{t('usersSubtitle')}</p>
        </div>
        <button type="button" onClick={() => setIsAddModalOpen(true)} className="btn btn-primary">
          <PlusIcon size={16} />
          <span>{t('addNewUser')}</span>
        </button>
      </div>

      <div className="kpi-strip summary cols-4" role="group" aria-label={t('userSummary')}>
        <div className="kpi" data-tone="accent">
          <span className="kpi-icon-box"><UsersIcon size={18} /></span>
          <div className="kpi-body">
            <span className="kpi-label">{t('totalUsers')}</span>
            <span className="kpi-number">{userStats.total}</span>
          </div>
        </div>
        <div className="kpi" data-tone="success">
          <span className="kpi-icon-box"><CheckCircleIcon size={18} /></span>
          <div className="kpi-body">
            <span className="kpi-label">{t('activeUsers')}</span>
            <span className="kpi-number">{userStats.active}</span>
          </div>
        </div>
        <div className="kpi" data-tone="danger">
          <span className="kpi-icon-box"><XCircleIcon size={18} /></span>
          <div className="kpi-body">
            <span className="kpi-label">{t('inactiveUsers')}</span>
            <span className="kpi-number">{userStats.inactive}</span>
          </div>
        </div>
        <div className="kpi" data-tone="success">
          <span className="kpi-icon-box"><ActivityIcon size={18} /></span>
          <div className="kpi-body">
            <span className="kpi-label">{t('onlineUsers')}</span>
            <span className="kpi-number">{userStats.online}</span>
          </div>
        </div>
      </div>

      <div className="list-toolbar">
        <div className="search-container">
          <SearchIcon size={16} className="search-icon" />
          <input
            type="search"
            placeholder={t('searchByUsername')}
            value={searchTerm}
            onChange={handleSearchChange}
            className="search-input"
            aria-label={t('searchByUsername')}
          />
        </div>
        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
      </div>

      <UserTable
        users={paginatedUsers}
        onDelete={handleDelete}
        onDownload={handleOpenDownloadModal}
        onEdit={handleEdit}
        onToggleStatus={handleToggleStatus}
        onResetUsage={handleResetUsage}
        getSubscriptionLink={getSubscriptionLink}
        hasSearch={searchTerm.trim().length > 0}
      />

      {isAddModalOpen && (
        <AddUserModal onClose={() => setIsAddModalOpen(false)} onUserAdded={handleUserAdded} />
      )}
      {isEditModalOpen && (
        <EditUserModal user={selectedUser} onClose={() => setIsEditModalOpen(false)} onUserUpdated={handleUserUpdated} />
      )}
      {isDownloadModalOpen && (
        <SelectNodeForDownloadModal user={selectedUser} onClose={() => setIsDownloadModalOpen(false)} />
      )}
    </div>
  );
};

export default UserManagement;
