import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="container" style={{ padding: '5rem 1rem', textAlign: 'center' }}>
      <span className="badge badge-purple mb-3">404</span>
      <h1>Page Not Found</h1>
      <p className="text-sm text-muted mt-2">
        The requested GearBeacon route does not exist or has moved.
      </p>
      <div className="mt-6">
        <Link to="/" className="btn btn-primary">
          <ArrowLeft size={16} /> Return Home
        </Link>
      </div>
    </div>
  );
}
