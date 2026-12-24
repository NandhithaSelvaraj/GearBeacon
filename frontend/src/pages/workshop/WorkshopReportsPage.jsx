import { useEffect, useState, useCallback } from 'react';
import { Download } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { ChartCard, GB_CHART_COLORS } from '../../components/ChartCard';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { workshopAdminService } from '../../services/workshopAdminService';
import { downloadCsv, formatCurrency } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function WorkshopReportsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await workshopAdminService.getAnalytics();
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

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const trend = analytics?.monthlyTrend || [];
  const revenueData = {
    labels: trend.map((t) => t.label),
    datasets: [
      {
        label: 'Monthly Revenue (INR)',
        data: trend.map((t) => t.revenue),
        backgroundColor: GB_CHART_COLORS.gold,
      },
    ],
  };

  const statusMap = analytics?.bookingsByStatus || {};
  const statusData = {
    labels: Object.keys(statusMap),
    datasets: [
      {
        label: 'Bookings',
        data: Object.values(statusMap),
        backgroundColor: GB_CHART_COLORS.palette,
      },
    ],
  };

  return (
    <div>
      <PageHeader
        title="Workshop Reports & Analytics"
        subtitle="Revenue performance, job status breakdown, and top mechanic metrics."
        breadcrumbs={[{ label: 'Workshop Admin', to: '/workshop/dashboard' }, { label: 'Reports' }]}
        actions={
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => downloadCsv('workshop-monthly-report.csv', trend)}
            disabled={!trend.length}
          >
            <Download size={15} /> Export CSV
          </button>
        }
      />

      <div className="grid grid-2 mb-6">
        <ChartCard title="Monthly Revenue" subtitle="INR earned across completed services" type="bar" data={revenueData} />
        <ChartCard title="Booking Status Breakdown" subtitle="Lifecycle distribution" type="doughnut" data={statusData} />
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Top Performing Mechanics</div>
          <span className="badge badge-gold">Avg Workshop Rating: {analytics?.averageRating ?? '—'} ★</span>
        </div>
        <div className="card-body">
          <div className="grid grid-2">
            {(analytics?.topMechanics || []).map((m) => (
              <div key={m.name} className="card" style={{ padding: '0.9rem 1rem' }}>
                <div className="flex items-center justify-between">
                  <strong>{m.name}</strong>
                  <span className="badge badge-success">{m.rating} ★</span>
                </div>
                <div className="text-xs text-muted mt-1">{m.completedJobs} completed jobs</div>
              </div>
            ))}
          </div>
          {trend.length > 0 && (
            <div className="text-xs text-muted mt-4">
              Latest month revenue: <strong>{formatCurrency(trend[trend.length - 1].revenue)}</strong>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
