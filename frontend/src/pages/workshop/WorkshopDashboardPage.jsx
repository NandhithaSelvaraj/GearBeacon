import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Users, Gauge, IndianRupee, AlertTriangle } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { ChartCard, GB_CHART_COLORS } from '../../components/ChartCard';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { workshopAdminService } from '../../services/workshopAdminService';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function WorkshopDashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dRes, aRes] = await Promise.all([
        workshopAdminService.getDashboard(),
        workshopAdminService.getAnalytics(),
      ]);
      setDashboard(dRes.data || {});
      setAnalytics(aRes.data || {});
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState message="Loading workshop operations..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const trend = analytics?.monthlyTrend || [];
  const trendData = {
    labels: trend.map((t) => t.label),
    datasets: [
      {
        label: 'Bookings',
        data: trend.map((t) => t.bookings),
        borderColor: GB_CHART_COLORS.purple,
        backgroundColor: GB_CHART_COLORS.purpleSoft,
        fill: true,
        tension: 0.35,
      },
    ],
  };

  const catCounts = analytics?.bookingsByCategory || {};
  const catData = {
    labels: Object.keys(catCounts),
    datasets: [
      {
        label: 'Jobs by Vehicle Category',
        data: Object.values(catCounts),
        backgroundColor: GB_CHART_COLORS.palette,
      },
    ],
  };

  return (
    <div>
      <PageHeader
        title={user?.businessName || 'Workshop Operations Dashboard'}
        subtitle="Real-time bookings, bay capacity utilization, mechanic availability, and monthly revenue."
        actions={
          <div className="flex gap-2">
            <Link to="/workshop/capacity" className="btn btn-outline btn-sm">Manage Capacity</Link>
            <Link to="/workshop/bookings" className="btn btn-primary btn-sm">Manage Bookings</Link>
          </div>
        }
      />

      {user?.approvalStatus && user.approvalStatus !== 'approved' && (
        <div className="alert alert-warning mb-5">
          <AlertTriangle size={18} />
          <div>
            <strong>Workshop Approval Status: {user.approvalStatus.toUpperCase()}</strong>
            <div className="text-xs mt-1">
              You can update your profile and view notifications while Overall Admin completes approval.
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-4 mb-6">
        <StatCard label="Active Bookings" value={dashboard?.bookings?.active ?? dashboard?.activeBookings ?? 0} meta={`${dashboard?.bookings?.today ?? dashboard?.todayBookings ?? 0} scheduled today`} icon={CalendarCheck} accent="purple" />
        <StatCard label="Capacity Utilization" value={`${dashboard?.capacityUtilizationPercent ?? 0}%`} meta="Today's bay load" icon={Gauge} accent="gold" iconVariant="gold" />
        <StatCard label="Mechanics Available" value={`${dashboard?.mechanics?.available ?? dashboard?.availableMechanics ?? 0} / ${dashboard?.mechanics?.total ?? dashboard?.totalMechanics ?? 0}`} meta="Workshop crew" icon={Users} accent="info" iconVariant="info" />
        <StatCard label="Revenue This Month" value={formatCurrency(dashboard?.revenue?.totalRevenue ?? dashboard?.revenueThisMonth ?? 0)} meta={`${dashboard?.bookings?.completed ?? dashboard?.completedBookings ?? 0} completed jobs`} icon={IndianRupee} accent="success" iconVariant="success" />
      </div>

      <div className="grid grid-2">
        <ChartCard title="Monthly Booking Volume" subtitle="6-month trend" type="line" data={trendData} />
        <ChartCard title="Bookings by Vehicle Category" subtitle="Service mix" type="doughnut" data={catData} />
      </div>
    </div>
  );
}
