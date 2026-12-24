import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { workshopAdminService } from '../../services/workshopAdminService';
import { useToast } from '../../context/ToastContext';
import { SERVICE_CATEGORIES, VEHICLE_CATEGORIES, labelFor } from '../../constants/enums';
import { formatCurrency } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function WorkshopServicesPage() {
  const toast = useToast();
  const [services, setServices] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState(null);

  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [editingPkgId, setEditingPkgId] = useState(null);
  const [pkgForm, setPkgForm] = useState({
    name: '',
    description: '',
    vehicleCategory: 'car',
    originalPrice: '',
    packagePrice: '',
    estimatedDurationMinutes: 120,
    isActive: true,
  });

  const [form, setForm] = useState({
    name: '',
    category: 'periodic_maintenance',
    basePrice: '',
    estimatedDurationMinutes: 90,
    description: '',
    vehicleCategories: ['car'],
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sRes, pRes] = await Promise.all([
        workshopAdminService.getServices(),
        workshopAdminService.getPackages(),
      ]);
      setServices(sRes.data || []);
      setPackages(pRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openAddService = () => {
    setEditingServiceId(null);
    setForm({
      name: '',
      category: 'periodic_maintenance',
      basePrice: '',
      estimatedDurationMinutes: 90,
      description: '',
      vehicleCategories: ['car'],
    });
    setModalOpen(true);
  };

  const openEditService = (s) => {
    setEditingServiceId(s._id);
    setForm({
      name: s.name || '',
      category: s.category || 'periodic_maintenance',
      basePrice: s.basePrice ?? '',
      estimatedDurationMinutes: s.estimatedDurationMinutes ?? 90,
      description: s.description || '',
      vehicleCategories: s.vehicleCategories?.length ? s.vehicleCategories : ['car'],
    });
    setModalOpen(true);
  };

  const handleSaveService = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      basePrice: Number(form.basePrice),
      estimatedDurationMinutes: Number(form.estimatedDurationMinutes),
    };
    try {
      if (editingServiceId) {
        const res = await workshopAdminService.updateService(editingServiceId, payload);
        setServices((prev) => prev.map((s) => (s._id === editingServiceId ? { ...s, ...res.data } : s)));
        toast.success('Service updated.');
      } else {
        const res = await workshopAdminService.createService(payload);
        setServices((prev) => [res.data, ...prev]);
        toast.success('Service added.');
      }
      setEditingServiceId(null);
      setModalOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openAddPkg = () => {
    setEditingPkgId(null);
    setPkgForm({
      name: '',
      description: '',
      vehicleCategory: 'car',
      originalPrice: '',
      packagePrice: '',
      estimatedDurationMinutes: 120,
      isActive: true,
    });
    setPkgModalOpen(true);
  };

  const openEditPkg = (p) => {
    setEditingPkgId(p._id);
    setPkgForm({
      name: p.name || '',
      description: p.description || '',
      vehicleCategory: p.vehicleCategory || 'car',
      originalPrice: p.originalPrice ?? '',
      packagePrice: p.packagePrice ?? '',
      estimatedDurationMinutes: p.estimatedDurationMinutes ?? 120,
      isActive: p.isActive !== false,
    });
    setPkgModalOpen(true);
  };

  const handleSavePkg = async (e) => {
    e.preventDefault();
    const payload = {
      ...pkgForm,
      originalPrice: Number(pkgForm.originalPrice || 0),
      packagePrice: Number(pkgForm.packagePrice || 0),
      estimatedDurationMinutes: Number(pkgForm.estimatedDurationMinutes || 60),
    };
    try {
      if (editingPkgId) {
        const res = await workshopAdminService.updatePackage(editingPkgId, payload);
        setPackages((prev) => prev.map((p) => (p._id === editingPkgId ? { ...p, ...res.data } : p)));
        toast.success('Package updated.');
      } else {
        const res = await workshopAdminService.createPackage(payload);
        setPackages((prev) => [res.data, ...prev]);
        toast.success('Package created.');
      }
      setEditingPkgId(null);
      setPkgModalOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeletePkg = async (id) => {
    try {
      await workshopAdminService.deletePackage(id);
      setPackages((prev) => prev.filter((p) => p._id !== id));
      toast.success('Package deleted.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await workshopAdminService.deleteService(id);
      setServices((prev) => prev.filter((s) => s._id !== id));
      toast.success('Service deleted.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="Workshop Services & Packages"
        subtitle="Configure offered services, pricing, duration, and bundled maintenance packages."
        breadcrumbs={[{ label: 'Workshop Admin', to: '/workshop/dashboard' }, { label: 'Services' }]}
        actions={
          <div className="flex gap-2">
            <button type="button" className="btn btn-gold btn-sm" onClick={openAddPkg}>
              <Plus size={15} /> Add Package
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={openAddService}>
              <Plus size={15} /> Add Service
            </button>
          </div>
        }
      />

      <div className="grid grid-2">
        <div className="card">
          <div className="card-header"><div className="card-title">Offered Services ({services.length})</div></div>
          <div className="card-body flex-col gap-3">
            {services.map((s) => (
              <div key={s._id} className="card" style={{ padding: '0.85rem 1rem' }}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{s.name}</div>
                    <div className="text-xs text-muted">{labelFor(SERVICE_CATEGORIES, s.category)} • {s.estimatedDurationMinutes} mins</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <strong className="text-purple">{formatCurrency(s.basePrice)}</strong>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditService(s)} aria-label="Edit service">
                      <Pencil size={13} />
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(s._id)} aria-label="Delete service">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Service Packages ({packages.length})</div></div>
          <div className="card-body flex-col gap-3">
            {packages.map((p) => (
              <div key={p._id} className="card" style={{ padding: '0.85rem 1rem' }}>
                <div className="flex items-center justify-between">
                  <strong className="text-sm">{p.name}</strong>
                  <StatusBadge status={p.isActive ? 'active' : 'inactive'} />
                </div>
                <div className="text-xs text-muted mt-1">{p.description}</div>
                <div className="flex items-center justify-between gap-2 mt-2">
                  <div className="text-sm">
                    <strong className="text-purple">{formatCurrency(p.packagePrice)}</strong>{' '}
                    <span className="text-xs text-muted">(Original: {formatCurrency(p.originalPrice)})</span>
                  </div>
                  <div className="flex gap-1">
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditPkg(p)} aria-label="Edit package">
                      <Pencil size={13} />
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeletePkg(p._id)} aria-label="Delete package">
                      <Trash2 size={13} />
                    </button>
                  </div>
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
          setEditingServiceId(null);
        }}
        title={editingServiceId ? 'Edit Workshop Service' : 'Add Workshop Service'}
      >
        <form onSubmit={handleSaveService} className="flex-col gap-3">
          <div className="form-group">
            <label className="form-label">Service Name</label>
            <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="form-grid">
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
              <label className="form-label">Price (INR)</label>
              <input type="number" className="form-control" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Duration (mins)</label>
              <input type="number" className="form-control" value={form.estimatedDurationMinutes} onChange={(e) => setForm({ ...form, estimatedDurationMinutes: e.target.value })} required />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-control" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editingServiceId ? 'Update Service' : 'Save Service'}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={pkgModalOpen}
        onClose={() => {
          setPkgModalOpen(false);
          setEditingPkgId(null);
        }}
        title={editingPkgId ? 'Edit Service Package' : 'Create Service Package'}
      >
        <form onSubmit={handleSavePkg} className="flex-col gap-3">
          <div className="form-group">
            <label className="form-label">Package Name</label>
            <input className="form-control" value={pkgForm.name} onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })} required />
          </div>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Vehicle Category</label>
              <select className="form-control" value={pkgForm.vehicleCategory} onChange={(e) => setPkgForm({ ...pkgForm, vehicleCategory: e.target.value })}>
                {VEHICLE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Duration (mins)</label>
              <input type="number" className="form-control" value={pkgForm.estimatedDurationMinutes} onChange={(e) => setPkgForm({ ...pkgForm, estimatedDurationMinutes: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Original Price (INR)</label>
              <input type="number" className="form-control" value={pkgForm.originalPrice} onChange={(e) => setPkgForm({ ...pkgForm, originalPrice: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Package Price (INR)</label>
              <input type="number" className="form-control" value={pkgForm.packagePrice} onChange={(e) => setPkgForm({ ...pkgForm, packagePrice: e.target.value })} required />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-control" rows={2} value={pkgForm.description} onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={pkgForm.isActive} onChange={(e) => setPkgForm({ ...pkgForm, isActive: e.target.checked })} />
            <span>Active Package</span>
          </label>
          <div className="flex justify-end gap-2 mt-3">
            <button type="button" className="btn btn-outline" onClick={() => setPkgModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editingPkgId ? 'Update Package' : 'Create Package'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
