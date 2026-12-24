import { useEffect, useState, useCallback } from 'react';
import { Download } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { ChartCard, GB_CHART_COLORS } from '../../components/ChartCard';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { overallAdminService } from '../../services/overallAdminService';
import { formatCurrency, downloadCsv } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function AdminReportsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [aRes, rRes] = await Promise.all([
        overallAdminService.getAnalytics(),
        overallAdminService.getReportsSummary(),
      ]);
      setAnalytics(aRes.data || {});
      setSummary(rRes.data || {});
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

  const monthly = analytics?.monthlyBookings || [];
  const gmvChart = {
    labels: monthly.map((m) => m.label),
    datasets: [
      {
        label: 'Monthly GMV (INR)',
        data: monthly.map((m) => m.gmv),
        backgroundColor: GB_CHART_COLORS.purple,
      },
    ],
  };

  return (
    <div>
      <PageHeader
        title="Platform-Wide Reports"
        subtitle="Executive KPIs, GMV trends, and completion rates."
        breadcrumbs={[{ label: 'Overall Admin', to: '/admin/dashboard' }, { label: 'Reports' }]}
        actions={
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => downloadCsv('gearbeacon-platform-report.csv', monthly)}
            disabled={!monthly.length}
          >
            <Download size={15} /> Export CSV
          </button>
        }
      />

      <div className="grid grid-4 mb-6">
        <StatCard label="Period Bookings" value={summary?.periodBookings ?? 0} accent="purple" />
        <StatCard label="Period Revenue" value={formatCurrency(summary?.periodRevenue ?? 0)} accent="gold" />
        <StatCard label="Completion Rate" value={`${summary?.completionRate ?? 0}%`} accent="success" />
        <StatCard label="Cancellation Rate" value={`${summary?.cancellationRate ?? 0}%`} accent="info" />
      </div>

      <ChartCard title="Monthly Gross Merchandise Value (GMV)" subtitle="Platform-wide service revenue" type="bar" data={gmvChart} height={310} />
    </div>
  );
}
