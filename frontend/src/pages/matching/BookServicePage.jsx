import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sliders, Sparkles, MapPin, Crosshair } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { LoadingState } from '../../components/StateBlock';
import { useMatching } from '../../context/MatchingContext';
import { useToast } from '../../context/ToastContext';
import { customerService } from '../../services/customerService';
import { matchingService } from '../../services/matchingService';
import {
  VEHICLE_CATEGORIES,
  SERVICE_CATEGORIES,
  SERVICE_PREFERENCES,
  DEFAULT_MATCH_WEIGHTS,
} from '../../constants/enums';
import { getErrorMessage } from '../../utils/validation';

export function BookServicePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { searchCriteria, setSearchCriteria, setMatchResponse, setActiveRequestId } = useMatching();

  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadVehicles() {
      try {
        const res = await customerService.getVehicles();
        if (!active) return;
        const list = res.data || [];
        setVehicles(list);
        if (list[0] && !searchCriteria.vehicleId) {
          setSearchCriteria((prev) => ({
            ...prev,
            vehicleId: list[0]._id,
            vehicleCategory: list[0].category || prev.vehicleCategory,
            vehicleMake: list[0].make || '',
          }));
        }
      } catch {
        // allow manual category selection if vehicles fail or empty
      } finally {
        if (active) setLoading(false);
      }
    }
    loadVehicles();
    return () => {
      active = false;
    };
  }, [searchCriteria.vehicleId, setSearchCriteria]);

  const handleVehicleChange = (id) => {
    const v = vehicles.find((item) => item._id === id);
    setSearchCriteria((prev) => ({
      ...prev,
      vehicleId: id,
      vehicleCategory: v?.category || prev.vehicleCategory,
      vehicleMake: v?.make || '',
    }));
  };

  const toggleServiceCat = (cat) => {
    setSearchCriteria((prev) => {
      const exists = prev.requestedServiceCategories.includes(cat);
      const next = exists
        ? prev.requestedServiceCategories.filter((c) => c !== cat)
        : [...prev.requestedServiceCategories, cat];
      return { ...prev, requestedServiceCategories: next.length ? next : [cat] };
    });
  };

  const updateWeight = (key, val) => {
    setSearchCriteria((prev) => ({
      ...prev,
      weights: { ...prev.weights, [key]: Number(val) },
    }));
  };

  const handleDetectLocation = () => {
    setLocationError('');
    if (!navigator?.geolocation) {
      const msg = 'Geolocation is not supported by your browser. Enter latitude and longitude manually.';
      setLocationError(msg);
      toast.error(msg);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lng = Number(pos.coords.longitude.toFixed(6));
        const lat = Number(pos.coords.latitude.toFixed(6));
        setSearchCriteria((p) => ({
          ...p,
          coordinates: [lng, lat],
          locationLabel: p.locationLabel || 'Current GPS Location',
        }));
        toast.success('Location coordinates updated from browser GPS.');
        setLocating(false);
      },
      (geoErr) => {
        const msg =
          geoErr.code === 1
            ? 'Location permission denied. Allow browser location access or enter coordinates manually.'
            : geoErr.code === 2
            ? 'Unable to determine current position. Enter coordinates manually.'
            : 'Location request timed out. Please try again or enter coordinates manually.';
        setLocationError(msg);
        toast.error(msg);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const [lng, lat] = searchCriteria.coordinates || [];
    if (
      lng === '' ||
      lat === '' ||
      Number.isNaN(Number(lng)) ||
      Number.isNaN(Number(lat)) ||
      Number(lat) < -90 ||
      Number(lat) > 90 ||
      Number(lng) < -180 ||
      Number(lng) > 180
    ) {
      toast.error('Please enter valid Latitude (-90 to 90) and Longitude (-180 to 180) coordinates.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...searchCriteria,
        coordinates: [Number(lng), Number(lat)],
        maxDistanceKm: Number(searchCriteria.maxDistanceKm || 25),
        maxBudget: searchCriteria.maxBudget ? Number(searchCriteria.maxBudget) : undefined,
      };
      const res = await matchingService.createMatchRequest(payload);
      setMatchResponse(res.data);
      setActiveRequestId(res.data?.request?._id || '');
      toast.success('Workshops matched! Review recommendations below.');
      navigate('/matching/results');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState message="Loading your vehicles..." />;

  return (
    <div>
      <PageHeader
        title="Book Vehicle Service"
        subtitle="Configure service requirements, pickup preference, and smart matching weights."
        breadcrumbs={[{ label: 'Matching', to: '/matching/results' }, { label: 'Book Service' }]}
      />

      <form onSubmit={handleSubmit} className="grid grid-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title">1. Vehicle &amp; Service Request</div>
          </div>
          <div className="card-body flex-col gap-4">
            {vehicles.length > 0 && (
              <div className="form-group">
                <label className="form-label">Select Your Vehicle</label>
                <select className="form-control" value={searchCriteria.vehicleId} onChange={(e) => handleVehicleChange(e.target.value)}>
                  <option value="">Manual category selection</option>
                  {vehicles.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.make} {v.model} ({v.registrationNumber})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Vehicle Category</label>
                <select
                  className="form-control"
                  value={searchCriteria.vehicleCategory}
                  onChange={(e) => setSearchCriteria((p) => ({ ...p, vehicleCategory: e.target.value }))}
                >
                  {VEHICLE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Preferred Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={searchCriteria.preferredDate}
                  onChange={(e) => setSearchCriteria((p) => ({ ...p, preferredDate: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Service Preference</label>
                <select
                  className="form-control"
                  value={searchCriteria.servicePreference}
                  onChange={(e) => setSearchCriteria((p) => ({ ...p, servicePreference: e.target.value }))}
                >
                  {SERVICE_PREFERENCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Max Budget (INR, optional)</label>
                <input
                  type="number"
                  min="0"
                  className="form-control"
                  value={searchCriteria.maxBudget}
                  onChange={(e) => setSearchCriteria((p) => ({ ...p, maxBudget: e.target.value }))}
                  placeholder="e.g. 6000"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Requested Service Categories</label>
              <div className="chip-group">
                {SERVICE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    className={`chip ${searchCriteria.requestedServiceCategories.includes(cat.value) ? 'selected' : ''}`}
                    onClick={() => toggleServiceCat(cat.value)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Issue / Notes</label>
              <textarea
                className="form-control"
                rows={2}
                value={searchCriteria.issueDescription}
                onChange={(e) => setSearchCriteria((p) => ({ ...p, issueDescription: e.target.value }))}
                placeholder="Describe any noise, warning lights, or special requests..."
              />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="flex items-center gap-2">
              <Sliders size={18} className="text-purple" />
              <div className="card-title">2. Location &amp; Matching Weights</div>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setSearchCriteria((p) => ({ ...p, weights: { ...DEFAULT_MATCH_WEIGHTS } }))}
            >
              Reset Defaults
            </button>
          </div>
          <div className="card-body flex-col gap-4">
            <div className="form-group">
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="form-label" style={{ marginBottom: 0 }}>
                  <MapPin size={14} style={{ display: 'inline', marginRight: 4 }} />
                  Customer Location Coordinates
                </label>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleDetectLocation}
                  disabled={locating}
                >
                  <Crosshair size={14} /> {locating ? 'Detecting...' : 'Use Current Location'}
                </button>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                    className="form-control"
                    value={searchCriteria.coordinates?.[1] ?? ''}
                    onChange={(e) => {
                      setLocationError('');
                      const val = e.target.value;
                      setSearchCriteria((p) => ({
                        ...p,
                        coordinates: [p.coordinates?.[0] ?? '', val === '' ? '' : Number(val)],
                      }));
                    }}
                    placeholder="e.g. 12.9352"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                    className="form-control"
                    value={searchCriteria.coordinates?.[0] ?? ''}
                    onChange={(e) => {
                      setLocationError('');
                      const val = e.target.value;
                      setSearchCriteria((p) => ({
                        ...p,
                        coordinates: [val === '' ? '' : Number(val), p.coordinates?.[1] ?? ''],
                      }));
                    }}
                    placeholder="e.g. 77.6245"
                    required
                  />
                </div>
              </div>
              <input
                className="form-control mt-2"
                value={searchCriteria.locationLabel || ''}
                onChange={(e) => setSearchCriteria((p) => ({ ...p, locationLabel: e.target.value }))}
                placeholder="Area / Landmark label (optional, e.g. Koramangala, Bengaluru)"
              />
              {locationError && <div className="form-error mt-1">{locationError}</div>}
            </div>

            <div className="form-group">
              <label className="form-label">Maximum Distance Radius ({searchCriteria.maxDistanceKm} km)</label>
              <input
                type="range"
                min="5"
                max="60"
                step="5"
                value={searchCriteria.maxDistanceKm}
                onChange={(e) => setSearchCriteria((p) => ({ ...p, maxDistanceKm: Number(e.target.value) }))}
                style={{ accentColor: 'var(--color-purple-700)', width: '100%' }}
              />
            </div>

            {[
              { key: 'distance', label: 'Distance Priority' },
              { key: 'price', label: 'Price Competitiveness' },
              { key: 'rating', label: 'Workshop Rating' },
              { key: 'availability', label: 'Slot Availability' },
              { key: 'compatibility', label: 'Vehicle Compatibility' },
            ].map((w) => (
              <div key={w.key} className="weight-slider">
                <span className="text-sm">{w.label}</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={searchCriteria.weights[w.key]}
                  onChange={(e) => updateWeight(w.key, e.target.value)}
                />
                <span className="text-xs font-mono font-semibold" style={{ textAlign: 'right' }}>
                  {Math.round((searchCriteria.weights[w.key] || 0) * 100)}%
                </span>
              </div>
            ))}

            <label className="flex items-center gap-2 text-sm mt-2" style={{ cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={searchCriteria.useAiRerank}
                onChange={(e) => setSearchCriteria((p) => ({ ...p, useAiRerank: e.target.checked }))}
              />
              <Sparkles size={15} className="text-gold" />
              <span>Request AI/ML re-ranking when available</span>
            </label>

            <button type="submit" className="btn btn-primary btn-lg btn-block mt-4" disabled={submitting}>
              {submitting && <span className="btn-spinner" />}
              <Search size={18} /> Find Best Matching Workshops
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
