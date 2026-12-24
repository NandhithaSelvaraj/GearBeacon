import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Car } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { useToast } from '../../context/ToastContext';
import { VEHICLE_CATEGORIES, FUEL_TYPES, TRANSMISSION_TYPES } from '../../constants/enums';
import { getErrorMessage } from '../../utils/validation';

const INITIAL_FORM = {
  category: 'car',
  make: '',
  model: '',
  variant: '',
  year: new Date().getFullYear(),
  registrationNumber: '',
  fuelType: 'petrol',
  transmission: 'manual',
  color: '',
  odometerKm: 0,
  vin: '',
};

export function MyVehiclesPage() {
  const toast = useToast();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await customerService.getVehicles();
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

  const openAdd = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (v) => {
    setEditingId(v._id);
    setForm({
      category: v.category || 'car',
      make: v.make || '',
      model: v.model || '',
      variant: v.variant || '',
      year: v.year || new Date().getFullYear(),
      registrationNumber: v.registrationNumber || '',
      fuelType: v.fuelType || 'petrol',
      transmission: v.transmission || 'manual',
      color: v.color || '',
      odometerKm: v.odometerKm || 0,
      vin: v.vin || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.make.trim() || !form.model.trim() || !form.registrationNumber.trim()) {
      toast.error('Make, model, and registration number are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, year: Number(form.year), odometerKm: Number(form.odometerKm || 0) };
      if (editingId) {
        const res = await customerService.updateVehicle(editingId, payload);
        setVehicles((prev) => prev.map((v) => (v._id === editingId ? { ...v, ...res.data } : v)));
        toast.success('Vehicle updated.');
      } else {
        const res = await customerService.createVehicle(payload);
        setVehicles((prev) => [res.data, ...prev]);
        toast.success('Vehicle added to your garage.');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await customerService.deleteVehicle(id);
      setVehicles((prev) => prev.filter((v) => v._id !== id));
      toast.success('Vehicle removed.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'make',
      label: 'Vehicle',
      sortable: true,
      render: (v) => (
        <div>
          <div className="font-semibold">{v.make} {v.model} {v.variant}</div>
          <div className="text-xs text-muted">{v.year} • {v.color || 'Standard'}</div>
        </div>
      ),
    },
    { key: 'registrationNumber', label: 'Registration', sortable: true, render: (v) => <span className="font-mono text-sm">{v.registrationNumber}</span> },
    { key: 'category', label: 'Category', render: (v) => <StatusBadge status={v.category} list={VEHICLE_CATEGORIES} variant="purple" /> },
    { key: 'fuelType', label: 'Powertrain', render: (v) => <span className="text-sm">{v.fuelType} / {v.transmission}</span> },
    { key: 'odometerKm', label: 'Odometer', sortable: true, render: (v) => `${Number(v.odometerKm || 0).toLocaleString()} km` },
    {
      key: 'actions',
      label: 'Actions',
      render: (v) => (
        <div className="flex gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(v)} aria-label="Edit vehicle">
            <Pencil size={14} />
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(v._id)} aria-label="Delete vehicle">
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="My Vehicles"
        subtitle="Manage two-wheelers, cars, commercial vehicles, and EVs in your garage."
        breadcrumbs={[{ label: 'Customer', to: '/customer/dashboard' }, { label: 'My Vehicles' }]}
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={openAdd}>
            <Plus size={16} /> Add Vehicle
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
              data={vehicles}
              searchKeys={['make', 'model', 'registrationNumber', 'category']}
              searchPlaceholder="Search by make, model, or registration..."
              emptyTitle="Your garage is empty"
              emptyDescription="Add a vehicle to start booking services and tracking maintenance."
              emptyAction={
                <button type="button" className="btn btn-primary btn-sm" onClick={openAdd}>
                  <Car size={15} /> Add First Vehicle
                </button>
              }
            />
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Vehicle' : 'Add New Vehicle'}
        size="md"
      >
        <form onSubmit={handleSave} className="flex-col gap-3">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Category <span className="required">*</span></label>
              <select className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {VEHICLE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Registration Number <span className="required">*</span></label>
              <input className="form-control" value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value.toUpperCase() })} placeholder="KA03MN4521" required />
            </div>
            <div className="form-group">
              <label className="form-label">Make <span className="required">*</span></label>
              <input className="form-control" value={form.make} onChange={(e) => setForm({ ...form, make: e.target.value })} placeholder="Hyundai" required />
            </div>
            <div className="form-group">
              <label className="form-label">Model <span className="required">*</span></label>
              <input className="form-control" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="Creta" required />
            </div>
            <div className="form-group">
              <label className="form-label">Variant</label>
              <input className="form-control" value={form.variant} onChange={(e) => setForm({ ...form, variant: e.target.value })} placeholder="SX(O)" />
            </div>
            <div className="form-group">
              <label className="form-label">Year</label>
              <input type="number" className="form-control" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Fuel Type</label>
              <select className="form-control" value={form.fuelType} onChange={(e) => setForm({ ...form, fuelType: e.target.value })}>
                {FUEL_TYPES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Transmission</label>
              <select className="form-control" value={form.transmission} onChange={(e) => setForm({ ...form, transmission: e.target.value })}>
                {TRANSMISSION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Odometer (km)</label>
              <input type="number" min="0" className="form-control" value={form.odometerKm} onChange={(e) => setForm({ ...form, odometerKm: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Color</label>
              <input className="form-control" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
            </div>
            <div className="form-group full">
              <label className="form-label">VIN / Chassis Number</label>
              <input className="form-control" value={form.vin} onChange={(e) => setForm({ ...form, vin: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving && <span className="btn-spinner" />}
              {editingId ? 'Save Changes' : 'Add Vehicle'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
