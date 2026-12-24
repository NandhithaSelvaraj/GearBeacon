import { AlertTriangle, Inbox, RefreshCw, Sparkles } from 'lucide-react';

export function LoadingState({ message = 'Loading data...' }) {
  return (
    <div className="state-box" role="status" aria-live="polite">
      <div className="spinner-lg" />
      <p className="text-sm text-muted">{message}</p>
    </div>
  );
}

export function SkeletonRows({ rows = 4 }) {
  return (
    <div className="flex-col gap-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: 42, width: '100%' }} />
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'No records found', description, action }) {
  return (
    <div className="state-box">
      <div className="state-icon">
        <Icon size={26} />
      </div>
      <h3>{title}</h3>
      {description && <p className="text-sm text-muted" style={{ maxWidth: 420 }}>{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div className="state-box" role="alert">
      <div className="state-icon error">
        <AlertTriangle size={26} />
      </div>
      <h3>{title}</h3>
      <p className="text-sm text-muted" style={{ maxWidth: 460 }}>
        {message || 'An unexpected error occurred while communicating with the server.'}
      </p>
      {onRetry && (
        <button type="button" className="btn btn-outline btn-sm mt-2" onClick={onRetry}>
          <RefreshCw size={15} /> Try Again
        </button>
      )}
    </div>
  );
}

export function AiUnavailableBanner({ title = 'AI Service Currently Unavailable', message }) {
  return (
    <div className="alert alert-warning" role="status">
      <Sparkles size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <div>
        <strong>{title}</strong>
        <div className="text-sm mt-1">
          {message ||
            'The live Python AI/ML service is not configured or unreachable (HTTP 503). GearBeacon never displays fabricated AI predictions.'}
        </div>
      </div>
    </div>
  );
}
