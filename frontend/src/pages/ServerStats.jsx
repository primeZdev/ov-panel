import { useState, useEffect, useMemo } from 'react';
import apiClient from '../services/api';
import { useTranslation } from 'react-i18next';
import BackupRestoreModal from '../components/BackupRestore';
import { useAuth } from '../context/AuthContext';
import {
  CpuIcon,
  MemoryIcon,
  DiskIcon,
  ClockIcon,
  ServerIcon,
  UsersIcon,
  DatabaseIcon,
  ArrowRightIcon,
  DashboardIcon,
} from '../components/ui/Icons';

const formatBytes = (bytes, decimals = 2) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

const formatUptime = (seconds) => {
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return { days: d, hours: h, minutes: m };
};

const meterTone = (percent) => {
  if (percent >= 90) return 'danger';
  if (percent >= 75) return 'warning';
  return 'accent';
};

const Kpi = ({ icon, label, value, unit, meta, metaRight, percent, tone = 'accent' }) => (
  <div className="kpi" data-tone={tone}>
    <div className="kpi-top">
      <span className="kpi-icon">{icon}</span>
      <span>{label}</span>
    </div>
    <div className="kpi-value">
      {value}
      {unit && <small>{unit}</small>}
    </div>
    {percent !== undefined ? (
      <div className={`kpi-meter tone-${tone}`}>
        <span style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
      </div>
    ) : null}
    {(meta || metaRight) && (
      <div className="kpi-meta">
        <span>{meta}</span>
        {metaRight && <strong>{metaRight}</strong>}
      </div>
    )}
  </div>
);

const ServerStats = () => {
  const [stats, setStats] = useState(null);
  const [nodes, setNodes] = useState([]);
  const [nodeInfo, setNodeInfo] = useState({});
  const [users, setUsers] = useState([]);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const { t } = useTranslation();
  const { userRole } = useAuth();
  const canManageBackups = userRole === 'main_admin';

  const nodeStats = useMemo(() => {
    const activeCount = nodes.filter((node) => nodeInfo[node.id]?.status === 'active').length;
    return { total: nodes.length, active: activeCount, inactive: nodes.length - activeCount };
  }, [nodes, nodeInfo]);

  const userStats = useMemo(() => {
    const activeUsers = users.filter((user) => user.is_active).length;
    return { total: users.length, active: activeUsers, inactive: users.length - activeUsers };
  }, [users]);

  useEffect(() => {
    if (!nodes.length) {
      setNodeInfo({});
      return undefined;
    }

    let intervalId;
    const fetchAllNodeStatus = async () => {
      const info = {};
      await Promise.all(
        nodes.map(async (node) => {
          try {
            const res = await apiClient.get(`/nodes/${node.id}/status/`);
            info[node.id] = {
              status: res.data.success && res.data.data?.status === 'active' ? 'active' : 'inactive',
            };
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

  useEffect(() => {
    const fetchServerData = async () => {
      try {
        const response = await apiClient.get('/server/info');
        if (response.data.success) {
          setStats(response.data.data);
        }
      } catch (error) {
        console.error('Error fetching server info:', error);
      }
    };

    const fetchNodes = async () => {
      try {
        const response = await apiClient.get('/nodes/');
        if (response.data.success) {
          setNodes(response.data.data || []);
        }
      } catch (error) {
        console.error('Error fetching nodes:', error);
      }
    };

    const fetchUsers = async () => {
      try {
        const response = await apiClient.get('/users/');
        if (response.data.success) {
          setUsers(response.data.data || []);
        }
      } catch (error) {
        console.error('Error fetching users:', error);
      }
    };

    fetchServerData();
    fetchNodes();
    fetchUsers();
    const intervalId = setInterval(fetchServerData, 5000);
    return () => clearInterval(intervalId);
  }, []);

  if (!stats) {
    return (
      <div id="dashboard-view" className="view">
        <div className="view-header">
          <div className="view-heading">
            <h1 className="view-title">{t('dashboard')}</h1>
          </div>
        </div>
        <div className="loading-block">
          <span className="spinner" aria-hidden="true" />
          <span>{t('loading')}</span>
        </div>
      </div>
    );
  }

  const cpu = Number(stats.cpu) || 0;
  const mem = Number(stats.memory_percent) || 0;
  const disk = Number(stats.disk_percent) || 0;
  const up = formatUptime(stats.uptime || 0);
  const upLabel = `${up.days}${t('unitDays')}`;
  const upSub = `${up.hours}${t('unitHours')} ${up.minutes}${t('unitMinutes')}`;

  return (
    <div id="dashboard-view" className="view">
      <div className="view-header">
        <div className="view-heading">
          <h1 className="view-title">{t('dashboard')}</h1>
          <p className="view-subtitle">{t('dashboardSubtitle')}</p>
        </div>
        <div className="refresh-hint">
          <span className="live-dot" aria-hidden="true" />
          <span>{t('liveEvery5s')}</span>
        </div>
      </div>

      <section className="section-block" aria-labelledby="server-heading">
        <div className="section-heading">
          <h2 className="section-title" id="server-heading">{t('server')}</h2>
          <span className="section-caption">{t('serverCaption')}</span>
        </div>
        <div className="kpi-strip">
          <Kpi
            icon={<CpuIcon size={15} />}
            label={t('averageCPU')}
            value={cpu.toFixed(1)}
            unit="%"
            percent={cpu}
            tone={meterTone(cpu)}
            meta={t('currentUsage')}
          />
          <Kpi
            icon={<MemoryIcon size={15} />}
            label={t('memory')}
            value={mem.toFixed(1)}
            unit="%"
            percent={mem}
            tone={meterTone(mem)}
            meta={`${formatBytes(stats.memory_used)} / ${formatBytes(stats.memory_total)}`}
          />
          <Kpi
            icon={<DiskIcon size={15} />}
            label={t('disk')}
            value={disk.toFixed(1)}
            unit="%"
            percent={disk}
            tone={meterTone(disk)}
            meta={`${formatBytes(stats.disk_used)} / ${formatBytes(stats.disk_total)}`}
          />
          <Kpi
            icon={<ClockIcon size={15} />}
            label={t('uptime')}
            value={upLabel}
            meta={upSub}
          />
        </div>
      </section>

      <section className="section-block" aria-labelledby="fleet-heading">
        <div className="section-heading">
          <h2 className="section-title" id="fleet-heading">{t('fleetAtAGlance')}</h2>
        </div>
        <div className="work-pair">
          <div className="work-tile">
            <div className="work-tile-head">
              <span className="work-tile-title"><ServerIcon size={16} /> {t('nodes')}</span>
              <span className="work-tile-total">{nodeStats.total}<small>{t('total')}</small></span>
            </div>
            <div className="work-legend">
              <span><i className="work-dot is-success" />{t('nodesActive')} <strong>{nodeStats.active}</strong></span>
              <span><i className="work-dot is-danger" />{t('nodesInactive')} <strong>{nodeStats.inactive}</strong></span>
            </div>
          </div>

          <div className="work-tile">
            <div className="work-tile-head">
              <span className="work-tile-title"><UsersIcon size={16} /> {t('users')}</span>
              <span className="work-tile-total">{userStats.total}<small>{t('total')}</small></span>
            </div>
            <div className="work-legend">
              <span><i className="work-dot is-success" />{t('activeUsers')} <strong>{userStats.active}</strong></span>
              <span><i className="work-dot is-danger" />{t('inactiveUsers')} <strong>{userStats.inactive}</strong></span>
            </div>
          </div>

          {canManageBackups ? (
            <button type="button" className="work-tile backup-tile" onClick={() => setShowBackupModal(true)}>
              <div className="work-tile-head">
                <span className="work-tile-title">
                  <span className="backup-tile-icon"><DatabaseIcon size={16} /></span>
                  {t('backupRestore')}
                </span>
              </div>
              <span className="backup-tile-cta">
                {t('manageBackups')} <ArrowRightIcon size={15} />
              </span>
            </button>
          ) : (
            <div className="work-tile">
              <div className="work-tile-head">
                <span className="work-tile-title"><DashboardIcon size={16} /> {t('quickAccess')}</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {canManageBackups && (
        <BackupRestoreModal isOpen={showBackupModal} onClose={() => setShowBackupModal(false)} />
      )}
    </div>
  );
};

export default ServerStats;
