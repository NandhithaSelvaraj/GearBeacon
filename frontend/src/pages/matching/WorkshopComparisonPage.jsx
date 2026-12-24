import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateBlock';
import { useMatching } from '../../context/MatchingContext';
import { matchingService } from '../../services/matchingService';
import { SERVICE_PREFERENCES, VEHICLE_CATEGORIES, labelFor } from '../../constants/enums';
import { formatCurrency } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function WorkshopComparisonPage() {
  const { compareIds, setCompareIds, matchResponse } = useMatching();
  const [workshops, setWorkshops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      const ids = compareIds.length
        ? compareIds
        : (matchResponse?.matches || []).slice(0, 3).map((m) => m._id);

      if (!ids.length) {
        setWorkshops([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');
      try {
        const res = await matchingService.compareWorkshops({ workshopIds: ids });
        if (active) setWorkshops(res.data?.workshops || []);
      } catch (err) {
        if (active) setError(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [compareIds, matchResponse]);

  return (
    <div>
      <PageHeader
        title="Workshop Comparison"
        subtitle="Compare pricing, distance, ratings, capacity, and supported service modes side-by-side."
        breadcrumbs={[{ label: 'Matching', to: '/matching/results' }, { label: 'Compare Workshops' }]}
        actions={
          <div className="flex gap-2">
            {compareIds.length > 0 && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setCompareIds([])}>
                <Trash2 size={14} /> Clear Selection
              </button>
            )}
            <Link to="/matching/results" className="btn btn-primary btn-sm">Back to Results</Link>
          </div>
        }
      />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} />
      ) : workshops.length === 0 ? (
        <EmptyState
          title="No workshops selected for comparison"
          description="Select 2 to 5 workshops from Discovery Results to compare them side-by-side."
          action={<Link to="/matching/results" className="btn btn-primary btn-sm">Discover Workshops</Link>}
        />
      ) : (
        <div className="card">
          <div className="table-wrapper">
            <table className="data-table compare-table">
              <thead>
                <tr>
                  <th>Attribute</th>
                  {workshops.map((w) => (
                    <th key={w._id}>{w.businessName}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Rating</strong></td>
                  {workshops.map((w) => <td key={w._id}>{w.ratingAverage ?? '—'} ★ ({w.ratingCount || 0})</td>)}
                </tr>
                <tr>
                  <td><strong>Distance</strong></td>
                  {workshops.map((w) => <td key={w._id}>{w.distanceKm ?? '—'} km</td>)}
                </tr>
                <tr>
                  <td><strong>Estimated Base Price</strong></td>
                  {workshops.map((w) => <td key={w._id}><strong className="text-purple">{formatCurrency(w.estimatedPrice)}</strong></td>)}
                </tr>
                <tr>
                  <td><strong>Remaining Capacity</strong></td>
                  {workshops.map((w) => <td key={w._id}>{w.remainingCapacity ?? '—'} slots</td>)}
                </tr>
                <tr>
                  <td><strong>Pickup / Doorstep Fee</strong></td>
                  {workshops.map((w) => (
                    <td key={w._id}>
                      Pickup: {formatCurrency(w.pickupCharge || 0)} • Doorstep: {formatCurrency(w.doorstepCharge || 0)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Supported Vehicles</strong></td>
                  {workshops.map((w) => (
                    <td key={w._id}>{(w.supportedVehicleCategories || []).map((c) => labelFor(VEHICLE_CATEGORIES, c)).join(', ')}</td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Service Modes</strong></td>
                  {workshops.map((w) => (
                    <td key={w._id}>{(w.serviceModes || []).map((m) => labelFor(SERVICE_PREFERENCES, m)).join(', ')}</td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Roadside &amp; Resale</strong></td>
                  {workshops.map((w) => (
                    <td key={w._id}>
                      Roadside: {w.supportsRoadsideAssistance ? 'Yes' : 'No'} • Resale: {w.supportsResaleInspection ? 'Yes' : 'No'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Action</strong></td>
                  {workshops.map((w) => (
                    <td key={w._id}>
                      <Link to={`/matching/workshops/${w._id}`} className="btn btn-primary btn-sm">
                        <CalendarCheck size={14} /> Book Slot
                      </Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
