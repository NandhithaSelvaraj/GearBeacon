import { useEffect, useState, useCallback } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { overallAdminService } from '../../services/overallAdminService';
import { useToast } from '../../context/ToastContext';
import { BOOKING_STATUS, labelFor } from '../../constants/enums';
import { formatDate, formatCurrency } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function AdminBookingsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('bookings');
  const [bookings, setBookings] = useState([]);
  const [claims, setClaims] = useState([]);
  const [roadside, setRoadside] = useState([]);
  const [resale, setResale] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [bRes, cRes, rRes, resRes] = await Promise.all([
        overallAdminService.getBookings(),
        overallAdminService.getClaims(),
        overallAdminService.getRoadside(),
        overallAdminService.getResaleRequests(),
      ]);
      setBookings(bRes.data || []);
      setClaims(cRes.data || []);
      setRoadside(rRes.data || []);
      setResale(resRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleBookingStatus = async (id, status) => {
    try {
      await overallAdminService.updateBookingStatus(id, { status });
      setBookings((prev) => prev.map((b) => (b._id === id ? { ...b, status } : b)));
      toast.success(`Booking status updated to ${labelFor(BOOKING_STATUS, status)}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleReviewClaim = async (id, status) => {
    try {
      await overallAdminService.reviewClaim(id, { status });
      setClaims((prev) => prev.map((c) => (c._id === id ? { ...c, status } : c)));
      toast.success(`Claim marked ${status}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="Booking, Claims & Roadside Monitoring"
        subtitle="Platform-wide oversight of active bookings, insurance claims, and emergency dispatches."
        breadcrumbs={[{ label: 'Overall Admin', to: '/admin/dashboard' }, { label: 'Bookings' }]}
      />

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'bookings' ? 'active' : ''}`} onClick={() => setTab('bookings')}>
          Bookings ({bookings.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'claims' ? 'active' : ''}`} onClick={() => setTab('claims')}>
          Insurance Claims ({claims.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'roadside' ? 'active' : ''}`} onClick={() => setTab('roadside')}>
          Roadside Dispatches ({roadside.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'resale' ? 'active' : ''}`} onClick={() => setTab('resale')}>
          Resale Requests ({resale.length})
        </button>
      </div>

      {tab === 'bookings' && (
        <div className="card">
          <div className="card-body">
            <DataTable
              columns={[
                { key: 'bookingCode', label: 'Booking ID', render: (b) => <span className="font-mono font-semibold">{b.bookingCode}</span> },
                { key: 'customer', label: 'Customer', render: (b) => b.customer?.fullName || '—' },
                { key: 'workshop', label: 'Workshop', render: (b) => b.workshop?.businessName || '—' },
                { key: 'scheduledDate', label: 'Date', render: (b) => formatDate(b.scheduledDate) },
                { key: 'estimatedAmount', label: 'Amount', render: (b) => formatCurrency(b.finalAmount ?? b.estimatedAmount) },
                { key: 'status', label: 'Status', render: (b) => <StatusBadge status={b.status} list={BOOKING_STATUS} /> },
                {
                  key: 'actions',
                  label: 'Update Status',
                  render: (b) => (
                    <select
                      className="form-control"
                      style={{ width: 'auto', padding: '0.3rem 0.5rem', fontSize: '0.75rem' }}
                      value={b.status}
                      onChange={(e) => handleBookingStatus(b._id, e.target.value)}
                      aria-label="Update booking status"
                    >
                      {BOOKING_STATUS.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  ),
                },
              ]}
              data={bookings}
              searchKeys={['bookingCode', 'customer.fullName', 'workshop.businessName']}
            />
          </div>
        </div>
      )}

      {tab === 'claims' && (
        <div className="card">
          <div className="card-body">
            <DataTable
              columns={[
                { key: 'claimNumber', label: 'Claim #', render: (c) => <span className="font-mono font-semibold">{c.claimNumber}</span> },
                { key: 'incidentType', label: 'Incident' },
                { key: 'estimatedDamageAmount', label: 'Est. Damage', render: (c) => formatCurrency(c.estimatedDamageAmount) },
                { key: 'status', label: 'Status', render: (c) => <StatusBadge status={c.status} /> },
                {
                  key: 'actions',
                  label: 'Review',
                  render: (c) => (
                    <div className="flex gap-1">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => handleReviewClaim(c._id, 'approved')}>Approve</button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleReviewClaim(c._id, 'rejected')}>Reject</button>
                    </div>
                  ),
                },
              ]}
              data={claims}
              searchKeys={['claimNumber', 'incidentType']}
            />
          </div>
        </div>
      )}

      {tab === 'roadside' && (
        <div className="card">
          <div className="card-body">
            <DataTable
              columns={[
                { key: 'requestCode', label: 'Request #', render: (r) => <span className="font-mono font-semibold">{r.requestCode}</span> },
                { key: 'issueType', label: 'Issue' },
                { key: 'addressText', label: 'Location' },
                { key: 'workshop', label: 'Workshop', render: (r) => r.workshop?.businessName || 'Unassigned' },
                { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              ]}
              data={roadside}
              searchKeys={['requestCode', 'addressText']}
            />
          </div>
        </div>
      )}

      {tab === 'resale' && (
        <div className="card">
          <div className="card-body">
            <DataTable
              columns={[
                { key: 'vehicle', label: 'Vehicle', render: (r) => (r.vehicle ? `${r.vehicle.make} ${r.vehicle.model} (${r.vehicle.registrationNumber})` : '—') },
                { key: 'workshop', label: 'Workshop', render: (r) => r.workshop?.businessName || 'Pending' },
                { key: 'expectedPrice', label: 'Expected', render: (r) => formatCurrency(r.expectedPrice) },
                { key: 'offeredPrice', label: 'Offered', render: (r) => (r.offeredPrice ? formatCurrency(r.offeredPrice) : '—') },
                { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
                { key: 'createdAt', label: 'Requested', render: (r) => formatDate(r.createdAt) },
              ]}
              data={resale}
              searchKeys={['vehicle.make', 'vehicle.model', 'workshop.businessName']}
            />
          </div>
        </div>
      )}
    </div>
  );
}
