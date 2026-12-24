import { useEffect, useState, useCallback } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { overallAdminService } from '../../services/overallAdminService';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function AdminUsersPage() {
  const toast = useToast();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await overallAdminService.getCustomers();
      setCustomers(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleStatus = async (c) => {
    const next = !c.isActive;
    try {
      await overallAdminService.updateCustomerStatus(c._id, next);
      setCustomers((prev) => prev.map((item) => (item._id === c._id ? { ...item, isActive: next } : item)));
      toast.success(`Customer ${next ? 'activated' : 'deactivated'}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    { key: 'fullName', label: 'Customer', sortable: true },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'createdAt', label: 'Joined', render: (c) => formatDate(c.createdAt) },
    { key: 'isActive', label: 'Status', render: (c) => <StatusBadge status={c.isActive ? 'active' : 'inactive'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (c) => (
        <button type="button" className={`btn btn-sm ${c.isActive ? 'btn-danger' : 'btn-primary'}`} onClick={() => toggleStatus(c)}>
          {c.isActive ? 'Suspend' : 'Activate'}
        </button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Customer Account Management"
        subtitle="Inspect registered customer accounts and manage active status."
        breadcrumbs={[{ label: 'Overall Admin', to: '/admin/dashboard' }, { label: 'Users' }]}
      />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : (
        <div className="card">
          <div className="card-body">
            <DataTable columns={columns} data={customers} searchKeys={['fullName', 'email', 'phone']} />
          </div>
        </div>
      )}
    </div>
  );
}
