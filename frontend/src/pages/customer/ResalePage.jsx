import { useEffect, useState, useCallback } from 'react';
import { Plus, Sparkles, Check, X } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { LoadingState, ErrorState, EmptyState, AiUnavailableBanner } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { getErrorMessage, isAiUnavailableError } from '../../utils/validation';

export function ResalePage() {
  const toast = useToast();
  const [requests, setRequests] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [aiError, setAiError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    vehicleId: '',
    currentOdometerKm: '',
    ownersCount: 1,
    conditionSelfReport: 'good',
    expectedPrice: '',
    notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rRes, vRes] = await Promise.all([customerService.getResaleRequests(), customerService.getVehicles()]);
      const vList = vRes.data || [];
      setRequests(rRes.data || []);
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

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await customerService.createResaleRequest({
        ...form,
        currentOdometerKm: Number(form.currentOdometerKm || 0),
        ownersCount: Number(form.ownersCount || 1),
        expectedPrice: Number(form.expectedPrice || 0),
      });
      setRequests((prev) => [res.data, ...prev]);
      toast.success('Resale evaluation request submitted.');
      setModalOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleOfferResponse = async (id, decision) => {
    try {
      const res = await customerService.respondResaleOffer(id, { decision });
      setRequests((prev) => prev.map((r) => (r._id === id ? { ...r, status: res.data?.status || (decision === 'accept' ? 'accepted' : 'rejected') } : r)));
      toast.success(`Offer ${decision === 'accept' ? 'accepted' : 'declined'}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAiEstimate = async (id) => {
    setAiError('');
    try {
      const res = await customerService.requestAiResaleEstimate(id);
      setRequests((prev) => prev.map((r) => (r._id === id ? { ...r, aiEstimate: res.data } : r)));
      toast.success('AI resale valuation received.');
    } catch (err) {
      if (isAiUnavailableError(err)) {
        setAiError(getErrorMessage(err));
      } else {
        toast.error(getErrorMessage(err));
      }
    }
  };

  return (
    <div>
      <PageHeader
        title="Vehicle Resale Evaluation"
        subtitle="Request workshop physical inspections, review AI valuations, and respond to resale offers."
        breadcrumbs={[{ label: 'Customer', to: '/customer/dashboard' }, { label: 'Resale Evaluation' }]}
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> Request Resale Evaluation
          </button>
        }
      />

      {aiError && <div className="mb-4"><AiUnavailableBanner message={aiError} /></div>}

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : requests.length === 0 ? (
        <EmptyState
          title="No resale evaluations yet"
          description="Submit a vehicle for certified workshop inspection and fair market valuation."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
              Start Evaluation
            </button>
          }
        />
      ) : (
        <div className="grid grid-2">
          {requests.map((r) => (
            <div key={r._id} className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">{r.vehicle ? `${r.vehicle.make} ${r.vehicle.model}` : 'Vehicle Resale'}</div>
                  <div className="card-subtitle">Requested {formatDate(r.createdAt)} • {r.workshop?.businessName || 'Pending Workshop'}</div>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div className="card-body flex-col gap-2 text-sm">
                <div><strong>Expected Price:</strong> {formatCurrency(r.expectedPrice)}</div>
                {r.offeredPrice > 0 && (
                  <div><strong>Workshop Offer:</strong> <span className="text-purple font-bold">{formatCurrency(r.offeredPrice)}</span></div>
                )}
                {r.inspectionReport && (
                  <div className="card mt-2" style={{ padding: '0.75rem', background: 'var(--color-offwhite)' }}>
                    <div className="font-semibold text-xs">Inspection Score: {r.inspectionReport.overallScore}/100</div>
                    <div className="text-xs text-muted mt-1">{r.inspectionReport.inspectorNotes}</div>
                  </div>
                )}
                {r.aiEstimate && (
                  <div className="alert alert-gold mt-2">
                    <Sparkles size={15} />
                    <span className="text-xs">AI Valuation: {formatCurrency(r.aiEstimate.estimatedValue || r.aiEstimate.predictedPrice)}</span>
                  </div>
                )}
              </div>
              <div className="card-footer flex-wrap">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleAiEstimate(r._id)}>
                  <Sparkles size={14} /> AI Price Estimate
                </button>
                {r.status === 'offer_shared' && (
                  <div className="flex gap-2">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handleOfferResponse(r._id, 'accept')}>
                      <Check size={14} /> Accept Offer
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => handleOfferResponse(r._id, 'reject')}>
                      <X size={14} /> Decline
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Request Resale Evaluation">
        <form onSubmit={handleCreate} className="flex-col gap-3">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Vehicle</label>
              <select className="form-control" value={form.vehicleId} onChange={(e) => setForm({ ...form, vehicleId: e.target.value })} required>
                {vehicles.map((v) => <option key={v._id} value={v._id}>{v.make} {v.model} ({v.registrationNumber})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Current Odometer (km)</label>
              <input type="number" className="form-control" value={form.currentOdometerKm} onChange={(e) => setForm({ ...form, currentOdometerKm: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Owners Count</label>
              <input type="number" min="1" className="form-control" value={form.ownersCount} onChange={(e) => setForm({ ...form, ownersCount: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Condition</label>
              <select className="form-control" value={form.conditionSelfReport} onChange={(e) => setForm({ ...form, conditionSelfReport: e.target.value })}>
                <option value="excellent">Excellent</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="poor">Poor</option>
              </select>
            </div>
            <div className="form-group full">
              <label className="form-label">Expected Price (INR)</label>
              <input type="number" className="form-control" value={form.expectedPrice} onChange={(e) => setForm({ ...form, expectedPrice: e.target.value })} required />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>Submit Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
