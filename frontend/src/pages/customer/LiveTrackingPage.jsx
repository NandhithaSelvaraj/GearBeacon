import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { RefreshCw, Wrench, Phone, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { BOOKING_STATUS } from '../../constants/enums';
import { formatDateTime } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function LiveTrackingPage() {
  const { bookingId } = useParams();
  const [bookings, setBookings] = useState([]);
  const [selectedId, setSelectedId] = useState(bookingId || '');
  const [tracking, setTracking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await customerService.getBookings();
      const list = res.data || [];
      setBookings(list);
      const targetId = bookingId || list[0]?._id || '';
      setSelectedId(targetId);
      if (targetId) {
        const tr = await customerService.getBookingTracking(targetId);
        setTracking(tr.data);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleSelect = async (id) => {
    setSelectedId(id);
    if (!id) return;
    try {
      const tr = await customerService.getBookingTracking(id);
      setTracking(tr.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingState message="Fetching booking status from server..." />;
  if (error) return <ErrorState message={error} onRetry={loadBookings} />;

  return (
    <div>
      <PageHeader
        title="Service Progress Tracking"
        subtitle="Status updates synchronized directly from the assigned workshop."
        breadcrumbs={[{ label: 'Customer', to: '/customer/dashboard' }, { label: 'Live Tracking' }]}
        actions={
          <button type="button" className="btn btn-outline btn-sm" onClick={() => handleSelect(selectedId)}>
            <RefreshCw size={15} /> Refresh Status
          </button>
        }
      />

      {bookings.length === 0 ? (
        <EmptyState
          title="No bookings to track"
          description="Once you book a service, workshop stage updates will appear here."
          action={<Link to="/matching/book" className="btn btn-primary btn-sm">Book Service</Link>}
        />
      ) : (
        <div className="grid grid-2">
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Select Booking</div>
                <div className="card-subtitle">Choose a booking to inspect its timeline</div>
              </div>
            </div>
            <div className="card-body flex-col gap-3">
              {bookings.map((b) => (
                <button
                  key={b._id}
                  type="button"
                  onClick={() => handleSelect(b._id)}
                  className="card text-left"
                  style={{
                    padding: '0.85rem 1rem',
                    borderColor: selectedId === b._id ? 'var(--color-purple-700)' : undefined,
                    background: selectedId === b._id ? 'var(--color-purple-50)' : undefined,
                    textAlign: 'left',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">{b.bookingCode}</span>
                    <StatusBadge status={b.status} list={BOOKING_STATUS} />
                  </div>
                  <div className="text-xs text-muted mt-1">
                    {b.vehicle?.make} {b.vehicle?.model} • {b.workshop?.businessName}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {tracking && (
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">{tracking.bookingId}</div>
                  <div className="card-subtitle">{tracking.workshop?.businessName}</div>
                </div>
                <StatusBadge status={tracking.status} list={BOOKING_STATUS} />
              </div>
              <div className="card-body">
                <div className="flex justify-between text-xs font-semibold mb-2">
                  <span>Completion Progress</span>
                  <span>{tracking.progressPercent ?? 0}%</span>
                </div>
                <div className="progress progress-lg mb-4">
                  <div className="progress-fill" style={{ width: `${tracking.progressPercent ?? 0}%` }} />
                </div>

                {tracking.stageNote && (
                  <div className="alert alert-purple mb-4">
                    <CheckCircle2 size={16} />
                    <span className="text-sm">{tracking.stageNote}</span>
                  </div>
                )}

                {tracking.mechanic && (
                  <div className="card mb-4" style={{ padding: '0.85rem 1rem', background: 'var(--color-offwhite)' }}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Wrench size={16} className="text-purple" />
                        <div>
                          <div className="text-sm font-semibold">Assigned Mechanic: {tracking.mechanic.fullName}</div>
                          <div className="text-xs text-muted">Role: {tracking.mechanic.roleInJob || 'Lead'}</div>
                        </div>
                      </div>
                      {tracking.mechanic.phone && (
                        <span className="text-xs flex items-center gap-1 text-muted">
                          <Phone size={13} /> {tracking.mechanic.phone}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <h4 className="text-sm mb-3">Status Timeline</h4>
                <div className="timeline">
                  {(tracking.timeline || []).map((step, i) => (
                    <div
                      key={`${step.status}-${i}`}
                      className={`timeline-item ${i === (tracking.timeline?.length || 1) - 1 ? 'current' : 'completed'}`}
                    >
                      <div className="timeline-dot" />
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge status={step.status} list={BOOKING_STATUS} />
                        <span className="text-xs text-muted">{formatDateTime(step.at)}</span>
                      </div>
                      {step.note && <p className="text-sm mt-1">{step.note}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
