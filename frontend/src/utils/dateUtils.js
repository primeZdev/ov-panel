export const formatRelativeTime = (dateString, t) => {
  if (!dateString) return '-';
  
  const date = new Date(dateString);
  const now = new Date();
  
  if (isNaN(date.getTime())) return dateString;
  
  const diffMs = date - now;
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const diffHours = Math.ceil(diffMs / (1000 * 60 * 60));
  
  if (diffDays > 0) {
    return t('daysRemaining', { days: diffDays }, `${diffDays} days remaining`);
  } else if (diffDays === 0) {
    if (diffHours > 0) {
      return t('hoursRemaining', { hours: diffHours }, `${diffHours} hours remaining`);
    } else {
      return t('expiresToday', 'Expires today');
    }
  } else if (diffDays > -30) {
    const pastDays = Math.abs(diffDays);
    return t('daysAgo', { days: pastDays }, `Expired ${pastDays} days ago`);
  } else {
    return date.toLocaleDateString('en-CA');
  }
};

export const formatDateShort = (dateString) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('en-CA');
};