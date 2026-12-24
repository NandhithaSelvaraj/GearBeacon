import { Link } from 'react-router-dom';

export function PageHeader({ title, subtitle, breadcrumbs = [], actions = null }) {
  return (
    <div className="page-header">
      <div className="page-header-titles">
        {breadcrumbs.length > 0 && (
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            {breadcrumbs.map((bc, idx) => (
              <span key={bc.label} className="flex items-center gap-2">
                {idx > 0 && <span aria-hidden="true">/</span>}
                {bc.to ? <Link to={bc.to}>{bc.label}</Link> : <span>{bc.label}</span>}
              </span>
            ))}
          </nav>
        )}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </div>
  );
}
