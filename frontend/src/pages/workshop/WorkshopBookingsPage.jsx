import { useEffect, useState, useCallback } from 'react';
import { UserPlus } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { workshopAdminService } from '../../services/workshopAdminService';
import { useToast } from '../../context/ToastContext';
import { BOOKING_STATUS, BOOKING_TRANSITIONS, MECHANIC_ROLES, ROADSIDE_STATUS, ROADSIDE_ISSUES, labelFor } from '../../constants/enums';
import { formatDate, formatCurrency } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function WorkshopBookingsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('bookings');
  const [bookings, setBookings] = useState([]);
  const [roadside, setRoadside] = useState([]);
  const [mechanics, setMechanics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedMechId, setSelectedMechId] = useState('');
  const [roleInJob, setRoleInJob] = useState('lead');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [bRes, mRes, rRes] = await Promise.all([
        workshopAdminService.getBookings(),
        workshopAdminService.getMechanics(),
        workshopAdminService.getRoadside(),
      ]);
      setBookings(bRes.data || []);
      setRoadside(rRes.data || []);
      const mList = mRes.data || [];
      setMechanics(mList);
      if (mList[0]?._id) setSelectedMechId(mList[0]._id);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusChange = async (id, nextStatus) => {
    try {
      await workshopAdminService.updateBookingStatus(id, { status: nextStatus });
      setBookings((prev) => prev.map((b) => (b._id === id ? { ...b, status: nextStatus } : b)));
      toast.success(`Booking status updated to ${labelFor(BOOKING_STATUS, nextStatus)}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRoadsideStatus = async (id, nextStatus) => {
    try {
      await workshopAdminService.updateRoadsideStatus(id, { status: nextStatus });
      setRoadside((prev) => prev.map((r) => (r._id === id ? { ...r, status: nextStatus } : r)));
      toast.success(`Roadside dispatch updated to ${labelFor([], nextStatus)}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAssignMechanic = async (e) => {
    e.preventDefault();
    if (!assignTarget || !selectedMechId) return;
    try {
      await workshopAdminService.assignMechanic(assignTarget._id, {
        mechanicId: selectedMechId,
        roleInJob,
      });
      const mech = mechanics.find((m) => m._id === selectedMechId);
      setBookings((prev) =>
        prev.map((b) => (b._id === assignTarget._id ? { ...b, assignedMechanic: mech } : b))
      );
      toast.success('Mechanic assigned to job.');
      setAssignTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    { key: 'bookingCode', label: 'Booking ID', sortable: true, render: (b) => <span className="font-mono font-semibold">{b.bookingCode}</span> },
    { key: 'customer', label: 'Customer', render: (b) => b.customer?.fullName || '—' },
    { key: 'vehicle', label: 'Vehicle', render: (b) => (b.vehicle ? `${b.vehicle.make} ${b.vehicle.model}` : '—') },
    { key: 'scheduledDate', label: 'Slot', render: (b) => `${formatDate(b.scheduledDate)} ${b.scheduledSlot || ''}` },
    { key: 'estimatedAmount', label: 'Amount', render: (b) => formatCurrency(b.finalAmount ?? b.estimatedAmount) },
    { key: 'status', label: 'Status', render: (b) => <StatusBadge status={b.status} list={BOOKING_STATUS} /> },
    {
      key: 'actions',
      label: 'Workflow Actions',
      render: (b) => {
        const nextList = BOOKING_TRANSITIONS[b.status] || [];
        return (
          <div className="flex flex-wrap gap-2">
            {nextList.length > 0 && (
              <select
                className="form-control"
                style={{ width: 'auto', padding: '0.3rem 0.5rem', fontSize: '0.75rem' }}
                value=""
                onChange={(e) => e.target.value && handleStatusChange(b._id, e.target.value)}
                aria-label="Update booking status"
              >
                <option value="">Move to...</option>
                {nextList.map((ns) => (
                  <option key={ns} value={ns}>{labelFor(BOOKING_STATUS, ns)}</option>
                ))}
              </select>
            )}
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setAssignTarget(b)}>
              <UserPlus size={13} /> Assign
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Confirmed Bookings & Roadside Dispatch"
        subtitle="Advance booking lifecycle stages, assign mechanics, and manage emergency roadside dispatches."
        breadcrumbs={[{ label: 'Workshop Admin', to: '/workshop/dashboard' }, { label: 'Bookings' }]}
      />

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'bookings' ? 'active' : ''}`} onClick={() => setTab('bookings')}>
          Service Bookings ({bookings.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'roadside' ? 'active' : ''}`} onClick={() => setTab('roadside')}>
          Roadside Dispatches ({roadside.length})
        </button>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : tab === 'bookings' ? (
        <div className="card">
          <div className="card-body">
            <DataTable columns={columns} data={bookings} searchKeys={['bookingCode', 'customer.fullName']} />
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-body">
            <DataTable
              columns={[
                { key: 'requestCode', label: 'Request ID', render: (r) => <span className="font-mono font-semibold">{r.requestCode}</span> },
                { key: 'issueType', label: 'Issue', render: (r) => labelFor(ROADSIDE_ISSUES, r.issueType) },
                { key: 'addressText', label: 'Location' },
                { key: 'contactPhone', label: 'Phone' },
                { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
                {
                  key: 'actions',
                  label: 'Update Dispatch',
                  render: (r) => (
                    <select
                      className="form-control"
                      style={{ width: 'auto', padding: '0.3rem 0.5rem', fontSize: '0.75rem' }}
                      value={r.status}
                      onChange={(e) => handleRoadsideStatus(r._id, e.target.value)}
                      aria-label="Update roadside dispatch status"
                    >
                      {ROADSIDE_STATUS.map((s) => (
                        <option key={s} value={s}>{labelFor([], s)}</option>
                      ))}
                    </select>
                  ),
                },
              ]}
              data={roadside}
              searchKeys={['requestCode', 'addressText', 'contactPhone']}
            />
          </div>
        </div>
      )}

      <Modal open={Boolean(assignTarget)} onClose={() => setAssignTarget(null)} title={`Assign Mechanic — ${assignTarget?.bookingCode || ''}`} size="sm">
        <form onSubmit={handleAssignMechanic} className="flex-col gap-3">
          <div className="form-group">
            <label className="form-label">Mechanic</label>
            <select className="form-control" value={selectedMechId} onChange={(e) => setSelectedMechId(e.target.value)} required>
              {mechanics.map((m) => (
                <option key={m._id} value={m._id}>{m.fullName} ({m.availabilityStatus})</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Role in Job</label>
            <select className="form-control" value={roleInJob} onChange={(e) => setRoleInJob(e.target.value)}>
              {MECHANIC_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button type="button" className="btn btn-outline" onClick={() => setAssignTarget(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Assign Mechanic</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
