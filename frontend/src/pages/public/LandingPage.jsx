import { Link } from 'react-router-dom';
import {
  Car,
  Bike,
  Truck,
  Zap,
  Sparkles,
  CalendarCheck,
  ShieldCheck,
  Wrench,
  BarChart3,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

const MODULES = [
  {
    title: 'Customer Portal',
    desc: 'Manage multiple vehicles, book services, track progress, request roadside assistance, manage insurance & warranties, and request resale evaluations.',
    icon: Car,
    to: '/login?role=customer',
  },
  {
    title: 'Smart Workshop Matching',
    desc: 'Discover nearby compatible workshops scored on distance, pricing, ratings, and real-time slot availability with side-by-side comparison.',
    icon: Sparkles,
    to: '/login?role=customer',
  },
  {
    title: 'Workshop Admin',
    desc: 'Manage vehicle-wise bay capacity, service catalogs, bookings, mechanic assignments, resale inspections, and operational analytics.',
    icon: Wrench,
    to: '/login?role=workshop',
  },
  {
    title: 'Overall Admin',
    desc: 'Approve workshop registrations, oversee customers and vehicles, resolve feedback and complaints, and generate platform-wide reports.',
    icon: BarChart3,
    to: '/login?role=admin',
  },
];

const VEHICLE_TYPES = [
  { title: 'Two-Wheelers', desc: 'Motorcycles, scooters, and commuter bikes with specialized bay support.', icon: Bike },
  { title: 'Cars & SUVs', desc: 'Periodic maintenance, diagnostics, AC, brakes, and detailing.', icon: Car },
  { title: 'Commercial Vehicles', desc: 'Fleet-grade servicing, heavy-duty inspections, and turnaround tracking.', icon: Truck },
  { title: 'Electric Vehicles (EV)', desc: 'High-voltage battery diagnostics, thermal checks, and certified EV bays.', icon: Zap },
];

export function LandingPage() {
  return (
    <div>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <div className="hero-pill">
              <ShieldCheck size={15} /> Multi-Vehicle Service Management Platform
            </div>
            <h1>
              Intelligent Care for <span>Every Vehicle</span> You Own.
            </h1>
            <p className="mt-4">
              GearBeacon connects vehicle owners with verified workshops through transparent matching,
              real-time slot verification, end-to-end service tracking, and unified fleet administration.
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <Link to="/register" className="btn btn-gold btn-lg">
                Create Account <ArrowRight size={18} />
              </Link>
              <Link to="/login" className="btn btn-outline btn-lg" style={{ color: '#000', borderColor: 'rgba(0,0,0,0.2)' }}>
                Sign In to Portal
              </Link>
            </div>
          </div>

          <div className="hero-card">
            <h3 className="text-lg" style={{ color: '#fff' }}>Unified Platform Workflow</h3>
            <p className="text-sm mt-1" style={{ color: 'var(--color-purple-200)' }}>
              Four connected modules operating on shared REST APIs and real-time slot capacity.
            </p>
            <div className="flex-col gap-3 mt-4">
              {[
                'Multi-vehicle garage: 2W, Cars, Commercial & EVs',
                'Configurable matching weights & slot recheck',
                'Walk-in, Pickup & Drop, and Doorstep service',
                'Insurance, Warranties, Claims & Resale inspections',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 text-sm">
                  <CheckCircle2 size={17} style={{ color: 'var(--color-gold-400)', flexShrink: 0 }} />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-heading">
            <h2>Precision Workshop &amp; Diagnostics</h2>
            <p>Verified service bays equipped for routine maintenance, EV diagnostics, and full inspections.</p>
          </div>
          <div className="grid grid-3">
            {[
              {
                src: '/images/service-bay.jpg',
                alt: 'Modern vehicle service bay with hydraulic lift',
                title: 'Full-Service Bays',
                desc: 'Hydraulic lifts and OEM-grade tooling for cars, SUVs, and commercial fleets.',
              },
              {
                src: '/images/ev-diagnostics.jpg',
                alt: 'Electric vehicle battery and thermal diagnostics',
                title: 'EV & Hybrid Diagnostics',
                desc: 'High-voltage battery health, thermal checks, and certified EV service.',
              },
              {
                src: '/images/mechanic-inspection.jpg',
                alt: 'Certified mechanic performing digital vehicle inspection',
                title: 'Digital Inspections',
                desc: 'Transparent multi-point inspections with real-time status updates.',
              },
            ].map((img) => (
              <div key={img.title} className="card card-hover" style={{ overflow: 'hidden' }}>
                <img
                  src={img.src}
                  alt={img.alt}
                  style={{ width: '100%', height: 190, objectFit: 'cover', display: 'block' }}
                />
                <div className="card-body">
                  <h3>{img.title}</h3>
                  <p className="text-sm text-muted mt-1">{img.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="modules" className="landing-section">
        <div className="container">
          <div className="section-heading">
            <h2>Four Integrated Application Modules</h2>
            <p>Dedicated portals with role-isolated access for customers, workshops, and platform administrators.</p>
          </div>
          <div className="grid grid-4">
            {MODULES.map((m) => {
              const Icon = m.icon;
              return (
                <div key={m.title} className="card card-hover">
                  <div className="card-body flex-col gap-3">
                    <div className="stat-icon">
                      <Icon size={20} />
                    </div>
                    <h3>{m.title}</h3>
                    <p className="text-sm text-muted" style={{ flex: 1 }}>{m.desc}</p>
                    <Link to={m.to} className="text-sm font-semibold flex items-center gap-1">
                      Open Portal <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="vehicles" className="landing-section" style={{ background: 'var(--color-white)' }}>
        <div className="container">
          <div className="section-heading">
            <h2>Every Vehicle Category Supported</h2>
            <p>Workshop capacity, service catalogs, and matching rules adapt to each vehicle category.</p>
          </div>
          <div className="grid grid-4">
            {VEHICLE_TYPES.map((v) => {
              const Icon = v.icon;
              return (
                <div key={v.title} className="card">
                  <div className="card-body flex-col gap-2">
                    <div className="stat-icon gold">
                      <Icon size={20} />
                    </div>
                    <h3 className="mt-2">{v.title}</h3>
                    <p className="text-sm text-muted">{v.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="architecture" className="landing-section">
        <div className="container">
          <div className="card" style={{ borderColor: 'var(--color-purple-200)' }}>
            <div className="card-body flex flex-wrap items-center justify-between gap-5">
              <div>
                <span className="badge badge-gold mb-2">Ready for Live API &amp; Demo Inspection</span>
                <h2>Start Managing Your Vehicles or Workshop Today</h2>
                <p className="text-sm text-muted mt-1">
                  Sign in with your GearBeacon account or use Demo Preview Mode to explore all four modules.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link to="/register" className="btn btn-primary">
                  <CalendarCheck size={17} /> Register Now
                </Link>
                <Link to="/login" className="btn btn-outline">
                  Sign In
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
