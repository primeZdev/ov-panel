import { useTranslation } from 'react-i18next';
import favicon from '../../assets/fav.webp';

// The shipped brand mark (rounded navy square with the key-in-ring monogram)
// is used at every brand touchpoint so the identity stays consistent.
export const BrandMark = ({ size = 36, className = '' }) => (
  <span className={`brand-mark ${className}`} style={size === 36 ? undefined : { width: size, height: size, flexBasis: size }}>
    <img src={favicon} alt="" aria-hidden="true" draggable="false" />
  </span>
);

export const Brand = ({ compact = false, className = '' }) => {
  const { t } = useTranslation();
  return (
    <span className={`brand-lockup ${className}`}>
      <BrandMark size={compact ? 30 : 36} />
      <span className="brand-text">
        <span className="brand-word">OV Panel</span>
        {!compact && <span className="brand-sub">{t('brandTagline')}</span>}
      </span>
    </span>
  );
};
