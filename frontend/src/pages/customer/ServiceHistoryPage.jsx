import { useEffect, useState, useCallback } from 'react';
import { Download } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { DataTable } from '../../components/DataTable';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { formatCurrency, formatDate, downloadCsv } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function ServiceHistoryPage() {
  const [history, setHistory] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [vehicleId, setVehicleId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [hRes, vRes] = await Promise.all([
        customerService.getServiceHistory(vehicleId ? { vehicleId } : {}),
        customerService.getVehicles(),
      ]);
      setHistory(hRes.data || []);
      setVehicles(vRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExport = () => {
    downloadCsv(
      'gearbeacon-service-history.csv',
      history.map((h) => ({
        bookingCode: h.bookingCode,
        vehicle: h.vehicle ? `${h.vehicle.make} ${h.vehicle.model}` : '',
        registration: h.vehicle?.registrationNumber || '',
        workshop: h.workshop?.businessName || '',
        completedAt: formatDate(h.completedAt),
        odometerKm: h.odometerKm || '',
        totalAmount: h.totalAmount || 0,
        recommendations: h.recommendations || '',
      }))
    );
  };

  const columns = [
    { key: 'bookingCode', label: 'Booking ID', sortable: true, render: (h) => <span className="font-mono font-semibold">{h.bookingCode}</span> },
    { key: 'vehicle', label: 'Vehicle', render: (h) => h.vehicle ? `${h.vehicle.make} ${h.vehicle.model} (${h.vehicle.registrationNumber})` : '—' },
    { key: 'workshop', label: 'Workshop', render: (h) => h.workshop?.businessName || '—' },
    { key: 'servicesPerformed', label: 'Services', render: (h) => (h.servicesPerformed || []).join(', ') || '—' },
    { key: 'odometerKm', label: 'Odometer', render: (h) => `${Number(h.odometerKm || 0).toLocaleString()} km` },
    { key: 'totalAmount', label: 'Total Paid', sortable: true, render: (h) => formatCurrency(h.totalAmount) },
    { key: 'completedAt', label: 'Completed', sortable: true, render: (h) => formatDate(h.completedAt) },
  ];

  return (
    <div>
      <PageHeader
        title="Service History"
        subtitle="Complete maintenance log, odometer milestones, and mechanic recommendations."
        breadcrumbs={[{ label: 'Customer', to: '/customer/dashboard' }, { label: 'Service History' }]}
        actions={
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExport} disabled={!history.length}>
            <Download size={15} /> Export CSV
          </button>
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
              data={history}
              searchKeys={['bookingCode', 'workshop.businessName', 'recommendations']}
              filters={
                <select className="form-control" style={{ width: 'auto' }} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                  <option value="">All Vehicles</option>
                  {vehicles.map((v) => (
                    <option key={v._id} value={v._id}>{v.make} {v.model} ({v.registrationNumber})</option>
                  ))}
                </select>
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
