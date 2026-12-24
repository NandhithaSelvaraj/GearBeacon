import { labelFor, statusVariant } from '../constants/enums';

const VARIANT_TO_CLASS = {
  success: 'badge-success',
  warning: 'badge-warning',
  danger: 'badge-danger',
  info: 'badge-info',
  gold: 'badge-gold',
  purple: 'badge-purple',
  neutral: 'badge-neutral',
};

export function StatusBadge({ status, list = [], variant, className = '' }) {
  const resolvedVariant = variant || statusVariant(status);
  const badgeClass = VARIANT_TO_CLASS[resolvedVariant] || 'badge-neutral';
  const text = list.length ? labelFor(list, status) : labelFor([], status);
  return <span className={`badge ${badgeClass} ${className}`}>{text}</span>;
}
