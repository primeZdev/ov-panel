import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { Brand } from './ui/Brand';
import {
  DashboardIcon,
  UsersIcon,
  ServerIcon,
  ShieldIcon,
  SettingsIcon,
} from './ui/Icons';

const NavItem = ({ to, end, icon, label }) => (
  <li>
    <NavLink to={to} end={end} className="nav-link">
      <span className="icon-wrapper">{icon}</span>
      <span>{label}</span>
    </NavLink>
  </li>
);

const Sidebar = () => {
  const { t } = useTranslation();
  const { userRole } = useAuth();
  const panelVersion = import.meta.env.VITE_APP_VERSION;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <Brand />
      </div>

      <nav aria-label={t('navigation')}>
        <div className="nav-section-label">{t('navigation')}</div>
        <ul>
          <NavItem to="/" end icon={<DashboardIcon size={19} />} label={t('dashboard')} />
          <NavItem to="/users" icon={<UsersIcon size={19} />} label={t('userManagement')} />
          {userRole !== 'admin' && (
            <NavItem to="/nodes" icon={<ServerIcon size={19} />} label={t('nodeManagement')} />
          )}
          {userRole === 'main_admin' && (
            <NavItem to="/admins" icon={<ShieldIcon size={19} />} label={t('adminManagement')} />
          )}
          {userRole === 'main_admin' && (
            <NavItem to="/settings" icon={<SettingsIcon size={19} />} label={t('panelSettings')} />
          )}
        </ul>
      </nav>

      <div className="sidebar-footer">
        <span className="sidebar-footer-label">{t('panelVersion')}</span>
        <span className="sidebar-footer-version">v{panelVersion}</span>
      </div>
    </aside>
  );
};

export default Sidebar;
