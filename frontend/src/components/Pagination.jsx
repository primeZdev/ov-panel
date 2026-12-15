import { useTranslation } from 'react-i18next';
import { ChevronLeftIcon, ChevronRightIcon } from './ui/Icons';

const Pagination = ({ currentPage, totalPages, onPageChange }) => {
  const { t } = useTranslation();

  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav className="pagination-container" aria-label={t('pagination')}>
      <button
        type="button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="pagination-btn"
        aria-label={t('previousPage')}
      >
        <ChevronLeftIcon size={17} className="pagination-dir" />
      </button>
      <span className="pagination-info">{t('pageOf', { current: currentPage, total: totalPages })}</span>
      <button
        type="button"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="pagination-btn"
        aria-label={t('nextPage')}
      >
        <ChevronRightIcon size={17} className="pagination-dir" />
      </button>
    </nav>
  );
};

export default Pagination;
