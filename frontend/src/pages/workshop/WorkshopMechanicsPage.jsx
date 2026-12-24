import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { workshopAdminService } from '../../services/workshopAdminService';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/validation';

export function WorkshopMechanicsPage() {
  const toast = useToast();
  const [mechanics, setMechanics] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMechId, setEditingMechId] = useState(null);

  const [form, setForm] = useState({
    fullName: '',
    employeeCode: '',
    phone: '',
    email: '',
    experienceYears: 3,
    availabilityStatus: 'available',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mRes, aRes] = await Promise.all([
        workshopAdminService.getMechanics(),
        workshopAdminService.getAssignments(),
      ]);
      setMechanics(mRes.data || []);
      setAssignments(aRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openAddMechanic = () => {
    setEditingMechId(null);
    setForm({
      fullName: '',
      employeeCode: '',
      phone: '',
      email: '',
      experienceYears: 3,
      availabilityStatus: 'available',
    });
    setModalOpen(true);
  };

  const openEditMechanic = (m) => {
    setEditingMechId(m._id);
    setForm({
      fullName: m.fullName || '',
      employeeCode: m.employeeCode || '',
      phone: m.phone || '',
      email: m.email || '',
      experienceYears: m.experienceYears ?? 0,
      availabilityStatus: m.availabilityStatus || 'available',
    });
    setModalOpen(true);
  };

  const handleSaveMechanic = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      experienceYears: Number(form.experienceYears || 0),
    };
    try {
      if (editingMechId) {
        const res = await workshopAdminService.updateMechanic(editingMechId, payload);
        setMechanics((prev) => prev.map((m) => (m._id === editingMechId ? { ...m, ...res.data } : m)));
        toast.success('Mechanic updated.');
      } else {
        const res = await workshopAdminService.createMechanic(payload);
        setMechanics((prev) => [res.data, ...prev]);
        toast.success('Mechanic added.');
      }
      setEditingMechId(null);
      setModalOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAvailabilityChange = async (id, availabilityStatus) => {
    try {
      await workshopAdminService.updateMechanic(id, { availabilityStatus });
      setMechanics((prev) => prev.map((m) => (m._id === id ? { ...m, availabilityStatus } : m)));
      toast.success('Mechanic availability updated.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAssignmentStatus = async (id, status) => {
    try {
      await workshopAdminService.updateAssignmentStatus(id, { status });
      setAssignments((prev) => prev.map((a) => (a._id === id ? { ...a, status } : a)));
      toast.success('Assignment status updated.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await workshopAdminService.deleteMechanic(id);
      setMechanics((prev) => prev.filter((m) => m._id !== id));
      toast.success('Mechanic removed.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="Mechanics & Job Assignments"
        subtitle="Manage workshop technicians, availability, and active job assignments."
        breadcrumbs={[{ label: 'Workshop Admin', to: '/workshop/dashboard' }, { label: 'Mechanics' }]}
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={openAddMechanic}>
            <Plus size={15} /> Add Mechanic
          </button>
        }
      />

      <div className="grid grid-2">
        <div className="card">
          <div className="card-header"><div className="card-title">Mechanics ({mechanics.length})</div></div>
          <div className="card-body flex-col gap-3">
            {mechanics.map((m) => (
              <div key={m._id} className="card" style={{ padding: '0.85rem 1rem' }}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm">{m.fullName} ({m.employeeCode})</div>
                    <div className="text-xs text-muted">{m.phone} • {m.experienceYears} yrs exp • Active jobs: {m.activeJobsCount ?? 0}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      className="form-control"
                      style={{ width: 'auto', padding: '0.25rem 0.45rem', fontSize: '0.75rem' }}
                      value={m.availabilityStatus || 'available'}
                      onChange={(e) => handleAvailabilityChange(m._id, e.target.value)}
                      aria-label="Mechanic availability"
                    >
                      <option value="available">Available</option>
                      <option value="busy">Busy</option>
                      <option value="on_leave">On Leave</option>
                      <option value="inactive">Inactive</option>
                    </select>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditMechanic(m)} aria-label="Edit mechanic">
                      <Pencil size={13} />
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(m._id)} aria-label="Remove mechanic">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Active Job Assignments ({assignments.length})</div></div>
          <div className="card-body flex-col gap-3">
            {assignments.map((a) => (
              <div key={a._id} className="card" style={{ padding: '0.85rem 1rem' }}>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-sm font-mono">{a.bookingCode}</strong>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={a.status} />
                    <select
                      className="form-control"
                      style={{ width: 'auto', padding: '0.25rem 0.45rem', fontSize: '0.75rem' }}
                      value={a.status}
                      onChange={(e) => handleAssignmentStatus(a._id, e.target.value)}
                      aria-label="Update assignment status"
                    >
                      <option value="assigned">Assigned</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
                <div className="text-xs text-muted mt-1">
                  Mechanic: {a.mechanic?.fullName || '—'} • Role: {a.roleInJob} • Est: {a.estimatedMinutes} mins
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingMechId(null);
        }}
        title={editingMechId ? 'Edit Mechanic' : 'Add Mechanic'}
        size="sm"
      >
        <form onSubmit={handleSaveMechanic} className="flex-col gap-3">
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input className="form-control" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Employee Code</label>
            <input className="form-control" value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Experience (Years)</label>
            <input type="number" min="0" className="form-control" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Availability</label>
            <select className="form-control" value={form.availabilityStatus} onChange={(e) => setForm({ ...form, availabilityStatus: e.target.value })}>
              <option value="available">Available</option>
              <option value="busy">Busy</option>
              <option value="on_leave">On Leave</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editingMechId ? 'Update Mechanic' : 'Save Mechanic'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
