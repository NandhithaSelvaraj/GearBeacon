import { useEffect, useState, useCallback } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { overallAdminService } from '../../services/overallAdminService';
import { useToast } from '../../context/ToastContext';
import { WORKSHOP_APPROVAL_STATUS } from '../../constants/enums';
import { getErrorMessage } from '../../utils/validation';

export function AdminWorkshopsPage() {
  const toast = useToast();
  const [workshops, setWorkshops] = useState([]);
  const [filterStatus, setFilterStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await overallAdminService.getWorkshops(filterStatus ? { approvalStatus: filterStatus } : {});
      setWorkshops(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => {
    load();
  }, [load]);

  const handleApproval = async (id, approvalStatus) => {
    try {
      await overallAdminService.updateWorkshopApproval(id, { approvalStatus });
      setWorkshops((prev) => prev.map((w) => (w._id === id ? { ...w, approvalStatus } : w)));
      toast.success(`Workshop status set to ${approvalStatus}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'businessName',
      label: 'Workshop',
      sortable: true,
      render: (w) => (
        <div>
          <div className="font-semibold">{w.businessName}</div>
          <div className="text-xs text-muted">{w.ownerName} • {w.address?.city}</div>
        </div>
      ),
    },
    { key: 'email', label: 'Contact', render: (w) => <span className="text-xs">{w.email}<br />{w.phone}</span> },
    { key: 'ratingAverage', label: 'Rating', render: (w) => `${w.ratingAverage ?? '—'} ★ (${w.ratingCount || 0})` },
    { key: 'approvalStatus', label: 'Approval', render: (w) => <StatusBadge status={w.approvalStatus} list={WORKSHOP_APPROVAL_STATUS} /> },
    {
      key: 'actions',
      label: 'Decision',
      render: (w) => (
        <div className="flex flex-wrap gap-1">
          {w.approvalStatus !== 'approved' && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleApproval(w._id, 'approved')}>
              Approve
            </button>
          )}
          {w.approvalStatus === 'pending' && (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => handleApproval(w._id, 'rejected')}>
              Reject
            </button>
          )}
          {w.approvalStatus === 'approved' && (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => handleApproval(w._id, 'suspended')}>
              Suspend
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Workshop Registrations & Approvals"
        subtitle="Review, approve, reject, or suspend partner workshops."
        breadcrumbs={[{ label: 'Overall Admin', to: '/admin/dashboard' }, { label: 'Workshops' }]}
      />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : (
        <div className="card">
          <div className="card-body">
            <DataTable
              columns={columns}
              data={workshops}
              searchKeys={['businessName', 'ownerName', 'email']}
              filters={
                <select className="form-control" style={{ width: 'auto' }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                  <option value="">All Approval States</option>
                  {WORKSHOP_APPROVAL_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
