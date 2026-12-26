import { Outlet } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import apiClient from '../services/api';
import ReactMarkdown from 'react-markdown';
import { Brand } from '../components/ui/Brand';
import {
  LogoutIcon,
  RefreshIcon,
  MenuIcon,
  GithubIcon,
  TelegramIcon,
  LanguageIcon,
  ExternalIcon,
  DocsIcon,
  AlertIcon,
  CloseIcon,
  ChevronRightIcon,
} from '../components/ui/Icons';

const DashboardLayout = () => {
  const { logout } = useAuth();
  const { t, i18n } = useTranslation();
  const [updateInfo, setUpdateInfo] = useState(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleRefresh = () => {
    window.location.reload();
  };

  const changeLanguage = () => {
    const newLang = i18n.language === 'en' ? 'fa' : 'en';
    i18n.changeLanguage(newLang);
    setMobileMenuOpen(false);
  };

  const checkForUpdate = async () => {
    try {
      const response = await apiClient.get('/server/check-update');
      if (response.data.success && response.data.data.update_available) {
        setUpdateInfo(response.data.data);
        setShowUpdateModal(true);
      }
    } catch (error) {
      console.error('Failed to check for updates:', error);
    }
  };

  useEffect(() => {
    checkForUpdate();
  }, []);

  const handleUpdateClick = () => {
    window.open(updateInfo.release_url, '_blank', 'noopener,noreferrer');
    setShowUpdateModal(false);
  };

  const handleDismissUpdate = () => {
    setShowUpdateModal(false);
  };

  const isFa = i18n.language === 'fa';

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="content-wrapper">
        <header className="main-header">
          <div className="header-logo-container">
            <Brand compact />
          </div>
          <button
            type="button"
            className={`mobile-menu-toggle ${mobileMenuOpen ? 'is-open' : ''}`}
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? t('closeMenu') : t('openMenu')}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-header-menu"
          >
            <MenuIcon size={21} />
          </button>
          <div className="header-actions">
            <a href="https://t.me/primezdev" target="_blank" rel="noopener noreferrer" className="action-btn header-link header-resource-link" title="Telegram">
              <TelegramIcon size={18} />
            </a>
            <a href="https://github.com/primeZdev/ov-panel" target="_blank" rel="noopener noreferrer" className="action-btn header-link header-resource-link" title="GitHub">
              <GithubIcon size={18} />
            </a>
            <a href="https://primezdev.github.io/ov-doc/" target="_blank" rel="noopener noreferrer" className="action-btn header-link header-resource-link" title={t('documentation')}>
              <DocsIcon size={18} />
            </a>
            <a
              href="https://nowpayments.io/donation/primeZdev"
              target="_blank"
              rel="noopener noreferrer"
              className="donation-link"
              title={t('donate')}
              aria-label={t('donate')}
            >
              <span className="donation-heart" aria-hidden="true">♥</span>
              <span className="donation-label">{t('donate')}</span>
            </a>
            <span className="header-divider header-link" aria-hidden="true" />
            <button
              type="button"
              onClick={changeLanguage}
              className={`action-btn header-link ${isFa ? 'is-active' : ''}`}
              title={t('changeLanguage')}
              aria-label={t('changeLanguage')}
            >
              <LanguageIcon size={18} />
            </button>
            <button type="button" onClick={handleRefresh} className="action-btn" title={t('refresh')} aria-label={t('refresh')}>
              <RefreshIcon size={18} />
            </button>
            <button type="button" onClick={logout} className="logout-btn">
              <LogoutIcon size={17} />
              <span className="logout-text">{t('logout')}</span>
            </button>
          </div>
          {mobileMenuOpen && (
            <nav id="mobile-header-menu" className="mobile-header-menu" aria-label={t('headerMenu')}>
              <a href="https://nowpayments.io/donation/primeZdev" target="_blank" rel="noopener noreferrer" className="mobile-menu-item donation-menu-item" style={{ '--menu-index': 0 }} onClick={() => setMobileMenuOpen(false)}>
                <span className="mobile-menu-icon donation-menu-icon"><span aria-hidden="true">♥</span></span>
                <span>{t('donate')}</span>
              </a>
              <button type="button" className="mobile-menu-item" style={{ '--menu-index': 1 }} onClick={changeLanguage}>
                <span className="mobile-menu-icon"><LanguageIcon size={19} /></span>
                <span>{t('changeLanguage')}</span>
              </button>
              <a href="https://t.me/primezdev" target="_blank" rel="noopener noreferrer" className="mobile-menu-item" style={{ '--menu-index': 2 }} onClick={() => setMobileMenuOpen(false)}>
                <span className="mobile-menu-icon"><TelegramIcon size={19} /></span>
                <span>Telegram</span>
              </a>
              <a href="https://github.com/primeZdev/ov-panel" target="_blank" rel="noopener noreferrer" className="mobile-menu-item" style={{ '--menu-index': 3 }} onClick={() => setMobileMenuOpen(false)}>
                <span className="mobile-menu-icon"><GithubIcon size={19} /></span>
                <span>GitHub</span>
              </a>
              <a href="https://primezdev.github.io/ov-doc/" target="_blank" rel="noopener noreferrer" className="mobile-menu-item" style={{ '--menu-index': 4 }} onClick={() => setMobileMenuOpen(false)}>
                <span className="mobile-menu-icon"><DocsIcon size={19} /></span>
                <span>{t('documentation')}</span>
              </a>
            </nav>
          )}
        </header>
        <main className="main-content">
          <Outlet />
        </main>
      </div>
      <MobileNav />

      {showUpdateModal && updateInfo && (
        <div className="update-modal-overlay" onClick={handleDismissUpdate}>
          <div className="update-modal" role="dialog" aria-modal="true" aria-label={t('updateAvailable')} onClick={(e) => e.stopPropagation()}>
            <div className="update-modal-header">
              <AlertIcon size={20} className="update-icon" />
              <h3>{t('updateAvailable') || 'Update Available'}</h3>
              <button type="button" className="modal-close" onClick={handleDismissUpdate} aria-label={t('dismiss')}>
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="update-modal-body">
              <div className="update-version-row">
                <span>{t('currentVersion')}</span>
                <span className="version-chip">{updateInfo.current_version}</span>
                <span className="version-arrow" aria-hidden="true"><ChevronRightIcon size={14} /></span>
                <span>{t('latestVersion')}</span>
                <span className="version-chip is-latest">{updateInfo.latest_version}</span>
              </div>
              {updateInfo.release_notes && (
                <div className="release-notes">
                  <h4>{t('releaseNotes') || 'Release Notes'}</h4>
                  <div className="release-notes-content">
                    <ReactMarkdown>{updateInfo.release_notes}</ReactMarkdown>
                  </div>
                </div>
              )}
            </div>
            <div className="update-modal-footer">
              <button type="button" className="btn btn-secondary" onClick={handleDismissUpdate}>
                {t('dismiss') || 'Dismiss'}
              </button>
              <button type="button" className="btn btn-primary" onClick={handleUpdateClick}>
                <ExternalIcon size={15} /> {t('viewRelease') || 'View Release'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardLayout;
