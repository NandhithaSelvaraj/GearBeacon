export function StatCard({ label, value, meta, icon: Icon, accent = 'purple', iconVariant = 'purple' }) {
  return (
    <div className={`stat-card accent-${accent}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="stat-label">{label}</div>
          <div className="stat-value mt-2">{value}</div>
          {meta && <div className="stat-meta">{meta}</div>}
        </div>
        {Icon && (
          <div className={`stat-icon ${iconVariant === 'purple' ? '' : iconVariant}`} aria-hidden="true">
            <Icon size={20} />
          </div>
        )}
      </div>
    </div>
  );
}
