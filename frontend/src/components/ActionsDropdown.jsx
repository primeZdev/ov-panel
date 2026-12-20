import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { MoreIcon, CloseIcon } from './ui/Icons';

const MENU_GAP = 6;
const VIEWPORT_PAD = 12;

const ActionsDropdown = ({ actions, label }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const sheetRef = useRef(null);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // The menu is portalled to <body> and positioned from the trigger rect, so
  // it is never clipped by a scrolling list, a rounded container or an
  // ancestor transform; it flips upward and nudges inward when near an edge.
  useEffect(() => {
    if (!isOpen || isMobile) return undefined;

    const placeMenu = () => {
      const trigger = triggerRef.current;
      const menu = menuRef.current;
      if (!trigger || !menu) return;
      const rect = trigger.getBoundingClientRect();
      const menuWidth = menu.offsetWidth;
      const menuHeight = menu.offsetHeight;
      const viewportW = window.innerWidth;
      const viewportH = window.innerHeight;
      const rtl = document.documentElement.dir === 'rtl';

      let left = rtl ? rect.left : rect.right - menuWidth;
      left = Math.min(Math.max(VIEWPORT_PAD, left), viewportW - VIEWPORT_PAD - menuWidth);

      let top = rect.bottom + MENU_GAP;
      if (top + menuHeight > viewportH - VIEWPORT_PAD) {
        const above = rect.top - MENU_GAP - menuHeight;
        top = above >= VIEWPORT_PAD ? above : Math.max(VIEWPORT_PAD, viewportH - VIEWPORT_PAD - menuHeight);
      }

      const alignedEdge = rtl ? left : left + menuWidth;
      const offset = rtl ? alignedEdge - rect.left : rect.right - alignedEdge;

      setPos({
        top,
        left,
        originX: `${Math.max(0, Math.min(Math.max(offset, 0), Math.max(0, menuWidth - 34)))}px`,
        originY: top < rect.top ? 'bottom' : 'top',
      });
    };

    const frame = window.requestAnimationFrame(placeMenu);
    window.addEventListener('scroll', placeMenu, true);
    window.addEventListener('resize', placeMenu);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', placeMenu, true);
      window.removeEventListener('resize', placeMenu);
    };
  }, [isOpen, isMobile, actions.length]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (event) => {
      const path = event.composedPath?.() || [];
      if (triggerRef.current && path.includes(triggerRef.current)) return;
      if (menuRef.current && path.includes(menuRef.current)) return;
      // The mobile sheet is a separate portal node, so it needs its own guard;
      // without it, every press inside the sheet counts as an outside click
      // and closes the menu before the tapped action can run.
      if (sheetRef.current && path.includes(sheetRef.current)) return;
      setIsOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const toggleDropdown = () => {
    setPos(null);
    setIsOpen((open) => !open);
  };

  const handleActionClick = (action) => {
    action.onClick();
    setIsOpen(false);
  };

  const renderItems = (itemClass) =>
    actions.map((action, index) => (
      <button
        key={index}
        type="button"
        role="menuitem"
        onClick={() => handleActionClick(action)}
        className={`${itemClass} ${action.className || ''}`}
      >
        {action.icon && <span className="action-icon">{action.icon}</span>}
        <span className="action-label">{action.label}</span>
      </button>
    ));

  return (
    <div className={`actions-dropdown-container ${isOpen ? 'is-open' : ''}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleDropdown}
        className="actions-dropdown-trigger"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={label || t('th_actions')}
      >
        <MoreIcon size={18} />
      </button>

      {isOpen &&
        !isMobile &&
        createPortal(
          <div
            ref={menuRef}
            className={`actions-dropdown-menu ${pos ? 'is-open' : 'is-measuring'}`}
            role="menu"
            style={
              pos
                ? {
                    top: `${pos.top}px`,
                    left: `${pos.left}px`,
                    '--menu-origin-x': pos.originX,
                    '--menu-origin-y': pos.originY,
                  }
                : undefined
            }
          >
            {renderItems('actions-dropdown-item')}
          </div>,
          document.body
        )}

      {isOpen &&
        isMobile &&
        createPortal(
          <div className="actions-dropdown-modal-overlay" onClick={(e) => e.target === e.currentTarget && setIsOpen(false)}>
            <div className="actions-dropdown-modal" ref={sheetRef} role="menu" onClick={(e) => e.stopPropagation()}>
              <div className="actions-dropdown-modal-header">
                <span>{label || t('th_actions')}</span>
                <button
                  type="button"
                  className="actions-dropdown-modal-close"
                  onClick={() => setIsOpen(false)}
                  aria-label={t('cancelButton')}
                >
                  <CloseIcon size={18} />
                </button>
              </div>
              <div className="actions-dropdown-modal-content">{renderItems('actions-dropdown-modal-item')}</div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default ActionsDropdown;
