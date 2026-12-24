import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, XCircle, Plus } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { useToast } from '../../context/ToastContext';
import { BOOKING_STATUS, SERVICE_PREFERENCES, labelFor } from '../../constants/enums';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function CustomerBookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await customerService.getBookings(statusFilter ? { status: statusFilter } : {});
      setBookings(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await customerService.cancelBooking(cancelTarget._id, cancelReason.trim() || 'Cancelled by customer');
      setBookings((prev) => prev.map((b) => (b._id === cancelTarget._id ? { ...b, status: 'cancelled' } : b)));
      toast.success(`Booking ${cancelTarget.bookingCode} cancelled.`);
      setCancelTarget(null);
      setCancelReason('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  const columns = [
    { key: 'bookingCode', label: 'Booking ID', sortable: true, render: (b) => <span className="font-mono font-semibold">{b.bookingCode}</span> },
    {
      key: 'vehicle',
      label: 'Vehicle',
      render: (b) => b.vehicle ? `${b.vehicle.make} ${b.vehicle.model} (${b.vehicle.registrationNumber})` : '—',
    },
    { key: 'workshop', label: 'Workshop', render: (b) => b.workshop?.businessName || '—' },
    {
      key: 'scheduledDate',
      label: 'Slot',
      sortable: true,
      render: (b) => (
        <div>
          <div className="text-sm">{formatDate(b.scheduledDate)}</div>
          <div className="text-xs text-muted">{b.scheduledSlot || labelFor(SERVICE_PREFERENCES, b.servicePreference)}</div>
        </div>
      ),
    },
    { key: 'estimatedAmount', label: 'Amount', sortable: true, render: (b) => formatCurrency(b.finalAmount ?? b.estimatedAmount) },
    { key: 'status', label: 'Status', render: (b) => <StatusBadge status={b.status} list={BOOKING_STATUS} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (b) => (
        <div className="flex gap-2">
          <Link to={`/customer/tracking/${b._id}`} className="btn btn-outline btn-sm">
            <MapPin size={14} /> Track
          </Link>
          {['pending', 'confirmed', 'checked_in'].includes(b.status) && (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setCancelTarget(b)}>
              <XCircle size={14} /> Cancel
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="My Service Bookings"
        subtitle="View confirmed appointments, track live service progress, or cancel upcoming bookings."
        breadcrumbs={[{ label: 'Customer', to: '/customer/dashboard' }, { label: 'My Bookings' }]}
        actions={
          <Link to="/matching/book" className="btn btn-primary btn-sm">
            <Plus size={16} /> New Service Booking
          </Link>
        }
      />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <div className="card">
          <div className="card-body">
            <DataTable
              columns={columns}
              data={bookings}
              searchKeys={['bookingCode', 'workshop.businessName', 'vehicle.registrationNumber']}
              searchPlaceholder="Search by booking ID, workshop, or plate..."
              filters={
                <select className="form-control" style={{ width: 'auto' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="">All Statuses</option>
                  {BOOKING_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              }
            />
          </div>
        </div>
      )}

      <Modal open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} title="Cancel Booking" size="sm">
        <form onSubmit={handleCancel} className="flex-col gap-3">
          <p className="text-sm">
            Are you sure you want to cancel booking <strong>{cancelTarget?.bookingCode}</strong>?
          </p>
          <div className="form-group">
            <label className="form-label">Reason (optional)</label>
            <textarea
              className="form-control"
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Schedule conflict, rescheduling..."
            />
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <button type="button" className="btn btn-outline" onClick={() => setCancelTarget(null)}>Keep Booking</button>
            <button type="submit" className="btn btn-danger-solid" disabled={cancelling}>
              {cancelling && <span className="btn-spinner" />}
              Confirm Cancel
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
