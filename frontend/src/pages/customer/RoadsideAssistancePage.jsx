import { useEffect, useState, useCallback } from 'react';
import { AlertTriangle, Plus, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { useToast } from '../../context/ToastContext';
import { ROADSIDE_ISSUES, labelFor } from '../../constants/enums';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function RoadsideAssistancePage() {
  const toast = useToast();
  const [requests, setRequests] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    vehicleId: '',
    issueType: 'battery_jumpstart',
    severity: 'high',
    addressText: '',
    contactPhone: '',
    notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rRes, vRes] = await Promise.all([customerService.getRoadside(), customerService.getVehicles()]);
      const rList = rRes.data || [];
      const vList = vRes.data || [];
      setRequests(rList);
      setVehicles(vList);
      if (vList[0]?._id) setForm((f) => ({ ...f, vehicleId: f.vehicleId || vList[0]._id }));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.vehicleId || !form.addressText.trim() || !form.contactPhone.trim()) {
      toast.error('Vehicle, location address, and contact phone are required.');
      return;
    }
    if (!form.location) {
  toast.error('Please click "Use my current location".');
  return;
}
    setSubmitting(true);
    try {
      const res = await customerService.createRoadside({ ...form, description: form.notes });
      setRequests((prev) => [res.data, ...prev]);
      toast.success('Roadside assistance request submitted.');
      setModalOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    try {
      await customerService.cancelRoadside(id);
      setRequests((prev) => prev.map((r) => (r._id === id ? { ...r, status: 'cancelled' } : r)));
      toast.success('Roadside request cancelled.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Roadside Assistance"
        subtitle="Request emergency breakdown, towing, battery jumpstart, or flat tyre dispatch."
        breadcrumbs={[{ label: 'Customer', to: '/customer/dashboard' }, { label: 'Roadside Assistance' }]}
        actions={
          <button type="button" className="btn btn-danger-solid btn-sm" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> Request Emergency Help
          </button>
        }
      />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No roadside requests"
          description="Need emergency help on the road? Submit a request to dispatch the nearest available workshop."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
              Request Roadside Assistance
            </button>
          }
        />
      ) : (
        <div className="grid grid-2">
          {requests.map((r) => (
            <div key={r._id} className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">{r.requestCode || 'Roadside Dispatch'}</div>
                  <div className="card-subtitle">{labelFor(ROADSIDE_ISSUES, r.issueType)}</div>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div className="card-body flex-col gap-2 text-sm">
                <div><strong>Vehicle:</strong> {r.vehicle ? `${r.vehicle.make} ${r.vehicle.model} (${r.vehicle.registrationNumber})` : '—'}</div>
                <div><strong>Location:</strong> {r.addressText}</div>
                <div><strong>Assigned Workshop:</strong> {r.assignedWorkshop?.businessName || 'Awaiting dispatch'}</div>
                <div className="flex flex-wrap gap-4 text-xs text-muted mt-1">
                  <span>ETA: {r.estimatedArrivalMinutes ? `${r.estimatedArrivalMinutes} mins` : 'Pending'}</span>
                  <span>Est. Cost: {r.estimatedCost ? formatCurrency(r.estimatedCost) : 'TBD'}</span>
                  <span>Requested: {formatDateTime(r.createdAt)}</span>
                </div>
              </div>
              {['requested', 'assigned', 'dispatched'].includes(r.status) && (
                <div className="card-footer">
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleCancel(r._id)}>
                    <XCircle size={14} /> Cancel Request
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Request Roadside Assistance" size="md">
        <form onSubmit={handleSubmit} className="flex-col gap-3">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Vehicle <span className="required">*</span></label>
              <select className="form-control" value={form.vehicleId} onChange={(e) => setForm({ ...form, vehicleId: e.target.value })} required>
                <option value="">Select vehicle</option>
                {vehicles.map((v) => (
                  <option key={v._id} value={v._id}>{v.make} {v.model} ({v.registrationNumber})</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Issue Type</label>
              <select className="form-control" value={form.issueType} onChange={(e) => setForm({ ...form, issueType: e.target.value })}>
                {ROADSIDE_ISSUES.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Severity</label>
              <select className="form-control" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Contact Phone <span className="required">*</span></label>
              <input className="form-control" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} placeholder="+91 98450 11223" required />
            </div>
            <div className="form-group full">
              <label className="form-label">Current Location / Landmark <span className="required">*</span></label>
              <input className="form-control" value={form.addressText} onChange={(e) => setForm({ ...form, addressText: e.target.value })} placeholder="Outer Ring Road, Bellandur Flyover" required />
              <button
  type="button"
  className="btn btn-outline btn-sm"
  onClick={() =>
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setForm((f) => ({
          ...f,
          location: { type: 'Point', coordinates: [longitude, latitude] },
        }));
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
          );
          const data = await res.json();
          const a = data.address || {};
          const addressText = [a.road, a.suburb, a.city || a.town || a.village]
            .filter(Boolean)
            .join(', ');
          setForm((f) => ({ ...f, addressText: addressText || f.addressText }));
          toast.success('Current location captured.');
        } catch {
          toast.error('Address not found. Please type it.');
        }
      },
      () => toast.error('Please allow location access.')
    )
  }
>
  Use my current location
</button>
            </div>
            <div className="form-group full">
              <label className="form-label">Additional Notes</label>
              <textarea className="form-control" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-danger-solid" disabled={submitting}>
              {submitting && <span className="btn-spinner" />}
              Dispatch Help
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
