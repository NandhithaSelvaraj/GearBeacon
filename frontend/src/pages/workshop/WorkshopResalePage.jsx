import { useEffect, useState, useCallback } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateBlock';
import { workshopAdminService } from '../../services/workshopAdminService';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function WorkshopResalePage() {
  const toast = useToast();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [offeredPrice, setOfferedPrice] = useState('');
  const [overallScore, setOverallScore] = useState(85);
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await workshopAdminService.getResaleRequests();
      setRequests(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmitInspection = async (e) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await workshopAdminService.updateResaleRequest(selected._id, {
        status: 'offer_shared',
        offeredPrice: Number(offeredPrice),
        inspectionReport: {
          overallScore: Number(overallScore),
          inspectorNotes: notes,
        },
      });
      setRequests((prev) =>
        prev.map((r) =>
          r._id === selected._id
            ? { ...r, status: 'offer_shared', offeredPrice: Number(offeredPrice), inspectionReport: { overallScore: Number(overallScore), inspectorNotes: notes } }
            : r
        )
      );
      toast.success('Inspection report & offer synchronized with customer.');
      setSelected(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Vehicle Resale Inspections"
        subtitle="Process assigned resale inspection requests and share verified offers with customers."
        breadcrumbs={[{ label: 'Workshop Admin', to: '/workshop/dashboard' }, { label: 'Resale Inspections' }]}
      />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : requests.length === 0 ? (
        <EmptyState title="No resale inspections assigned" description="Assigned customer resale requests will appear here." />
      ) : (
        <div className="grid grid-2">
          {requests.map((r) => (
            <div key={r._id} className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">{r.vehicle ? `${r.vehicle.make} ${r.vehicle.model}` : 'Vehicle Inspection'}</div>
                  <div className="card-subtitle">Requested {formatDate(r.createdAt)}</div>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div className="card-body text-sm flex-col gap-1">
                <div><strong>Expected Price:</strong> {formatCurrency(r.expectedPrice)}</div>
                <div><strong>Offered Price:</strong> {r.offeredPrice ? formatCurrency(r.offeredPrice) : 'Pending'}</div>
                <div><strong>Odometer:</strong> {Number(r.currentOdometerKm || 0).toLocaleString()} km</div>
              </div>
              <div className="card-footer">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setSelected(r);
                    setOfferedPrice(r.offeredPrice || r.expectedPrice || '');
                    setOverallScore(r.inspectionReport?.overallScore || 85);
                    setNotes(r.inspectionReport?.inspectorNotes || '');
                  }}
                >
                  Update Inspection &amp; Offer
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="Submit Inspection Report">
        <form onSubmit={handleSubmitInspection} className="flex-col gap-3">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Offered Price (INR)</label>
              <input type="number" className="form-control" value={offeredPrice} onChange={(e) => setOfferedPrice(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Inspection Score (0–100)</label>
              <input type="number" min="0" max="100" className="form-control" value={overallScore} onChange={(e) => setOverallScore(e.target.value)} required />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Inspector Notes</label>
            <textarea className="form-control" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button type="button" className="btn btn-outline" onClick={() => setSelected(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Share Offer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
