import { useEffect, useState, useCallback } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateBlock';
import { overallAdminService } from '../../services/overallAdminService';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function AdminFeedbackPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await overallAdminService.getFeedback();
      setItems(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleResolve = async (id, status) => {
    try {
      await overallAdminService.resolveFeedback(id, { status });
      setItems((prev) => prev.map((f) => (f._id === id ? { ...f, status } : f)));
      toast.success(`Feedback marked ${status}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Feedback & Complaints"
        subtitle="Review customer complaints, workshop ratings, and resolve escalations."
        breadcrumbs={[{ label: 'Overall Admin', to: '/admin/dashboard' }, { label: 'Feedback' }]}
      />

      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : items.length === 0 ? (
        <EmptyState title="No feedback records" description="Customer feedback and complaints will appear here." />
      ) : (
        <div className="flex-col gap-3">
          {items.map((f) => (
            <div key={f._id} className="card">
              <div className="card-body flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <strong>{f.subject}</strong>
                    <StatusBadge status={f.status} />
                    <span className="badge badge-gold">{f.rating} ★</span>
                  </div>
                  <p className="text-sm text-muted mt-1">{f.message}</p>
                  <div className="text-xs text-muted mt-1">
                    Customer: {f.customer?.fullName || '—'} • Workshop: {f.workshop?.businessName || '—'} • {formatDate(f.createdAt)}
                  </div>
                </div>
                {f.status !== 'resolved' && (
                  <div className="flex gap-2">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handleResolve(f._id, 'resolved')}>Resolve</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleResolve(f._id, 'dismissed')}>Dismiss</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
