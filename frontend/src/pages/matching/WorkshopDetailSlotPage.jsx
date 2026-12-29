import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, Clock, MapPin } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { useMatching } from '../../context/MatchingContext';
import { useToast } from '../../context/ToastContext';
import { matchingService } from '../../services/matchingService';
import { customerService } from '../../services/customerService';
import { SERVICE_PREFERENCES } from '../../constants/enums';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function WorkshopDetailSlotPage() {
  const { workshopId } = useParams();
  const toast = useToast();
  const { searchCriteria } = useMatching();

  const [workshop, setWorkshop] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState(searchCriteria.vehicleId || '');
  const [vehicles, setVehicles] = useState([]);
  const [slotCheck, setSlotCheck] = useState(null);
  const [servicePreference, setServicePreference] = useState(searchCriteria.servicePreference || 'walk_in');
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [wRes, sRes, vRes] = await Promise.all([
        matchingService.getWorkshopDetail(workshopId),
        matchingService.getWorkshopSlots(workshopId, { vehicleCategory: searchCriteria.vehicleCategory }),
        customerService.getVehicles().catch(() => ({ data: [] })),
      ]);
      const vList = Array.isArray(vRes.data) ? vRes.data : [];
      setVehicles(vList);
      if (!searchCriteria.vehicleId && vList.length > 0) {
        setSelectedVehicleId((prev) => prev || vList[0]._id);
      }
      const wRaw = wRes.data || {};
      const ws = wRaw.workshop && typeof wRaw.workshop === 'object' ? wRaw.workshop : wRaw;
      setWorkshop({
        ...ws,
        services: wRaw.services || ws.services || [],
        packages: wRaw.packages || ws.packages || [],
      });
      const today = new Date().toISOString().slice(0, 10);
      const rawSlots = Array.isArray(sRes.data) ? sRes.data : (sRes.data?.slots || []);
      setSlots(rawSlots.filter((s) => !s.date || s.date >= today));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [workshopId, searchCriteria.vehicleCategory]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSelectSlot = async (slot) => {
    setSelectedSlotId(slot._id);
    setSlotCheck(null);
    try {
      const res = await matchingService.checkSlotAvailability(slot._id);
      const d = res.data || {};
      setSlotCheck({
        ...d,
        available: d.available ?? d.isAvailable ?? false,
        remainingSlots: d.remainingSlots ?? d.slotRemaining ?? 0,
      });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleConfirmBooking = async () => {
    if (!selectedSlotId) {
      toast.error('Please select an available time slot.');
      return;
    }
    setSubmitting(true);
    try {
      // Recheck availability right before booking confirmation to prevent overbooking
      const recheck = await matchingService.checkSlotAvailability(selectedSlotId);
      const rd = recheck.data || {};
      const isAvail = rd.available ?? rd.isAvailable ?? false;
      if (!isAvail) {
        toast.error('This slot just filled up. Please choose another slot.');
        setSlotCheck({
          ...rd,
          available: false,
          remainingSlots: rd.remainingSlots ?? rd.slotRemaining ?? 0,
        });
        setSubmitting(false);
        return;
      }

      const effectiveVehicleId = selectedVehicleId || searchCriteria.vehicleId;
      if (!effectiveVehicleId) {
        toast.error('Please select a vehicle.');
        setSubmitting(false);
        return;
      }

      const slotObj = slots.find((s) => s._id === selectedSlotId);
      const res = await matchingService.createBooking({
        workshopId,
        slotId: selectedSlotId,
        vehicleId: effectiveVehicleId,
        serviceIds: searchCriteria.serviceIds?.length
          ? searchCriteria.serviceIds
          : (workshop.services?.[0]?._id ? [workshop.services[0]._id] : undefined),
        servicePreference,
        scheduledDate: slotObj?.date || searchCriteria.preferredDate,
        scheduledSlot: slotObj ? `${slotObj.startTime} - ${slotObj.endTime}` : undefined,
        issueDescription: searchCriteria.issueDescription,
      });
      setConfirmedBooking(res.data);
      toast.success(`Booking confirmed: ${res.data?.bookingCode}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState message="Loading workshop details and live slots..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!workshop) return <ErrorState message="Workshop not found." />;

  if (confirmedBooking) {
    return (
      <div>
        <PageHeader title="Booking Confirmed" subtitle="Your service slot has been reserved." />
        <div className="card" style={{ maxWidth: 640 }}>
          <div className="card-body flex-col gap-3">
            <div className="flex items-center gap-2 text-success">
              <CheckCircle2 size={24} />
              <h2 className="text-xl">Booking ID: {confirmedBooking.bookingCode}</h2>
            </div>
            <p className="text-sm text-muted">
              Workshop: <strong>{workshop.businessName}</strong> • Date: <strong>{formatDate(confirmedBooking.scheduledDate)}</strong> ({confirmedBooking.scheduledSlot})
            </p>
            {confirmedBooking.note && <div className="alert alert-warning text-xs">{confirmedBooking.note}</div>}
            <div className="flex gap-3 mt-3">
              <Link to="/customer/bookings" className="btn btn-primary btn-sm">View My Bookings</Link>
              <Link to="/customer/tracking" className="btn btn-outline btn-sm">Track Service</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={workshop.businessName}
        subtitle={`${workshop.address?.line1 || ''}, ${workshop.address?.city || ''}`}
        breadcrumbs={[
          { label: 'Discovery', to: '/matching/results' },
          { label: workshop.businessName },
        ]}
      />

      <div className="grid grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Workshop Overview &amp; Services</div>
              <div className="card-subtitle">Rating {workshop.ratingAverage ?? '—'} ★ ({workshop.ratingCount || 0} reviews)</div>
            </div>
            <StatusBadge status={workshop.approvalStatus} />
          </div>
          <div className="card-body flex-col gap-3 text-sm">
            <div className="flex items-center gap-2 text-muted">
              <MapPin size={15} /> {workshop.distanceKm ?? '—'} km away • Phone: {workshop.phone}
            </div>
            <div>
              <strong>Available Services:</strong>
              <div className="flex-col gap-2 mt-2">
                {(workshop.services || []).map((srv) => (
                  <div key={srv._id} className="flex items-center justify-between" style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--color-border)' }}>
                    <span>{srv.name}</span>
                    <strong>{formatCurrency(srv.basePrice)}</strong>
                  </div>
                ))}
              </div>
            </div>
            {(workshop.packages || []).length > 0 && (
              <div>
                <strong>Service Packages:</strong>
                {workshop.packages.map((pkg) => (
                  <div key={pkg._id} className="card mt-2" style={{ padding: '0.75rem', background: 'var(--color-gold-50)' }}>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{pkg.name}</span>
                      <span className="font-bold text-purple">{formatCurrency(pkg.packagePrice)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-purple" />
              <div className="card-title">Select Time Slot &amp; Confirm</div>
            </div>
          </div>
          <div className="card-body flex-col gap-4">
            {!searchCriteria.vehicleId && (
              <div className="form-group">
                <label className="form-label">Select Vehicle</label>
                <select
                  className="form-select"
                  value={selectedVehicleId}
                  onChange={(e) => setSelectedVehicleId(e.target.value)}
                >
                  <option value="">-- Choose a vehicle --</option>
                  {vehicles.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.make} {v.model} ({v.registrationNumber})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Service Mode Preference</label>
              <select className="form-control" value={servicePreference} onChange={(e) => setServicePreference(e.target.value)}>
                {SERVICE_PREFERENCES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>

            <div>
              <label className="form-label mb-2">Available Slots</label>
              <div className="slot-grid">
                {slots.map((slot) => {
                  const full = slot.bookedCount >= slot.maxCapacity || !slot.isActive;
                  const remaining = Math.max(0, slot.maxCapacity - slot.bookedCount);
                  return (
                    <button
                      key={slot._id}
                      type="button"
                      disabled={full}
                      className={`slot-tile ${selectedSlotId === slot._id ? 'selected' : ''}`}
                      onClick={() => handleSelectSlot(slot)}
                    >
                      <div className="font-semibold text-sm">{slot.startTime} – {slot.endTime}</div>
                      <div className="text-xs text-muted mt-1">{formatDate(slot.date)}</div>
                      <div className="text-xs mt-1">{full ? 'Full' : `${remaining} left`}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {slotCheck && (
              <div className={`alert ${slotCheck.available ? 'alert-success' : 'alert-danger'} text-sm`}>
                <ShieldCheck size={16} />
                <span>
                  {slotCheck.available
                    ? `Verified available (${slotCheck.remainingSlots} slot(s) remaining)`
                    : 'Slot is no longer available'}
                </span>
              </div>
            )}

            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              disabled={!selectedSlotId || submitting || (slotCheck && !slotCheck.available)}
              onClick={handleConfirmBooking}
            >
              {submitting && <span className="btn-spinner" />}
              Recheck &amp; Confirm Booking
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
