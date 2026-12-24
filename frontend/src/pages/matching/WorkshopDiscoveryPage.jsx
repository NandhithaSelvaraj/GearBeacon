import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { GitCompare, MapPin, Star, CalendarCheck, RefreshCw } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateBlock';
import { useMatching } from '../../context/MatchingContext';
import { matchingService } from '../../services/matchingService';
import { SERVICE_PREFERENCES, labelFor } from '../../constants/enums';
import { formatCurrency } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function WorkshopDiscoveryPage() {
  const {
    searchCriteria,
    matchResponse,
    setMatchResponse,
    activeRequestId,
    compareIds,
    toggleCompareId,
  } = useMatching();

  const [loading, setLoading] = useState(!matchResponse);
  const [error, setError] = useState('');
  const [alternatives, setAlternatives] = useState([]);

  const runDiscovery = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await matchingService.discoverWorkshops(searchCriteria);
      setMatchResponse(res.data);
      setAlternatives(res.data?.alternatives || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [searchCriteria, setMatchResponse]);

  useEffect(() => {
    if (!matchResponse) {
      runDiscovery();
    } else {
      setAlternatives(matchResponse.alternatives || []);
    }
  }, [matchResponse, runDiscovery]);

  const loadAlternatives = async () => {
    if (!activeRequestId) {
      runDiscovery();
      return;
    }
    try {
      const res = await matchingService.getAlternatives(activeRequestId, { limit: 4 });
      setAlternatives(res.data?.alternatives || []);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const matches = matchResponse?.matches || [];

  return (
    <div>
      <PageHeader
        title="Workshop Discovery & Smart Matching"
        subtitle="Ranked workshops based on your vehicle, service categories, distance, pricing, and capacity."
        breadcrumbs={[{ label: 'Matching', to: '/matching/book' }, { label: 'Discovery Results' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/matching/book" className="btn btn-outline btn-sm">Adjust Filters</Link>
            <Link to="/matching/compare" className="btn btn-gold btn-sm">
              <GitCompare size={15} /> Compare ({compareIds.length})
            </Link>
            <button type="button" className="btn btn-primary btn-sm" onClick={runDiscovery}>
              <RefreshCw size={15} /> Re-run Match
            </button>
          </div>
        }
      />

      {matchResponse?.aiRankingReason && (
        <div className="alert alert-purple mb-4 text-sm">
          <span>
            <strong>Ranking Source:</strong> {matchResponse.rankingSource || 'rule_based_backend'} — {matchResponse.aiRankingReason}
          </span>
        </div>
      )}

      {loading ? (
        <LoadingState message="Scoring compatible workshops..." />
      ) : error ? (
        <ErrorState message={error} onRetry={runDiscovery} />
      ) : matches.length === 0 ? (
        <EmptyState
          title="No matching workshops found"
          description="Try increasing your maximum distance radius or changing service preferences."
          action={<Link to="/matching/book" className="btn btn-primary btn-sm">Modify Search</Link>}
        />
      ) : (
        <>
          <div className="flex-col gap-4">
            {matches.map((w, index) => {
              const isCompared = compareIds.includes(w._id);
              const b = w.scoreBreakdown || {};
              return (
                <div key={w._id} className={`match-card ${isCompared ? 'selected' : ''}`}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div style={{ flex: 1, minWidth: 260 }}>
                      <div className="flex flex-wrap items-center gap-2">
                        {index === 0 && <span className="badge badge-gold">Top Match</span>}
                        <h3 className="text-lg">{w.businessName}</h3>
                        <StatusBadge status={w.approvalStatus} />
                      </div>
                      <div className="flex flex-wrap gap-4 text-xs text-muted mt-2">
                        <span className="flex items-center gap-1"><MapPin size={13} /> {w.distanceKm ?? '—'} km • {w.address?.city}</span>
                        <span className="flex items-center gap-1"><Star size={13} className="text-gold" /> {w.ratingAverage ?? '—'} ({w.ratingCount || 0} reviews)</span>
                        <span>Remaining Capacity: <strong>{w.remainingCapacity ?? '—'}</strong></span>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-3">
                        {(w.serviceModes || []).map((m) => (
                          <span key={m} className="badge badge-neutral">{labelFor(SERVICE_PREFERENCES, m)}</span>
                        ))}
                      </div>
                      {Object.keys(b).length > 0 && (
                        <div className="flex flex-wrap gap-3 mt-3 text-xs text-muted">
                          <span>Distance: <strong>{b.distance}</strong></span>
                          <span>Price: <strong>{b.price}</strong></span>
                          <span>Rating: <strong>{b.rating}</strong></span>
                          <span>Availability: <strong>{b.availability}</strong></span>
                          <span>Compatibility: <strong>{b.compatibility}</strong></span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-4">
                      <div style={{ textAlign: 'right' }}>
                        <div className="text-xs text-muted">Est. Service</div>
                        <div className="text-xl font-bold text-purple">{formatCurrency(w.estimatedPrice)}</div>
                      </div>
                      <div className="score-badge">
                        <span className="num">{w.matchScore ?? '—'}</span>
                        <span className="lbl">Match</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 mt-4" style={{ borderTop: '1px solid var(--color-border)', paddingTop: '0.85rem' }}>
                    <label className="flex items-center gap-2 text-sm" style={{ cursor: 'pointer' }}>
                      <input type="checkbox" checked={isCompared} onChange={() => toggleCompareId(w._id)} />
                      <span>Add to Compare (max 5)</span>
                    </label>
                    <Link to={`/matching/workshops/${w._id}`} className="btn btn-primary btn-sm">
                      <CalendarCheck size={15} /> View Slots &amp; Book
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {alternatives.length > 0 && (
            <div className="card mt-6">
              <div className="card-header">
                <div>
                  <div className="card-title">Alternative Workshop Recommendations</div>
                  <div className="card-subtitle">Backup options if your primary slot fills up</div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={loadAlternatives}>Refresh Alternatives</button>
              </div>
              <div className="card-body grid grid-3">
                {alternatives.map((alt) => (
                  <div key={alt._id} className="card" style={{ padding: '0.9rem' }}>
                    <div className="font-semibold text-sm">{alt.businessName}</div>
                    <div className="text-xs text-muted mt-1">{alt.distanceKm} km • Score {alt.matchScore}</div>
                    <div className="flex items-center justify-between mt-3">
                      <strong className="text-purple">{formatCurrency(alt.estimatedPrice)}</strong>
                      <Link to={`/matching/workshops/${alt._id}`} className="btn btn-outline btn-sm">Select</Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
