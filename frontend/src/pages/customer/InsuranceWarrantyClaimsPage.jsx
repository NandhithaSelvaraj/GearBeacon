import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { useToast } from '../../context/ToastContext';
import {
  INSURANCE_TYPES,
  WARRANTY_TYPES,
  INCIDENT_TYPES,
  labelFor,
} from '../../constants/enums';
import { formatCurrency, formatDate, todayIso } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function InsuranceWarrantyClaimsPage({ defaultTab = 'insurance' }) {
  const toast = useToast();
  const [tab, setTab] = useState(defaultTab);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [vehicles, setVehicles] = useState([]);
  const [insurance, setInsurance] = useState([]);
  const [warranties, setWarranties] = useState([]);
  const [claims, setClaims] = useState([]);

  const [modalType, setModalType] = useState(''); // 'insurance' | 'warranty' | 'claim' | ''
  const [editingInsId, setEditingInsId] = useState(null);
  const [editingWarId, setEditingWarId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [insForm, setInsForm] = useState({
    vehicleId: '',
    providerName: '',
    policyNumber: '',
    policyType: 'comprehensive',
    startDate: todayIso(),
    expiryDate: '',
    premiumAmount: '',
    insuredDeclaredValue: '',
  });

  const [warForm, setWarForm] = useState({
    vehicleId: '',
    warrantyType: 'extended',
    providerName: '',
    warrantyNumber: '',
    coveredItem: '',
    startDate: todayIso(),
    expiryDate: '',
    maxOdometerKm: '',
  });

  const [clmForm, setClmForm] = useState({
    vehicleId: '',
    insuranceId: '',
    incidentDate: todayIso(),
    incidentType: 'collision',
    description: '',
    estimatedDamageAmount: '',
  });

  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [vRes, iRes, wRes, cRes] = await Promise.all([
        customerService.getVehicles(),
        customerService.getInsurance(),
        customerService.getWarranties(),
        customerService.getClaims(),
      ]);
      const vList = vRes.data || [];
      const iList = iRes.data || [];
      setVehicles(vList);
      setInsurance(iList);
      setWarranties(wRes.data || []);
      setClaims(cRes.data || []);
      if (vList[0]?._id) {
        setInsForm((f) => ({ ...f, vehicleId: f.vehicleId || vList[0]._id }));
        setWarForm((f) => ({ ...f, vehicleId: f.vehicleId || vList[0]._id }));
        setClmForm((f) => ({
          ...f,
          vehicleId: f.vehicleId || vList[0]._id,
          insuranceId: f.insuranceId || iList[0]?._id || '',
        }));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openAddInsurance = () => {
    setEditingInsId(null);
    setInsForm({
      vehicleId: vehicles[0]?._id || '',
      providerName: '',
      policyNumber: '',
      policyType: 'comprehensive',
      startDate: todayIso(),
      expiryDate: '',
      premiumAmount: '',
      insuredDeclaredValue: '',
    });
    setModalType('insurance');
  };

  const openEditInsurance = (p) => {
    setEditingInsId(p._id);
    setInsForm({
      vehicleId: p.vehicle?._id || p.vehicleId || vehicles[0]?._id || '',
      providerName: p.providerName || '',
      policyNumber: p.policyNumber || '',
      policyType: p.policyType || 'comprehensive',
      startDate: (p.startDate || '').slice(0, 10) || todayIso(),
      expiryDate: (p.expiryDate || '').slice(0, 10),
      premiumAmount: p.premiumAmount ?? '',
      insuredDeclaredValue: p.insuredDeclaredValue ?? '',
    });
    setModalType('insurance');
  };

  const openAddWarranty = () => {
    setEditingWarId(null);
    setWarForm({
      vehicleId: vehicles[0]?._id || '',
      warrantyType: 'extended',
      providerName: '',
      warrantyNumber: '',
      coveredItem: '',
      startDate: todayIso(),
      expiryDate: '',
      maxOdometerKm: '',
    });
    setModalType('warranty');
  };

  const openEditWarranty = (w) => {
    setEditingWarId(w._id);
    setWarForm({
      vehicleId: w.vehicle?._id || w.vehicleId || vehicles[0]?._id || '',
      warrantyType: w.warrantyType || 'extended',
      providerName: w.providerName || '',
      warrantyNumber: w.warrantyNumber || '',
      coveredItem: w.coveredItem || '',
      startDate: (w.startDate || '').slice(0, 10) || todayIso(),
      expiryDate: (w.expiryDate || '').slice(0, 10),
      maxOdometerKm: w.maxOdometerKm ?? '',
    });
    setModalType('warranty');
  };

  const handleSaveInsurance = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...insForm,
        premiumAmount: Number(insForm.premiumAmount || 0),
        insuredDeclaredValue: Number(insForm.insuredDeclaredValue || 0),
      };
      if (editingInsId) {
        const res = await customerService.updateInsurance(editingInsId, payload);
        setInsurance((prev) => prev.map((p) => (p._id === editingInsId ? { ...p, ...res.data } : p)));
        toast.success('Insurance policy updated.');
      } else {
        const res = await customerService.createInsurance(payload);
        setInsurance((prev) => [res.data, ...prev]);
        toast.success('Insurance policy added.');
      }
      setEditingInsId(null);
      setModalType('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWarranty = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...warForm,
        maxOdometerKm: Number(warForm.maxOdometerKm || 0),
      };
      if (editingWarId) {
        const res = await customerService.updateWarranty(editingWarId, payload);
        setWarranties((prev) => prev.map((w) => (w._id === editingWarId ? { ...w, ...res.data } : w)));
        toast.success('Warranty record updated.');
      } else {
        const res = await customerService.createWarranty(payload);
        setWarranties((prev) => [res.data, ...prev]);
        toast.success('Warranty record added.');
      }
      setEditingWarId(null);
      setModalType('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateClaim = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await customerService.createClaim({
        ...clmForm,
        estimatedDamageAmount: Number(clmForm.estimatedDamageAmount || 0),
      });
      setClaims((prev) => [res.data, ...prev]);
      toast.success('Insurance claim submitted.');
      setModalType('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInsurance = async (id) => {
    try {
      await customerService.deleteInsurance(id);
      setInsurance((prev) => prev.filter((p) => p._id !== id));
      toast.success('Policy removed.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeleteWarranty = async (id) => {
    try {
      await customerService.deleteWarranty(id);
      setWarranties((prev) => prev.filter((w) => w._id !== id));
      toast.success('Warranty removed.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCancelClaim = async (id) => {
    try {
      await customerService.cancelClaim(id);
      setClaims((prev) => prev.map((c) => (c._id === id ? { ...c, status: 'cancelled' } : c)));
      toast.success('Claim cancelled.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Insurance, Warranties & Claims"
        subtitle="Track active policies, extended warranties, and submit or monitor insurance claims."
        breadcrumbs={[{ label: 'Customer', to: '/customer/dashboard' }, { label: 'Coverage & Claims' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline btn-sm" onClick={openAddInsurance}>
              <Plus size={15} /> Add Policy
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={openAddWarranty}>
              <Plus size={15} /> Add Warranty
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalType('claim')}>
              <Plus size={15} /> File Claim
            </button>
          </div>
        }
      />

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'insurance' ? 'active' : ''}`} onClick={() => setTab('insurance')}>
          Insurance Policies ({insurance.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'warranty' ? 'active' : ''}`} onClick={() => setTab('warranty')}>
          Warranties ({warranties.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'claims' ? 'active' : ''}`} onClick={() => setTab('claims')}>
          Insurance Claims ({claims.length})
        </button>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : tab === 'insurance' ? (
        insurance.length === 0 ? (
          <EmptyState title="No insurance policies" description="Add your vehicle insurance policy to track renewals and file claims." />
        ) : (
          <div className="grid grid-2">
            {insurance.map((p) => (
              <div key={p._id} className="card">
                <div className="card-header">
                  <div>
                    <div className="card-title">{p.providerName}</div>
                    <div className="card-subtitle">{p.policyNumber} • {labelFor(INSURANCE_TYPES, p.policyType)}</div>
                  </div>
                  <StatusBadge status={p.status || 'active'} />
                </div>
                <div className="card-body text-sm flex-col gap-1">
                  <div><strong>Vehicle:</strong> {p.vehicle ? `${p.vehicle.make} ${p.vehicle.model} (${p.vehicle.registrationNumber})` : '—'}</div>
                  <div><strong>Validity:</strong> {formatDate(p.startDate)} – {formatDate(p.expiryDate)}</div>
                  <div><strong>Premium:</strong> {formatCurrency(p.premiumAmount)} • <strong>IDV:</strong> {formatCurrency(p.insuredDeclaredValue)}</div>
                </div>
                <div className="card-footer">
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditInsurance(p)}>
                    <Pencil size={14} /> Edit
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteInsurance(p._id)}>
                    <Trash2 size={14} /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'warranty' ? (
        warranties.length === 0 ? (
          <EmptyState title="No warranties recorded" description="Store manufacturer, extended, battery, or part warranties." />
        ) : (
          <div className="grid grid-2">
            {warranties.map((w) => (
              <div key={w._id} className="card">
                <div className="card-header">
                  <div>
                    <div className="card-title">{w.providerName}</div>
                    <div className="card-subtitle">{w.warrantyNumber} • {labelFor(WARRANTY_TYPES, w.warrantyType)}</div>
                  </div>
                  <StatusBadge status={w.status || 'active'} />
                </div>
                <div className="card-body text-sm flex-col gap-1">
                  <div><strong>Covered Item:</strong> {w.coveredItem}</div>
                  <div><strong>Vehicle:</strong> {w.vehicle ? `${w.vehicle.make} ${w.vehicle.model}` : '—'}</div>
                  <div><strong>Expiry:</strong> {formatDate(w.expiryDate)} • <strong>Max Odo:</strong> {Number(w.maxOdometerKm || 0).toLocaleString()} km</div>
                </div>
                <div className="card-footer">
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditWarranty(w)}>
                    <Pencil size={14} /> Edit
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteWarranty(w._id)}>
                    <Trash2 size={14} /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : claims.length === 0 ? (
        <EmptyState title="No insurance claims" description="Submit a claim linked to one of your active insurance policies." />
      ) : (
        <div className="grid grid-2">
          {claims.map((c) => (
            <div key={c._id} className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">{c.claimNumber}</div>
                  <div className="card-subtitle">{labelFor(INCIDENT_TYPES, c.incidentType)} • {formatDate(c.incidentDate)}</div>
                </div>
                <StatusBadge status={c.status} />
              </div>
              <div className="card-body text-sm flex-col gap-1">
                <div><strong>Policy:</strong> {c.insurance?.policyNumber || '—'}</div>
                <div><strong>Estimated Damage:</strong> {formatCurrency(c.estimatedDamageAmount)}</div>
                {c.approvedAmount > 0 && <div><strong>Approved Amount:</strong> {formatCurrency(c.approvedAmount)}</div>}
                <p className="text-muted mt-1">{c.description}</p>
              </div>
              {['submitted', 'under_review'].includes(c.status) && (
                <div className="card-footer">
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleCancelClaim(c._id)}>
                    <XCircle size={14} /> Cancel Claim
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalType === 'insurance'}
        onClose={() => {
          setModalType('');
          setEditingInsId(null);
        }}
        title={editingInsId ? 'Edit Insurance Policy' : 'Add Insurance Policy'}
      >
        <form onSubmit={handleSaveInsurance} className="flex-col gap-3">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Vehicle</label>
              <select className="form-control" value={insForm.vehicleId} onChange={(e) => setInsForm({ ...insForm, vehicleId: e.target.value })} required>
                {vehicles.map((v) => <option key={v._id} value={v._id}>{v.make} {v.model} ({v.registrationNumber})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Policy Type</label>
              <select className="form-control" value={insForm.policyType} onChange={(e) => setInsForm({ ...insForm, policyType: e.target.value })}>
                {INSURANCE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Provider Name</label>
              <input className="form-control" value={insForm.providerName} onChange={(e) => setInsForm({ ...insForm, providerName: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Policy Number</label>
              <input className="form-control" value={insForm.policyNumber} onChange={(e) => setInsForm({ ...insForm, policyNumber: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Start Date</label>
              <input type="date" className="form-control" value={insForm.startDate} onChange={(e) => setInsForm({ ...insForm, startDate: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Expiry Date</label>
              <input type="date" className="form-control" value={insForm.expiryDate} onChange={(e) => setInsForm({ ...insForm, expiryDate: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Premium (INR)</label>
              <input type="number" className="form-control" value={insForm.premiumAmount} onChange={(e) => setInsForm({ ...insForm, premiumAmount: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">IDV (INR)</label>
              <input type="number" className="form-control" value={insForm.insuredDeclaredValue} onChange={(e) => setInsForm({ ...insForm, insuredDeclaredValue: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button type="button" className="btn btn-outline" onClick={() => setModalType('')}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>Save Policy</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={modalType === 'warranty'}
        onClose={() => {
          setModalType('');
          setEditingWarId(null);
        }}
        title={editingWarId ? 'Edit Warranty' : 'Add Warranty'}
      >
        <form onSubmit={handleSaveWarranty} className="flex-col gap-3">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Vehicle</label>
              <select className="form-control" value={warForm.vehicleId} onChange={(e) => setWarForm({ ...warForm, vehicleId: e.target.value })} required>
                {vehicles.map((v) => <option key={v._id} value={v._id}>{v.make} {v.model}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Warranty Type</label>
              <select className="form-control" value={warForm.warrantyType} onChange={(e) => setWarForm({ ...warForm, warrantyType: e.target.value })}>
                {WARRANTY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Provider Name</label>
              <input className="form-control" value={warForm.providerName} onChange={(e) => setWarForm({ ...warForm, providerName: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Warranty Number</label>
              <input className="form-control" value={warForm.warrantyNumber} onChange={(e) => setWarForm({ ...warForm, warrantyNumber: e.target.value })} required />
            </div>
            <div className="form-group full">
              <label className="form-label">Covered Item / Scope</label>
              <input className="form-control" value={warForm.coveredItem} onChange={(e) => setWarForm({ ...warForm, coveredItem: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Expiry Date</label>
              <input type="date" className="form-control" value={warForm.expiryDate} onChange={(e) => setWarForm({ ...warForm, expiryDate: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Max Odometer (km)</label>
              <input type="number" className="form-control" value={warForm.maxOdometerKm} onChange={(e) => setWarForm({ ...warForm, maxOdometerKm: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button type="button" className="btn btn-outline" onClick={() => setModalType('')}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>Save Warranty</button>
          </div>
        </form>
      </Modal>

      <Modal open={modalType === 'claim'} onClose={() => setModalType('')} title="Apply for Insurance Claim">
        <form onSubmit={handleCreateClaim} className="flex-col gap-3">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Vehicle</label>
              <select className="form-control" value={clmForm.vehicleId} onChange={(e) => setClmForm({ ...clmForm, vehicleId: e.target.value })} required>
                {vehicles.map((v) => <option key={v._id} value={v._id}>{v.make} {v.model}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Insurance Policy</label>
              <select className="form-control" value={clmForm.insuranceId} onChange={(e) => setClmForm({ ...clmForm, insuranceId: e.target.value })} required>
                <option value="">Select policy</option>
                {insurance.map((p) => <option key={p._id} value={p._id}>{p.policyNumber} ({p.providerName})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Incident Date</label>
              <input type="date" className="form-control" value={clmForm.incidentDate} onChange={(e) => setClmForm({ ...clmForm, incidentDate: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Incident Type</label>
              <select className="form-control" value={clmForm.incidentType} onChange={(e) => setClmForm({ ...clmForm, incidentType: e.target.value })}>
                {INCIDENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="form-group full">
              <label className="form-label">Estimated Damage Amount (INR)</label>
              <input type="number" className="form-control" value={clmForm.estimatedDamageAmount} onChange={(e) => setClmForm({ ...clmForm, estimatedDamageAmount: e.target.value })} required />
            </div>
            <div className="form-group full">
              <label className="form-label">Incident Description</label>
              <textarea className="form-control" rows={3} value={clmForm.description} onChange={(e) => setClmForm({ ...clmForm, description: e.target.value })} required />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button type="button" className="btn btn-outline" onClick={() => setModalType('')}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>Submit Claim</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
