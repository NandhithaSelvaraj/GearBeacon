import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from './StateBlock';

const ROLE_HOME = {
  customer: '/customer/dashboard',
  workshop: '/workshop/dashboard',
  admin: '/admin/dashboard',
};

export function ProtectedRoute({ allowedRoles = [], children }) {
  const { isAuthenticated, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container" style={{ paddingTop: '4rem' }}>
        <LoadingState message="Verifying your GearBeacon session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return <Navigate to={ROLE_HOME[role] || '/login'} replace />;
  }

  return children;
}

export function GuestOnlyRoute({ children }) {
  const { isAuthenticated, role, loading } = useAuth();
  if (loading) {
    return (
      <div className="container" style={{ paddingTop: '4rem' }}>
        <LoadingState message="Loading..." />
      </div>
    );
  }
  if (isAuthenticated && role) {
    return <Navigate to={ROLE_HOME[role] || '/'} replace />;
  }
  return children;
}
