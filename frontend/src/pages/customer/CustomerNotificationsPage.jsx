import { useEffect, useState, useCallback } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function CustomerNotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await customerService.getNotifications();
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

  const markRead = async (id) => {
    try {
      await customerService.markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const markAll = async () => {
    try {
      await customerService.markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle="Booking updates, resale offers, and service alerts."
        breadcrumbs={[{ label: 'Customer', to: '/customer/dashboard' }, { label: 'Notifications' }]}
        actions={
          <button type="button" className="btn btn-outline btn-sm" onClick={markAll} disabled={!items.some((n) => !n.isRead)}>
            <CheckCheck size={15} /> Mark All Read
          </button>
        }
      />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="You're all caught up!" />
      ) : (
        <div className="flex-col gap-3">
          {items.map((n) => (
            <div key={n._id} className="card" style={{ borderLeft: n.isRead ? undefined : '4px solid var(--color-purple-700)' }}>
              <div className="card-body flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-sm">{n.title}</strong>
                    {!n.isRead && <StatusBadge status="unread" variant="purple" />}
                  </div>
                  <p className="text-sm text-muted mt-1">{n.message}</p>
                  <div className="text-xs text-muted mt-1">{formatDateTime(n.createdAt)}</div>
                </div>
                {!n.isRead && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => markRead(n._id)}>
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
