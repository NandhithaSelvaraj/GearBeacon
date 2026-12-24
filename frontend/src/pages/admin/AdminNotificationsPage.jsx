import { useEffect, useState, useCallback } from 'react';
import { Send, CheckCheck } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { overallAdminService } from '../../services/overallAdminService';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function AdminNotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [broadcast, setBroadcast] = useState({ targetRole: 'all', title: '', message: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await overallAdminService.getNotifications();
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

  const handleBroadcast = async (e) => {
    e.preventDefault();
    try {
      await overallAdminService.broadcastNotification(broadcast);
      toast.success('Platform broadcast sent.');
      setBroadcast({ targetRole: 'all', title: '', message: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const markAll = async () => {
    try {
      await overallAdminService.markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      toast.success('All marked read.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="Admin Notifications & Broadcasts"
        subtitle="System alerts and platform-wide announcement broadcasting."
        breadcrumbs={[{ label: 'Overall Admin', to: '/admin/dashboard' }, { label: 'Notifications' }]}
        actions={
          <button type="button" className="btn btn-outline btn-sm" onClick={markAll} disabled={!items.some((n) => !n.isRead)}>
            <CheckCheck size={15} /> Mark All Read
          </button>
        }
      />

      <div className="grid grid-2">
        <div className="card">
          <div className="card-header"><div className="card-title">Send Broadcast Notification</div></div>
          <div className="card-body">
            <form onSubmit={handleBroadcast} className="flex-col gap-3">
              <div className="form-group">
                <label className="form-label">Audience</label>
                <select className="form-control" value={broadcast.targetRole} onChange={(e) => setBroadcast({ ...broadcast, targetRole: e.target.value })}>
                  <option value="all">All Users</option>
                  <option value="customer">Customers Only</option>
                  <option value="workshop">Workshops Only</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Title</label>
                <input className="form-control" value={broadcast.title} onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Message</label>
                <textarea className="form-control" rows={3} value={broadcast.message} onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })} required />
              </div>
              <button type="submit" className="btn btn-primary">
                <Send size={15} /> Broadcast
              </button>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Recent Alerts</div></div>
          <div className="card-body flex-col gap-3">
            {items.map((n) => (
              <div key={n._id} className="card" style={{ padding: '0.8rem' }}>
                <div className="flex items-center justify-between">
                  <strong className="text-sm">{n.title}</strong>
                  {!n.isRead && <StatusBadge status="unread" variant="purple" />}
                </div>
                <p className="text-xs text-muted mt-1">{n.message}</p>
                <div className="text-xs text-muted mt-1">{formatDateTime(n.createdAt)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
