import { useEffect, useState, useCallback } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { overallAdminService } from '../../services/overallAdminService';
import { useToast } from '../../context/ToastContext';
import { VEHICLE_CATEGORIES } from '../../constants/enums';
import { getErrorMessage } from '../../utils/validation';

export function AdminVehiclesPage() {
  const toast = useToast();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await overallAdminService.getVehicles();
      setVehicles(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleVehicle = async (v) => {
    const next = !v.isActive;
    try {
      await overallAdminService.updateVehicleStatus(v._id, next);
      setVehicles((prev) => prev.map((item) => (item._id === v._id ? { ...item, isActive: next } : item)));
      toast.success(`Vehicle ${next ? 'activated' : 'deactivated'}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    { key: 'registrationNumber', label: 'Registration', sortable: true, render: (v) => <span className="font-mono font-semibold">{v.registrationNumber}</span> },
    { key: 'make', label: 'Vehicle', render: (v) => `${v.make} ${v.model} (${v.year})` },
    { key: 'category', label: 'Category', render: (v) => <StatusBadge status={v.category} list={VEHICLE_CATEGORIES} variant="purple" /> },
    { key: 'owner', label: 'Owner', render: (v) => v.owner?.fullName || '—' },
    { key: 'isActive', label: 'Status', render: (v) => <StatusBadge status={v.isActive ? 'active' : 'inactive'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (v) => (
        <button type="button" className="btn btn-outline btn-sm" onClick={() => toggleVehicle(v)}>
          {v.isActive ? 'Disable' : 'Enable'}
        </button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Platform Vehicle Registry"
        subtitle="Monitor and moderate all customer vehicles across categories."
        breadcrumbs={[{ label: 'Overall Admin', to: '/admin/dashboard' }, { label: 'Vehicles' }]}
      />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : (
        <div className="card">
          <div className="card-body">
            <DataTable columns={columns} data={vehicles} searchKeys={['registrationNumber', 'make', 'model']} />
          </div>
        </div>
      )}
    </div>
  );
}
