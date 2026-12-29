import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  Menu,
  X,
  Bell,
  LogOut,
  LayoutDashboard,
  Car,
  Wrench,
  CalendarCheck,
  MapPin,
  History,
  Shield,
  BadgeCheck,
  FileWarning,
  TrendingUp,
  Bot,
  User,
  Search,
  GitCompare,
  BarChart3,
  Gauge,
  Users,
  Settings,
  Building2,
  Layers,
  MessageSquareWarning,
  FileSpreadsheet,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../utils/formatters';
import { customerService } from '../services/customerService';
import { workshopAdminService } from '../services/workshopAdminService';
import { overallAdminService } from '../services/overallAdminService';

const PORTAL_NAV = {
  customer: {
    label: 'Customer Portal',
    notifPath: '/customer/notifications',
    sections: [
      {
        title: 'Overview',
        items: [
          { to: '/customer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/customer/vehicles', label: 'My Vehicles', icon: Car },
        ],
      },
      {
        title: 'Matching & Booking',
        items: [
          { to: '/matching/book', label: 'Book Service', icon: Wrench },
          { to: '/matching/results', label: 'Workshop Discovery', icon: Search },
          { to: '/matching/compare', label: 'Compare Workshops', icon: GitCompare },
          { to: '/matching/history', label: 'Matching & Analytics', icon: BarChart3 },
        ],
      },
      {
        title: 'Active Services',
        items: [
          { to: '/customer/bookings', label: 'My Bookings', icon: CalendarCheck },
          { to: '/customer/tracking', label: 'Live Tracking', icon: MapPin },
          { to: '/customer/roadside', label: 'Roadside Assistance', icon: FileWarning },
          { to: '/customer/history', label: 'Service History', icon: History },
        ],
      },
      {
        title: 'Coverage & Value',
        items: [
          { to: '/customer/insurance', label: 'Insurance', icon: Shield },
          { to: '/customer/warranty', label: 'Warranty', icon: BadgeCheck },
          { to: '/customer/claims', label: 'Insurance Claims', icon: FileWarning },
          { to: '/customer/resale', label: 'Resale Evaluation', icon: TrendingUp },
        ],
      },
      {
        title: 'Support & Account',
        items: [
          { to: '/customer/chatbot', label: 'Support Chatbot', icon: Bot },
          { to: '/customer/notifications', label: 'Notifications', icon: Bell },
          { to: '/customer/profile', label: 'Profile & Payments', icon: User },
        ],
      },
    ],
  },
  workshop: {
    label: 'Workshop Admin',
    notifPath: '/workshop/notifications',
    sections: [
      {
        title: 'Operations',
        items: [
          { to: '/workshop/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/workshop/bookings', label: 'Bookings & Jobs', icon: CalendarCheck },
          { to: '/workshop/capacity', label: 'Capacity & Slots', icon: Gauge },
          { to: '/workshop/services', label: 'Services & Packages', icon: Wrench },
          { to: '/workshop/mechanics', label: 'Mechanics', icon: Users },
        ],
      },
      {
        title: 'Inspections & Insights',
        items: [
          { to: '/workshop/resale', label: 'Resale Inspections', icon: TrendingUp },
          { to: '/workshop/customers', label: 'Customer Details', icon: User },
          { to: '/workshop/reports', label: 'Reports & Analytics', icon: BarChart3 },
        ],
      },
      {
        title: 'Account',
        items: [
          { to: '/workshop/notifications', label: 'Notifications', icon: Bell },
          { to: '/workshop/profile', label: 'Profile & Settings', icon: Settings },
        ],
      },
    ],
  },
  admin: {
    label: 'Overall Admin',
    notifPath: '/admin/notifications',
    sections: [
      {
        title: 'Platform Control',
        items: [
          { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/admin/users', label: 'User Management', icon: Users },
          { to: '/admin/workshops', label: 'Workshop Management', icon: Building2 },
          { to: '/admin/vehicles', label: 'Vehicle Management', icon: Car },
          { to: '/admin/services', label: 'Service Categories', icon: Layers },
        ],
      },
      {
        title: 'Monitoring & Governance',
        items: [
          { to: '/admin/bookings', label: 'Booking Management', icon: CalendarCheck },
          { to: '/admin/feedback', label: 'Feedback & Complaints', icon: MessageSquareWarning },
          { to: '/admin/reports', label: 'Platform Reports', icon: FileSpreadsheet },
        ],
      },
      {
        title: 'System',
        items: [
          { to: '/admin/notifications', label: 'Notifications', icon: Bell },
          { to: '/admin/profile', label: 'Admin Profile', icon: User },
        ],
      },
    ],
  },
};

export function PortalLayout({ portalRole = 'customer' }) {
  const { user, demoMode, exitDemoMode, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const config = PORTAL_NAV[portalRole] || PORTAL_NAV.customer;
  const displayName = user?.fullName || user?.businessName || user?.ownerName || 'GearBeacon User';

  useEffect(() => {
    let active = true;
    async function loadUnread() {
      try {
        const fn =
          portalRole === 'workshop'
            ? workshopAdminService.getNotifications
            : portalRole === 'admin'
            ? overallAdminService.getNotifications
            : customerService.getNotifications;
        const res = await fn({ limit: 10 });
        if (!active) return;
        const count =
          res.meta?.unreadCount ??
          (Array.isArray(res.data) ? res.data.filter((n) => !n.isRead).length : 0);
        setUnreadCount(count);
      } catch {
        // ignore silent badge failure
      }
    }
    loadUnread();
    return () => {
      active = false;
    };
  }, [portalRole]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div>
      {demoMode && (
        <div className="demo-banner">
          <span>
            DEMO PREVIEW MODE: Viewing isolated sample data ({config.label}). Live API &amp; MongoDB calls are paused.
          </span>
          <button type="button" onClick={exitDemoMode}>
            Exit Demo Mode
          </button>
        </div>
      )}

      <div className="portal-shell">
        {sidebarOpen && (
          <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
        )}

        <aside className={`portal-sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Portal navigation">
          <div className="sidebar-header">
            <div>
              <Link to="/" onClick={() => setSidebarOpen(false)}>
                <BrandLogo light size="sm" />
              </Link>
              <div className="mt-2">
                <span className="sidebar-portal-tag">{config.label}</span>
              </div>
            </div>
            <button
              type="button"
              className="sidebar-close-btn"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="sidebar-nav">
            {config.sections.map((section) => (
              <div key={section.title}>
                <div className="sidebar-section-label">{section.title}</div>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                      onClick={() => setSidebarOpen(false)}
                    >
                      <Icon size={17} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="sidebar-footer">
            <div className="sidebar-user-card">
              <div className="sidebar-avatar">{getInitials(displayName)}</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="text-sm font-semibold truncate">{displayName}</div>
                <div className="text-xs truncate" style={{ color: 'var(--color-purple-200)' }}>
                  {user?.email || ''}
                </div>
              </div>
            </div>
            <button type="button" className="btn btn-outline btn-sm btn-block mt-3" onClick={handleLogout} style={{ color: '#000000', backgroundColor: '#ffffff', borderColor: 'rgba(0,0,0,0.2)' }}>
              <LogOut size={15} /> <span>Sign Out</span>
            </button>
          </div>
        </aside>

        <div className="portal-main">
          <header className="portal-topbar">
            <div className="portal-topbar-left">
              <button
                type="button"
                className="sidebar-toggle-btn"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation"
              >
                <Menu size={20} />
              </button>
              <span className="text-sm font-semibold text-purple">{config.label}</span>
            </div>

            <div className="portal-topbar-right">
              <Link
                to={config.notifPath}
                className="btn btn-ghost btn-icon"
                aria-label="Notifications"
                style={{ position: 'relative' }}
              >
                <Bell size={19} />
                {unreadCount > 0 && <span className="notif-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
              </Link>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
                <LogOut size={15} /> Logout
              </button>
            </div>
          </header>

          <main className="portal-content fade-in">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
