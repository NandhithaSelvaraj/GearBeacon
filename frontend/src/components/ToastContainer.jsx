import { X, CheckCircle2, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { useToastState } from '../context/ToastContext';

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

export function ToastContainer() {
  const { toasts, dismiss } = useToastState();
  if (!toasts.length) return null;

  return (
    <div className="toast-container" aria-live="polite" aria-atomic="true">
      {toasts.map((t) => {
        const Icon = ICONS[t.type] || Info;
        return (
          <div key={t.id} className={`toast ${t.type}`} role="status">
            <Icon size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span className="text-sm" style={{ flex: 1 }}>
              {t.message}
            </span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              style={{ background: 'transparent', border: 'none', color: 'inherit', padding: 2 }}
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
