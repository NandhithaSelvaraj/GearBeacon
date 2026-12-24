import { useEffect, useState, useCallback } from 'react';
import { Save } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { workshopAdminService } from '../../services/workshopAdminService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { VEHICLE_CATEGORIES, SERVICE_PREFERENCES } from '../../constants/enums';
import { getErrorMessage } from '../../utils/validation';

export function WorkshopProfileSettingsPage() {
  const { updateUser } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    businessName: '',
    ownerName: '',
    phone: '',
    description: '',
    serviceRadiusKm: 25,
    pickupCharge: 0,
    doorstepCharge: 0,
    supportsRoadsideAssistance: false,
    supportsResaleInspection: false,
    supportedVehicleCategories: ['car'],
    serviceModes: ['walk_in'],
    approvalStatus: 'pending',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await workshopAdminService.getProfile();
      const d = res.data || {};
      setForm({
        businessName: d.businessName || '',
        ownerName: d.ownerName || '',
        phone: d.phone || '',
        description: d.description || '',
        serviceRadiusKm: d.serviceRadiusKm ?? 25,
        pickupCharge: d.pickupCharge ?? 0,
        doorstepCharge: d.doorstepCharge ?? 0,
        supportsRoadsideAssistance: Boolean(d.supportsRoadsideAssistance),
        supportsResaleInspection: Boolean(d.supportsResaleInspection),
        supportedVehicleCategories: d.supportedVehicleCategories || ['car'],
        serviceModes: d.serviceModes || ['walk_in'],
        approvalStatus: d.approvalStatus || 'pending',
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleItem = (field, val) => {
    setForm((prev) => {
      const arr = prev[field] || [];
      const next = arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
      return { ...prev, [field]: next.length ? next : [val] };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await workshopAdminService.updateProfile({
        ...form,
        serviceRadiusKm: Number(form.serviceRadiusKm),
        pickupCharge: Number(form.pickupCharge),
        doorstepCharge: Number(form.doorstepCharge),
      });
      updateUser(res.data);
      toast.success('Workshop profile & settings saved.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="Workshop Profile & Settings"
        subtitle="Manage workshop details, supported vehicles, service modes, and charges."
        breadcrumbs={[{ label: 'Workshop Admin', to: '/workshop/dashboard' }, { label: 'Profile & Settings' }]}
        actions={<StatusBadge status={form.approvalStatus} />}
      />

      <div className="card">
        <div className="card-body">
          <form onSubmit={handleSave} className="flex-col gap-4">
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Business Name</label>
                <input className="form-control" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Owner Name</label>
                <input className="form-control" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Service Radius (km)</label>
                <input type="number" className="form-control" value={form.serviceRadiusKm} onChange={(e) => setForm({ ...form, serviceRadiusKm: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Pickup Charge (INR)</label>
                <input type="number" className="form-control" value={form.pickupCharge} onChange={(e) => setForm({ ...form, pickupCharge: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Doorstep Charge (INR)</label>
                <input type="number" className="form-control" value={form.doorstepCharge} onChange={(e) => setForm({ ...form, doorstepCharge: e.target.value })} />
              </div>
              <div className="form-group full">
                <label className="form-label">Description</label>
                <textarea className="form-control" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Supported Vehicle Categories</label>
              <div className="chip-group">
                {VEHICLE_CATEGORIES.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    className={`chip ${form.supportedVehicleCategories.includes(c.value) ? 'selected' : ''}`}
                    onClick={() => toggleItem('supportedVehicleCategories', c.value)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Service Modes</label>
              <div className="chip-group">
                {SERVICE_PREFERENCES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    className={`chip ${form.serviceModes.includes(m.value) ? 'selected' : ''}`}
                    onClick={() => toggleItem('serviceModes', m.value)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.supportsRoadsideAssistance} onChange={(e) => setForm({ ...form, supportsRoadsideAssistance: e.target.checked })} />
                <span>Supports Roadside Assistance</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.supportsResaleInspection} onChange={(e) => setForm({ ...form, supportsResaleInspection: e.target.checked })} />
                <span>Supports Resale Inspections</span>
              </label>
            </div>

            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={15} /> Save Settings
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
