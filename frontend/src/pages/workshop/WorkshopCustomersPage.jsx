import { useEffect, useState, useCallback } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { workshopAdminService } from '../../services/workshopAdminService';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function WorkshopCustomersPage() {
  const toast = useToast();
  const [customers, setCustomers] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [replyMap, setReplyMap] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cRes, fRes] = await Promise.all([
        workshopAdminService.getCustomers(),
        workshopAdminService.getFeedback(),
      ]);
      setCustomers(cRes.data || []);
      setFeedback(fRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRespond = async (id) => {
    const text = (replyMap[id] || '').trim();
    if (!text) return;
    try {
      await workshopAdminService.respondFeedback(id, text);
      setFeedback((prev) => prev.map((f) => (f._id === id ? { ...f, workshopResponse: text } : f)));
      toast.success('Response posted.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="Customer Details & Reviews"
        subtitle="Customers who have booked with your workshop and their service feedback."
        breadcrumbs={[{ label: 'Workshop Admin', to: '/workshop/dashboard' }, { label: 'Customers' }]}
      />

      <div className="card mb-6">
        <div className="card-header"><div className="card-title">Workshop Customers</div></div>
        <div className="card-body">
          <DataTable
            columns={[
              { key: 'fullName', label: 'Customer', sortable: true },
              { key: 'email', label: 'Email' },
              { key: 'phone', label: 'Phone' },
              { key: 'vehiclesCount', label: 'Vehicles' },
              { key: 'bookingsCount', label: 'Bookings' },
              { key: 'lastVisit', label: 'Last Visit', render: (c) => formatDate(c.lastVisit) },
            ]}
            data={customers}
            searchKeys={['fullName', 'email', 'phone']}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Customer Feedback</div></div>
        <div className="card-body flex-col gap-3">
          {feedback.map((f) => (
            <div key={f._id} className="card" style={{ padding: '0.9rem 1rem' }}>
              <div className="flex items-center justify-between">
                <strong>{f.subject} ({f.rating} ★)</strong>
                <StatusBadge status={f.status} />
              </div>
              <p className="text-sm text-muted mt-1">{f.message}</p>
              {f.workshopResponse ? (
                <div className="text-xs text-purple mt-2"><strong>Your Reply:</strong> {f.workshopResponse}</div>
              ) : (
                <div className="flex gap-2 mt-3">
                  <input
                    className="form-control"
                    placeholder="Write a response..."
                    value={replyMap[f._id] || ''}
                    onChange={(e) => setReplyMap((p) => ({ ...p, [f._id]: e.target.value }))}
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => handleRespond(f._id)}>
                    Reply
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
