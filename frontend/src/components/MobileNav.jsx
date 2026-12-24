import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { DashboardIcon, UsersIcon, ServerIcon, ShieldIcon, SettingsIcon } from './ui/Icons';

const MobileNav = () => {
  const { t } = useTranslation();
  const { userRole } = useAuth();

  return (
    <nav className="mobile-nav" aria-label={t('navigation')}>
      <NavLink to="/" end className="mobile-nav-link">
        <DashboardIcon size={20} />
        <span>{t('dashboard')}</span>
      </NavLink>
      <NavLink to="/users" className="mobile-nav-link">
        <UsersIcon size={20} />
        <span>{t('users')}</span>
      </NavLink>
      {userRole !== 'admin' && (
        <NavLink to="/nodes" className="mobile-nav-link">
          <ServerIcon size={20} />
          <span>{t('nodes')}</span>
        </NavLink>
      )}
      {userRole === 'main_admin' && (
        <NavLink to="/admins" className="mobile-nav-link">
          <ShieldIcon size={20} />
          <span>{t('admins')}</span>
        </NavLink>
      )}
      {userRole === 'main_admin' && (
        <NavLink to="/settings" className="mobile-nav-link">
          <SettingsIcon size={20} />
          <span>{t('panelSettings')}</span>
        </NavLink>
      )}
    </nav>
  );
};

export default MobileNav;
