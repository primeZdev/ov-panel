import { useEffect, useMemo, useState, useCallback } from 'react';
import apiClient from '../services/api';
import AddNodeModal from '../components/AddNodeModal';
import SetupNodeWizard from '../components/SetupNodeWizard';
import EditNodeModal from '../components/EditNodeModal';
import NodeTable from '../components/NodeTable';
import NodeLogsModal from '../components/NodeLogsModal';
import Pagination from '../components/Pagination';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../components/ui/feedback-context';
import { useToast } from '../components/ui/feedback-context';
import { PlusIcon, SearchIcon, ServerIcon, CheckCircleIcon, XCircleIcon } from '../components/ui/Icons';

const ITEMS_PER_PAGE = 10;

const NodeManagement = () => {
  const [nodes, setNodes] = useState([]);
  const [nodeInfo, setNodeInfo] = useState({});
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSetupWizardOpen, setIsSetupWizardOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isLogsModalOpen, setIsLogsModalOpen] = useState(false);
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedNodeForLogs, setSelectedNodeForLogs] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const { t } = useTranslation();
  const confirm = useConfirm();
  const toast = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const fetchNodes = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await apiClient.get('/nodes/');
      if (response.data.success) {
        setNodes(response.data.data || []);
      }
    } catch (err) {
      console.error('Error fetching nodes:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNodes();
  }, [fetchNodes]);

  useEffect(() => {
    let intervalId;
    const fetchAllNodeStatus = async () => {
      if (!nodes || nodes.length === 0) return;
      const info = {};
      await Promise.all(
        nodes.map(async (node) => {
          try {
            const res = await apiClient.get(`/nodes/${node.id}/status/`);
            if (res.data.success && res.data.data) {
              info[node.id] = {
                ...(res.data.data.node_info || {}),
                status: res.data.data.status || 'inactive',
              };
            } else {
              info[node.id] = { status: 'inactive' };
            }
          } catch {
            info[node.id] = { status: 'inactive' };
          }
        })
      );
      setNodeInfo(info);
    };
    fetchAllNodeStatus();
    intervalId = setInterval(fetchAllNodeStatus, 10000);
    return () => clearInterval(intervalId);
  }, [nodes]);

  const nodeStats = useMemo(() => {
    const activeCount = nodes.filter((node) => nodeInfo[node.id]?.status === 'active').length;
    return { total: nodes.length, active: activeCount, inactive: nodes.length - activeCount };
  }, [nodes, nodeInfo]);

  const filteredNodes = useMemo(
    () => nodes.filter((node) => node.name.toLowerCase().includes(searchTerm.toLowerCase())),
    [nodes, searchTerm]
  );

  const totalPages = Math.ceil(filteredNodes.length / ITEMS_PER_PAGE);

  const paginatedNodes = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredNodes.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredNodes, currentPage]);

  const handleSearchChange = (event) => {
    setSearchTerm(event.target.value);
    setCurrentPage(1);
  };

  const handleDelete = async (nodeId, nodeName) => {
    const ok = await confirm({
      title: t('deleteNodeTitle'),
      message: `${t('deleteNodeConfirm')} ${nodeName}?`,
      confirmLabel: t('deleteButton'),
      cancelLabel: t('cancelButton'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const response = await apiClient.delete(`/nodes/${nodeId}`);
      if (response.data.success) {
        toast.success(t('nodeDeletedSuccess'));
        fetchNodes();
      } else {
        toast.error(response.data.msg || t('nodeDeleteFailed'));
      }
    } catch {
      toast.error(t('nodeDeleteFailed'));
    }
  };

  const handleCheckStatus = async (nodeId) => {
    try {
      const response = await apiClient.get(`/nodes/${nodeId}/status/?check=true`);
      toast.info(response.data.msg || t('statusCheckComplete'));
      fetchNodes();
    } catch {
      toast.error(t('statusCheckFailed'));
    }
  };

  const handleNodeCreated = () => {
    setIsAddModalOpen(false);
    setIsSetupWizardOpen(false);
    fetchNodes();
  };

  const handleOpenEditModal = (node) => {
    setSelectedNode(node);
    setIsEditModalOpen(true);
  };

  const handleOpenLogsModal = (node) => {
    setSelectedNodeForLogs(node);
    setIsLogsModalOpen(true);
  };

  const handleNodeUpdated = () => {
    setIsEditModalOpen(false);
    setSelectedNode(null);
    fetchNodes();
  };

  const handleLogsModalClose = () => {
    setIsLogsModalOpen(false);
    setSelectedNodeForLogs(null);
  };

  return (
    <div id="nodes-view" className="view">
      <div className="view-header">
        <div className="view-heading">
          <h1 className="view-title">{t('nodeManagement')}</h1>
          <p className="view-subtitle">{t('nodesSubtitle')}</p>
        </div>
        <div className="node-header-actions">
          <button type="button" onClick={() => setIsSetupWizardOpen(true)} className="btn btn-secondary">
            <ServerIcon size={16} />
            <span>{t('setupNodeTitle')}</span>
          </button>
          <button type="button" onClick={() => setIsAddModalOpen(true)} className="btn btn-primary">
            <PlusIcon size={16} />
            <span>{t('addNewNode')}</span>
          </button>
        </div>
      </div>

      <div className="kpi-strip summary cols-3" role="group" aria-label={t('nodeSummary')}>
        <div className="kpi" data-tone="accent">
          <span className="kpi-icon-box"><ServerIcon size={18} /></span>
          <div className="kpi-body">
            <span className="kpi-label">{t('nodesTotal')}</span>
            <span className="kpi-number">{nodeStats.total}</span>
          </div>
        </div>
        <div className="kpi" data-tone="success">
          <span className="kpi-icon-box"><CheckCircleIcon size={18} /></span>
          <div className="kpi-body">
            <span className="kpi-label">{t('nodesActive')}</span>
            <span className="kpi-number">{nodeStats.active}</span>
          </div>
        </div>
        <div className="kpi" data-tone="danger">
          <span className="kpi-icon-box"><XCircleIcon size={18} /></span>
          <div className="kpi-body">
            <span className="kpi-label">{t('nodesInactive')}</span>
            <span className="kpi-number">{nodeStats.inactive}</span>
          </div>
        </div>
      </div>

      <div className="list-toolbar">
        <div className="search-container">
          <SearchIcon size={16} className="search-icon" />
          <input
            type="search"
            placeholder={t('searchByNodeName')}
            value={searchTerm}
            onChange={handleSearchChange}
            className="search-input"
            aria-label={t('searchByNodeName')}
          />
        </div>
        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
      </div>

      <NodeTable
        nodes={paginatedNodes}
        isLoading={isLoading}
        nodeInfo={nodeInfo}
        onDelete={handleDelete}
        onCheckStatus={handleCheckStatus}
        onEdit={handleOpenEditModal}
        onViewLogs={handleOpenLogsModal}
        hasSearch={searchTerm.trim().length > 0}
      />

      {isAddModalOpen && <AddNodeModal onClose={() => setIsAddModalOpen(false)} onNodeCreated={handleNodeCreated} />}
      {isSetupWizardOpen && <SetupNodeWizard onClose={() => setIsSetupWizardOpen(false)} onNodeCreated={handleNodeCreated} />}
      {isEditModalOpen && (
        <EditNodeModal node={selectedNode} onClose={() => setIsEditModalOpen(false)} onNodeUpdated={handleNodeUpdated} />
      )}
      {isLogsModalOpen && (
        <NodeLogsModal node={selectedNodeForLogs} isOpen={isLogsModalOpen} onClose={handleLogsModalClose} />
      )}
    </div>
  );
};

export default NodeManagement;
