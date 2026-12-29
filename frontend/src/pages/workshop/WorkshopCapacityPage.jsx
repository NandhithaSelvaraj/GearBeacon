import { useEffect, useState, useCallback } from 'react';
import { Sparkles, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState, AiUnavailableBanner } from '../../components/StateBlock';
import { workshopAdminService } from '../../services/workshopAdminService';
import { useToast } from '../../context/ToastContext';
import { VEHICLE_CATEGORIES, labelFor } from '../../constants/enums';
import { formatDate, todayIso } from '../../utils/formatters';
import { getErrorMessage, isAiUnavailableError } from '../../utils/validation';

export function WorkshopCapacityPage() {
  const toast = useToast();
  const [capacity, setCapacity] = useState([]);
  const [history, setHistory] = useState([]);
  const [slots, setSlots] = useState([]);
  const [aiPrediction, setAiPrediction] = useState(null);
  const [aiError, setAiError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [capForm, setCapForm] = useState({
    date: todayIso(),
    vehicleCategory: 'car',
    totalCapacity: 8,
    reservedWalkInCount: 1,
    reason: '',
  });

  const [slotForm, setSlotForm] = useState({
    date: todayIso(),
    startTime: '09:00',
    endTime: '11:00',
    vehicleCategory: 'car',
    maxCapacity: 3,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cRes, hRes, sRes] = await Promise.all([
        workshopAdminService.getCapacity(),
        workshopAdminService.getCapacityHistory(),
        workshopAdminService.getSlots(),
      ]);
      setCapacity(cRes.data || []);
      setHistory(hRes.data || []);
      setSlots(sRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveCapacity = async (e) => {
    e.preventDefault();
    try {
      const res = await workshopAdminService.upsertCapacity({
        ...capForm,
        totalCapacity: Number(capForm.totalCapacity),
        reservedWalkInCount: Number(capForm.reservedWalkInCount || 0),
      });
      setCapacity((prev) => [res.data, ...prev]);
      toast.success('Vehicle-wise capacity updated.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCreateSlot = async (e) => {
    e.preventDefault();
    try {
      const res = await workshopAdminService.createSlots({
        slots: [{ ...slotForm, maxCapacity: Number(slotForm.maxCapacity), isActive: true }],
      });
      setSlots((prev) => [...(res.data || []), ...prev]);
      toast.success('Time slot created.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeleteSlot = async (id) => {
    try {
      await workshopAdminService.deleteSlot(id);
      setSlots((prev) => prev.filter((s) => s._id !== id));
      toast.success('Slot removed.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleFetchAiPrediction = async () => {
    setAiError('');
    try {
      const res = await workshopAdminService.getAiCapacityPredictions({ date: capForm.date });
      setAiPrediction(res.data);
      toast.success('AI capacity prediction loaded.');
    } catch (err) {
      if (isAiUnavailableError(err)) {
        setAiError(getErrorMessage(err));
      } else {
        toast.error(getErrorMessage(err));
      }
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="Workshop Capacity & Slots"
        subtitle="Manage vehicle-wise bay capacity, generate booking slots, and inspect AI demand forecasts."
        breadcrumbs={[{ label: 'Workshop Admin', to: '/workshop/dashboard' }, { label: 'Capacity & Slots' }]}
        actions={
          <button type="button" className="btn btn-gold btn-sm" onClick={handleFetchAiPrediction}>
            <Sparkles size={15} /> Fetch AI Capacity Prediction
          </button>
        }
      />

      {aiError && <div className="mb-4"><AiUnavailableBanner message={aiError} /></div>}
      {aiPrediction && (
        <div className="card mb-4">
          <div className="card-header">
            <div className="flex items-center gap-2">
              <Sparkles size={17} className="text-purple" />
              <div className="card-title">AI Demand Forecast</div>
            </div>
            <span className="text-xs text-muted">Prototype forecast based on synthetic data</span>
          </div>
          <div className="card-body">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Day</th>
                    <th>Predicted Bookings</th>
                    <th>Utilization %</th>
                    <th>Demand Level</th>
                  </tr>
                </thead>
                <tbody>
                  {(aiPrediction.forecasts || []).map((f) => (
                    <tr key={f.date}>
                      <td>{f.date}</td>
                      <td>{f.day_name}</td>
                      <td>{f.predicted_bookings}</td>
                      <td>{f.predicted_utilization_pct}%</td>
                      <td><StatusBadge status={f.demand_level} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-2 mb-6">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Update Vehicle-Wise Capacity</div>
          </div>
          <div className="card-body">
            <form onSubmit={handleSaveCapacity} className="flex-col gap-3">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Date</label>
                  <input type="date" className="form-control" value={capForm.date} onChange={(e) => setCapForm({ ...capForm, date: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Vehicle Category</label>
                  <select className="form-control" value={capForm.vehicleCategory} onChange={(e) => setCapForm({ ...capForm, vehicleCategory: e.target.value })}>
                    {VEHICLE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Total Bays</label>
                  <input type="number" min="0" className="form-control" value={capForm.totalCapacity} onChange={(e) => setCapForm({ ...capForm, totalCapacity: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Walk-in Reserve</label>
                  <input type="number" min="0" className="form-control" value={capForm.reservedWalkInCount} onChange={(e) => setCapForm({ ...capForm, reservedWalkInCount: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Adjustment Reason</label>
                <input className="form-control" value={capForm.reason} onChange={(e) => setCapForm({ ...capForm, reason: e.target.value })} placeholder="e.g. Extra mechanic shift" />
              </div>
              <button type="submit" className="btn btn-primary mt-1">Save Capacity</button>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Create Booking Slot</div>
          </div>
          <div className="card-body">
            <form onSubmit={handleCreateSlot} className="flex-col gap-3">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Date</label>
                  <input type="date" className="form-control" value={slotForm.date} onChange={(e) => setSlotForm({ ...slotForm, date: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="form-control" value={slotForm.vehicleCategory} onChange={(e) => setSlotForm({ ...slotForm, vehicleCategory: e.target.value })}>
                    {VEHICLE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Start Time</label>
                  <input type="time" className="form-control" value={slotForm.startTime} onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">End Time</label>
                  <input type="time" className="form-control" value={slotForm.endTime} onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })} required />
                </div>
                <div className="form-group full">
                  <label className="form-label">Slot Max Capacity</label>
                  <input type="number" min="1" className="form-control" value={slotForm.maxCapacity} onChange={(e) => setSlotForm({ ...slotForm, maxCapacity: e.target.value })} required />
                </div>
              </div>
              <button type="submit" className="btn btn-gold mt-1">
                <Plus size={15} /> Add Slot
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-header"><div className="card-title">Current Capacity &amp; Slots</div></div>
          <div className="card-body flex-col gap-3">
            {capacity.map((c) => (
              <div key={c._id} className="card" style={{ padding: '0.8rem 1rem' }}>
                <div className="flex items-center justify-between">
                  <strong>{labelFor(VEHICLE_CATEGORIES, c.vehicleCategory)} • {formatDate(c.date)}</strong>
                  <StatusBadge status={c.isOpen !== false ? 'active' : 'inactive'} />
                </div>
                <div className="text-xs text-muted mt-1">
                  Booked: {c.bookedCount ?? 0} / {c.totalCapacity} (Walk-in reserve: {c.reservedWalkInCount ?? 0})
                </div>
              </div>
            ))}
            {slots.map((s) => (
              <div key={s._id} className="flex items-center justify-between text-sm" style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--color-border)' }}>
                <span>{formatDate(s.date)} • {s.startTime}–{s.endTime} ({labelFor(VEHICLE_CATEGORIES, s.vehicleCategory)})</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted">{s.bookedCount}/{s.maxCapacity}</span>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteSlot(s._id)} aria-label="Delete slot">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Capacity Usage History</div></div>
          <div className="card-body flex-col gap-2">
            {history.map((h) => (
              <div key={h._id} className="text-sm" style={{ padding: '0.6rem 0', borderBottom: '1px solid var(--color-border)' }}>
                <div className="font-semibold">
                  {labelFor(VEHICLE_CATEGORIES, h.vehicleCategory)} • {formatDate(h.date)} ({h.previousCapacity} → {h.totalCapacity})
                </div>
                <div className="text-xs text-muted">{h.reason || 'Capacity update'}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
