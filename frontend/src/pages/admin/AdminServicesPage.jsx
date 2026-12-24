import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { overallAdminService } from '../../services/overallAdminService';
import { useToast } from '../../context/ToastContext';
import { SERVICE_CATEGORIES, VEHICLE_CATEGORIES, labelFor } from '../../constants/enums';
import { formatCurrency } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function AdminServicesPage() {
  const toast = useToast();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    category: 'periodic_maintenance',
    basePrice: '',
    estimatedDurationMinutes: 60,
    vehicleCategories: ['car'],
    description: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await overallAdminService.getServices();
      setServices(res.data || []);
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
    setForm({
      code: '',
      name: '',
      category: 'periodic_maintenance',
      basePrice: '',
      estimatedDurationMinutes: 60,
      vehicleCategories: ['car'],
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditingId(s._id);
    setForm({
      code: s.code || '',
      name: s.name || '',
      category: s.category || 'periodic_maintenance',
      basePrice: s.basePrice ?? '',
      estimatedDurationMinutes: s.estimatedDurationMinutes ?? 60,
      vehicleCategories: s.vehicleCategories?.length ? s.vehicleCategories : ['car'],
      description: s.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      basePrice: Number(form.basePrice),
      estimatedDurationMinutes: Number(form.estimatedDurationMinutes),
    };
    try {
      if (editingId) {
        const res = await overallAdminService.updateService(editingId, payload);
        setServices((prev) => prev.map((s) => (s._id === editingId ? { ...s, ...res.data } : s)));
        toast.success('Catalog service updated.');
      } else {
        const res = await overallAdminService.createService(payload);
        setServices((prev) => [res.data, ...prev]);
        toast.success('Catalog service created.');
      }
      setEditingId(null);
      setModalOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await overallAdminService.deleteService(id);
      setServices((prev) => prev.filter((s) => s._id !== id));
      toast.success('Service removed.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    { key: 'code', label: 'Code', render: (s) => <span className="font-mono text-xs">{s.code}</span> },
    { key: 'name', label: 'Service Name', sortable: true },
    { key: 'category', label: 'Category', render: (s) => labelFor(SERVICE_CATEGORIES, s.category) },
    { key: 'basePrice', label: 'Base Price', render: (s) => formatCurrency(s.basePrice) },
    { key: 'isActive', label: 'Status', render: (s) => <StatusBadge status={s.isActive ? 'active' : 'inactive'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (s) => (
        <div className="flex gap-1">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(s)} aria-label="Edit service">
            <Pencil size={14} />
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(s._id)} aria-label="Delete service">
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Service Categories & Master Catalog"
        subtitle="Define standardized platform service templates and pricing baselines."
        breadcrumbs={[{ label: 'Overall Admin', to: '/admin/dashboard' }, { label: 'Services' }]}
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={openAdd}>
            <Plus size={15} /> Add Catalog Service
          </button>
        }
      />

      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : (
        <div className="card">
          <div className="card-body">
            <DataTable columns={columns} data={services} searchKeys={['code', 'name', 'category']} />
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingId(null);
        }}
        title={editingId ? 'Edit Catalog Service' : 'Add Catalog Service'}
      >
        <form onSubmit={handleSave} className="flex-col gap-3">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Code</label>
              <input className="form-control" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="CAT-AC-CLEAN" required />
            </div>
            <div className="form-group">
              <label className="form-label">Name</label>
              <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Category</label>
              <select className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {SERVICE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Vehicle Category</label>
              <select className="form-control" value={form.vehicleCategories[0]} onChange={(e) => setForm({ ...form, vehicleCategories: [e.target.value] })}>
                {VEHICLE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Base Price (INR)</label>
              <input type="number" className="form-control" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Duration (mins)</label>
              <input type="number" className="form-control" value={form.estimatedDurationMinutes} onChange={(e) => setForm({ ...form, estimatedDurationMinutes: e.target.value })} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-control" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editingId ? 'Update Service' : 'Create Service'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
