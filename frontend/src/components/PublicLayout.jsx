import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../context/AuthContext';

export function PublicLayout() {
  const { isAuthenticated, role, demoMode, exitDemoMode } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const dashboardPath =
    role === 'workshop' ? '/workshop/dashboard' : role === 'admin' ? '/admin/dashboard' : '/customer/dashboard';

  return (
    <div>
      {demoMode && (
        <div className="demo-banner">
          <span>
            DEMO PREVIEW MODE: Displaying isolated sample data. Connect the backend API &amp; MongoDB for live operations.
          </span>
          <button type="button" onClick={exitDemoMode}>
            Exit Demo Mode
          </button>
        </div>
      )}

      <header className="public-header">
        <div className="public-header-inner">
          <Link to="/" aria-label="GearBeacon Home">
            <BrandLogo />
          </Link>

          <nav className="public-nav" aria-label="Primary navigation">
            <NavLink to="/" end>
              Home
            </NavLink>
            <a href="/#modules">Modules</a>
            <a href="/#vehicles">Vehicles</a>
            <a href="/#architecture">Architecture</a>
          </nav>

          <div className="public-header-actions">
            {isAuthenticated ? (
              <Link to={dashboardPath} className="btn btn-primary btn-sm">
                Open Portal
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-gold btn-sm">
                  Get Started
                </Link>
              </>
            )}
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="container" style={{ paddingBottom: '1rem' }}>
            <div className="flex-col gap-2">
              <Link to="/" className="btn btn-ghost btn-sm" onClick={() => setMenuOpen(false)}>
                Home
              </Link>
              <Link to="/login" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}>
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm" onClick={() => setMenuOpen(false)}>
                Create Account
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="public-footer">
        <div className="container flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo light size="sm" />
            <span className="text-xs">Multi-Vehicle Service Management Platform</span>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <Link to="/login">Customer Portal</Link>
            <Link to="/login?role=workshop">Workshop Partner Portal</Link>
            <Link to="/login?role=admin">Platform Admin</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
