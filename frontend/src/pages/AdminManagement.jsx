import { useEffect, useMemo, useState, useCallback } from 'react';
import apiClient from '../services/api';
import AddAdminModal from '../components/AddAdminModal';
import EditAdminModal from '../components/EditAdminModal';
import AdminTable from '../components/AdminTable';
import Pagination from '../components/Pagination';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../components/ui/feedback-context';
import { useToast } from '../components/ui/feedback-context';
import { PlusIcon, SearchIcon, ShieldIcon } from '../components/ui/Icons';

const ITEMS_PER_PAGE = 10;

const AdminManagement = () => {
  const [admins, setAdmins] = useState([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const { t } = useTranslation();
  const confirm = useConfirm();
  const toast = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const fetchAdmins = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await apiClient.get('/admin/');
      if (response.data.success) {
        setAdmins(response.data.data || []);
      }
    } catch (err) {
      console.error('Error fetching admins:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const adminStats = useMemo(() => ({ total: admins.length }), [admins]);

  const filteredAdmins = useMemo(
    () => admins.filter((admin) => admin.username.toLowerCase().includes(searchTerm.toLowerCase())),
    [admins, searchTerm]
  );

  const totalPages = Math.ceil(filteredAdmins.length / ITEMS_PER_PAGE);

  const paginatedAdmins = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredAdmins.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredAdmins, currentPage]);

  const handleSearchChange = (event) => {
    setSearchTerm(event.target.value);
    setCurrentPage(1);
  };

  const handleAdminCreated = () => {
    setIsAddModalOpen(false);
    fetchAdmins();
  };

  const handleOpenEditModal = (admin) => {
    setSelectedAdmin(admin);
    setIsEditModalOpen(true);
  };

  const handleAdminUpdated = () => {
    setIsEditModalOpen(false);
    setSelectedAdmin(null);
    fetchAdmins();
  };

  const handleDelete = async (admin) => {
    const ok = await confirm({
      title: t('deleteAdminTitle'),
      message: `${t('deleteAdminConfirm')} ${admin.username}?`,
      confirmLabel: t('deleteButton'),
      cancelLabel: t('cancelButton'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const response = await apiClient.delete(`/admin/${admin.username}`);
      if (response.data.success) {
        toast.success(t('adminDeletedSuccess'));
        fetchAdmins();
      } else {
        toast.error(response.data.msg || t('unableToDeleteAdmin'));
      }
    } catch {
      toast.error(t('errorDeletingAdmin'));
    }
  };

  return (
    <div id="admins-view" className="view">
      <div className="view-header">
        <div className="view-heading">
          <h1 className="view-title">{t('adminManagement')}</h1>
          <p className="view-subtitle">{t('adminsSubtitle')}</p>
        </div>
        <button type="button" onClick={() => setIsAddModalOpen(true)} className="btn btn-primary">
          <PlusIcon size={16} />
          <span>{t('addNewAdmin')}</span>
        </button>
      </div>

      <div className="kpi-strip summary cols-1" role="group" aria-label={t('adminSummary')}>
        <div className="kpi" data-tone="accent">
          <span className="kpi-icon-box"><ShieldIcon size={18} /></span>
          <div className="kpi-body">
            <span className="kpi-label">{t('adminsTotal')}</span>
            <span className="kpi-number">{adminStats.total}</span>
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

      <AdminTable
        admins={paginatedAdmins}
        isLoading={isLoading}
        onEdit={handleOpenEditModal}
        onDelete={handleDelete}
        hasSearch={searchTerm.trim().length > 0}
      />

      {isAddModalOpen && <AddAdminModal onClose={() => setIsAddModalOpen(false)} onAdminCreated={handleAdminCreated} />}
      {isEditModalOpen && (
        <EditAdminModal admin={selectedAdmin} onClose={() => setIsEditModalOpen(false)} onAdminUpdated={handleAdminUpdated} />
      )}
    </div>
  );
};

export default AdminManagement;
