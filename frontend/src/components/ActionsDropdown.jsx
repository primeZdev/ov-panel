import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { MoreIcon, CloseIcon } from './ui/Icons';

const ActionsDropdown = ({ actions, label }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const toggleDropdown = () => setIsOpen((open) => !open);

  const handleActionClick = (action) => {
    action.onClick();
    setIsOpen(false);
  };

  if (isMobile && isOpen) {
    return (
      <div className="actions-dropdown-container is-open" ref={dropdownRef}>
        <button
          type="button"
          onClick={toggleDropdown}
          className="actions-dropdown-trigger"
          aria-expanded={isOpen}
          aria-haspopup="menu"
          aria-label={label || t('th_actions')}
        >
          <MoreIcon size={18} />
        </button>
        <div className="actions-dropdown-modal-overlay" onClick={() => setIsOpen(false)}>
          <div className="actions-dropdown-modal" role="menu" onClick={(e) => e.stopPropagation()}>
            <div className="actions-dropdown-modal-header">
              <span>{label || t('th_actions')}</span>
              <button type="button" className="actions-dropdown-modal-close" onClick={() => setIsOpen(false)} aria-label={t('cancel')}>
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="actions-dropdown-modal-content">
              {actions.map((action, index) => (
                <button
                  key={index}
                  type="button"
                  role="menuitem"
                  onClick={() => handleActionClick(action)}
                  className={`actions-dropdown-modal-item ${action.className || ''}`}
                >
                  {action.icon && <span className="action-icon">{action.icon}</span>}
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`actions-dropdown-container ${isOpen ? 'is-open' : ''}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={toggleDropdown}
        className="actions-dropdown-trigger"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={label || t('th_actions')}
      >
        <MoreIcon size={18} />
      </button>
      {isOpen && (
        <div className="actions-dropdown-menu" role="menu">
          {actions.map((action, index) => (
            <button
              key={index}
              type="button"
              role="menuitem"
              onClick={() => handleActionClick(action)}
              className={`actions-dropdown-item ${action.className || ''}`}
            >
              {action.icon && <span className="action-icon">{action.icon}</span>}
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ActionsDropdown;
