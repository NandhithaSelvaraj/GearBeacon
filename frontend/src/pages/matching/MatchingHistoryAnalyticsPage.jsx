import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { ChartCard, GB_CHART_COLORS } from '../../components/ChartCard';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { BOOKING_STATUS, SERVICE_PREFERENCES, labelFor } from '../../constants/enums';
import { formatDate, formatCurrency } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function MatchingHistoryAnalyticsPage() {
  const [requests, setRequests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rRes, bRes] = await Promise.all([customerService.getRequests(), customerService.getBookings()]);
      setRequests(rRes.data || []);
      setBookings(bRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const statusCounts = bookings.reduce((acc, b) => {
    acc[b.status] = (acc[b.status] || 0) + 1;
    return acc;
  }, {});

  const chartData = {
    labels: Object.keys(statusCounts).map((k) => labelFor(BOOKING_STATUS, k)),
    datasets: [
      {
        label: 'Bookings',
        data: Object.values(statusCounts),
        backgroundColor: GB_CHART_COLORS.palette,
      },
    ],
  };

  return (
    <div>
      <PageHeader
        title="Matching History & Booking Analytics"
        subtitle="Review past service requests, confirmed bookings, and status distribution."
        breadcrumbs={[{ label: 'Matching', to: '/matching/book' }, { label: 'History & Analytics' }]}
        actions={<Link to="/matching/book" className="btn btn-primary btn-sm">New Match Request</Link>}
      />

      <div className="grid grid-2 mb-6">
        <ChartCard
          title="Booking Status Distribution"
          subtitle="Across your service requests"
          type="doughnut"
          data={chartData}
          height={250}
        />
        <div className="card">
          <div className="card-header">
            <div className="card-title">Recent Matching Requests</div>
          </div>
          <div className="card-body">
            <DataTable
              columns={[
                { key: 'preferredDate', label: 'Date', render: (r) => formatDate(r.preferredDate) },
                { key: 'servicePreference', label: 'Mode', render: (r) => labelFor(SERVICE_PREFERENCES, r.servicePreference) },
                { key: 'matchedWorkshopsCount', label: 'Matches', render: (r) => r.matchedWorkshopsCount ?? '—' },
                { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              ]}
              data={requests}
              searchable={false}
              pageSize={5}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Booking History</div>
        </div>
        <div className="card-body">
          <DataTable
            columns={[
              { key: 'bookingCode', label: 'Booking ID', render: (b) => <span className="font-mono font-semibold">{b.bookingCode}</span> },
              { key: 'workshop', label: 'Workshop', render: (b) => b.workshop?.businessName || '—' },
              { key: 'scheduledDate', label: 'Scheduled', render: (b) => formatDate(b.scheduledDate) },
              { key: 'estimatedAmount', label: 'Amount', render: (b) => formatCurrency(b.finalAmount ?? b.estimatedAmount) },
              { key: 'status', label: 'Status', render: (b) => <StatusBadge status={b.status} list={BOOKING_STATUS} /> },
            ]}
            data={bookings}
            searchKeys={['bookingCode', 'workshop.businessName']}
          />
        </div>
      </div>
    </div>
  );
}
