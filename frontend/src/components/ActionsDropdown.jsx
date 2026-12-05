import { useState, useEffect, useRef } from 'react';
import { FiMoreVertical, FiX } from 'react-icons/fi';

const ActionsDropdown = ({ actions }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const toggleDropdown = () => setIsOpen(!isOpen);

  const handleActionClick = (action) => {
    action.onClick();
    setIsOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  if (isMobile && isOpen) {
    return (
      <div className="actions-dropdown-container is-open" ref={dropdownRef}>
        <button
          type="button"
          onClick={toggleDropdown}
          className="actions-dropdown-trigger"
          aria-expanded={isOpen}
          aria-haspopup="menu"
        >
          <FiMoreVertical size={20} />
        </button>
        <div className="actions-dropdown-modal-overlay" onClick={() => setIsOpen(false)}>
          <div className="actions-dropdown-modal" onClick={(e) => e.stopPropagation()}>
            <div className="actions-dropdown-modal-header">
              <span>Actions</span>
              <button className="actions-dropdown-modal-close" onClick={() => setIsOpen(false)}>
                <FiX size={20} />
              </button>
            </div>
            <div className="actions-dropdown-modal-content">
              {actions.map((action, index) => (
                <button
                  key={index}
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
      >
        <FiMoreVertical size={20} />
      </button>
      {isOpen && (
        <div className="actions-dropdown-menu">
          {actions.map((action, index) => (
            <button
              key={index}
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