import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Car, CalendarCheck, Shield, Wrench, MapPin, AlertTriangle, ArrowRight } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { useAuth } from '../../context/AuthContext';
import { BOOKING_STATUS } from '../../constants/enums';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/validation';

export function CustomerDashboardPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState({
    vehicles: [],
    bookings: [],
    insurance: [],
    roadside: [],
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [vRes, bRes, iRes, rRes] = await Promise.all([
        customerService.getVehicles(),
        customerService.getBookings({ limit: 10 }),
        customerService.getInsurance(),
        customerService.getRoadside(),
      ]);
      setSummary({
        vehicles: vRes.data || [],
        bookings: bRes.data || [],
        insurance: iRes.data || [],
        roadside: rRes.data || [],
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

  if (loading) return <LoadingState message="Loading your customer dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const activeBookings = summary.bookings.filter((b) => !['completed', 'cancelled', 'rejected'].includes(b.status));
  const activeRoadside = summary.roadside.filter((r) => !['resolved', 'cancelled'].includes(r.status));

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user?.fullName || 'Customer'}`}
        subtitle="Overview of your registered vehicles, active service bookings, and coverage status."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/customer/roadside" className="btn btn-danger btn-sm">
              <AlertTriangle size={15} /> Roadside SOS
            </Link>
            <Link to="/matching/book" className="btn btn-primary btn-sm">
              <Wrench size={15} /> Book Service
            </Link>
          </div>
        }
      />

      <div className="grid grid-4 mb-6">
        <StatCard label="My Vehicles" value={summary.vehicles.length} meta="Registered in garage" icon={Car} accent="purple" />
        <StatCard label="Active Bookings" value={activeBookings.length} meta={`${summary.bookings.length} total`} icon={CalendarCheck} accent="gold" iconVariant="gold" />
        <StatCard label="Active Policies" value={summary.insurance.length} meta="Insurance coverage" icon={Shield} accent="success" iconVariant="success" />
        <StatCard label="Roadside Requests" value={activeRoadside.length} meta="Open dispatches" icon={MapPin} accent="info" iconVariant="info" />
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Active Service Bookings</div>
              <div className="card-subtitle">Track progress or view booking details</div>
            </div>
            <Link to="/customer/bookings" className="btn btn-ghost btn-sm">
              View All <ArrowRight size={14} />
            </Link>
          </div>
          <div className="card-body">
            {activeBookings.length === 0 ? (
              <EmptyState
                title="No active bookings"
                description="Schedule a periodic service or diagnostic check via Smart Workshop Matching."
                action={<Link to="/matching/book" className="btn btn-primary btn-sm">Book Service</Link>}
              />
            ) : (
              <div className="flex-col gap-3">
                {activeBookings.slice(0, 4).map((b) => (
                  <div key={b._id} className="card" style={{ padding: '0.85rem 1rem' }}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm">{b.bookingCode} • {b.workshop?.businessName || 'Workshop'}</div>
                        <div className="text-xs text-muted">
                          {b.vehicle ? `${b.vehicle.make} ${b.vehicle.model} (${b.vehicle.registrationNumber})` : 'Vehicle'} • {formatDate(b.scheduledDate)}
                        </div>
                      </div>
                      <StatusBadge status={b.status} list={BOOKING_STATUS} />
                    </div>
                    <div className="progress progress-sm mt-3">
                      <div className="progress-fill" style={{ width: `${b.progressPercent ?? 15}%` }} />
                    </div>
                    <div className="flex items-center justify-between mt-2 text-xs text-muted">
                      <span>{b.stageNote || 'Scheduled'}</span>
                      <Link to={`/customer/tracking/${b._id}`} className="font-semibold">
                        Track <ArrowRight size={12} style={{ display: 'inline' }} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">My Garage</div>
              <div className="card-subtitle">Two-wheelers, cars, commercial &amp; EVs</div>
            </div>
            <Link to="/customer/vehicles" className="btn btn-ghost btn-sm">
              Manage <ArrowRight size={14} />
            </Link>
          </div>
          <div className="card-body">
            {summary.vehicles.length === 0 ? (
              <EmptyState
                title="No vehicles added"
                description="Add your first vehicle to unlock smart workshop matching and service history."
                action={<Link to="/customer/vehicles" className="btn btn-primary btn-sm">Add Vehicle</Link>}
              />
            ) : (
              <div className="flex-col gap-3">
                {summary.vehicles.slice(0, 4).map((v) => (
                  <div key={v._id} className="card" style={{ padding: '0.85rem 1rem' }}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm">{v.make} {v.model} {v.variant || ''}</div>
                        <div className="text-xs text-muted">
                          {v.registrationNumber} • {v.year} • {Number(v.odometerKm || 0).toLocaleString()} km
                        </div>
                      </div>
                      <StatusBadge status={v.category} variant="purple" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {summary.insurance.length > 0 && (
        <div className="card mt-6">
          <div className="card-header">
            <div className="card-title">Insurance &amp; Renewal Snapshot</div>
            <Link to="/customer/insurance" className="btn btn-outline btn-sm">Manage Policies</Link>
          </div>
          <div className="card-body">
            <div className="grid grid-3">
              {summary.insurance.slice(0, 3).map((pol) => (
                <div key={pol._id} className="card" style={{ padding: '0.9rem 1rem' }}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">{pol.providerName}</span>
                    <StatusBadge status={pol.status || 'active'} />
                  </div>
                  <div className="text-xs text-muted mt-1">Policy: {pol.policyNumber}</div>
                  <div className="text-xs text-muted mt-1">
                    Expires: {formatDate(pol.expiryDate)} • IDV: {formatCurrency(pol.insuredDeclaredValue)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
