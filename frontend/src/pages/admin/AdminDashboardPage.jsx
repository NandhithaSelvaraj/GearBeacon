import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Users, Building2, CalendarCheck, IndianRupee } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { ChartCard, GB_CHART_COLORS } from '../../components/ChartCard';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { overallAdminService } from '../../services/overallAdminService';
import { formatCurrency } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function AdminDashboardPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await overallAdminService.getAnalytics();
      setAnalytics(res.data || {});
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState message="Loading platform metrics..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const wsMap = Array.isArray(analytics?.workshopsByApproval)
    ? analytics.workshopsByApproval.reduce((acc, item) => {
        if (item?._id) acc[item._id] = item.count ?? 0;
        return acc;
      }, {})
    : (analytics?.workshopsByApproval || {});

  const bookingsByStatus = Array.isArray(analytics?.bookingsByStatus) ? analytics.bookingsByStatus : [];
  const totalBookings =
    analytics?.totalBookings ?? bookingsByStatus.reduce((sum, b) => sum + (b.count || 0), 0);
  const gmv =
    analytics?.gmv ??
    (bookingsByStatus.length > 0
      ? bookingsByStatus.reduce((sum, b) => sum + (b.gmv || 0), 0)
      : (analytics?.revenue?.totalPaid ?? 0));

  const vehiclesByCategory = Array.isArray(analytics?.vehiclesByCategory) ? analytics.vehiclesByCategory : [];
  const totalVehicles =
    analytics?.totalVehicles ?? vehiclesByCategory.reduce((sum, v) => sum + (v.count || 0), 0);

  const totalCustomers = analytics?.totalCustomers ?? analytics?.customersTotal ?? 0;
  const openComplaints = analytics?.openComplaints ?? analytics?.openComplaintsCount ?? 0;
  const pendingClaims = analytics?.pendingClaims ?? analytics?.pendingClaimsCount ?? 0;

  const monthly =
    analytics?.monthlyBookings?.length > 0
      ? analytics.monthlyBookings
      : bookingsByStatus.map((b) => ({ label: b._id || 'unknown', count: b.count || 0 }));

  const bookingsChart = {
    labels: monthly.map((m) => m.label),
    datasets: [
      {
        label: 'Platform Bookings',
        data: monthly.map((m) => m.count),
        borderColor: GB_CHART_COLORS.purple,
        backgroundColor: GB_CHART_COLORS.purpleSoft,
        fill: true,
        tension: 0.35,
      },
    ],
  };

  const catDist =
    analytics?.categoryDistribution ||
    vehiclesByCategory.reduce((acc, v) => {
      if (v?._id) acc[v._id] = v.count ?? 0;
      return acc;
    }, {});
  const catChart = {
    labels: Object.keys(catDist),
    datasets: [
      {
        label: 'Vehicles',
        data: Object.values(catDist),
        backgroundColor: GB_CHART_COLORS.palette,
      },
    ],
  };

  return (
    <div>
      <PageHeader
        title="Platform Operations Dashboard"
        subtitle="System-wide metrics across customers, workshops, vehicles, bookings, and disputes."
        actions={
          <div className="flex gap-2">
            <Link to="/admin/workshops" className="btn btn-gold btn-sm">
              Pending Approvals ({wsMap.pending ?? 0})
            </Link>
            <Link to="/admin/reports" className="btn btn-primary btn-sm">Platform Reports</Link>
          </div>
        }
      />

      <div className="grid grid-4 mb-6">
        <StatCard label="Total Customers" value={totalCustomers} meta={`${totalVehicles} vehicles`} icon={Users} accent="purple" />
        <StatCard label="Approved Workshops" value={wsMap.approved ?? 0} meta={`${wsMap.pending ?? 0} pending review`} icon={Building2} accent="gold" iconVariant="gold" />
        <StatCard label="Total Bookings" value={totalBookings} meta={`${openComplaints} open complaints`} icon={CalendarCheck} accent="info" iconVariant="info" />
        <StatCard label="Platform GMV" value={formatCurrency(gmv)} meta={`${pendingClaims} pending claims`} icon={IndianRupee} accent="success" iconVariant="success" />
      </div>

      <div className="grid grid-2">
        <ChartCard title="Monthly Platform Bookings" subtitle="6-month booking growth" type="line" data={bookingsChart} />
        <ChartCard title="Vehicle Category Distribution" subtitle="Registered fleet mix" type="doughnut" data={catChart} />
      </div>
    </div>
  );
}
