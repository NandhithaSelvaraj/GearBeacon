import { useEffect, useState, useCallback } from 'react';
import { Save } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { overallAdminService } from '../../services/overallAdminService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/validation';

export function AdminProfilePage() {
  const { updateUser } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState({ fullName: '', email: '', phone: '', tier: '', permissions: [] });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await overallAdminService.getProfile();
      setProfile(res.data || {});
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const res = await overallAdminService.updateProfile({ fullName: profile.fullName, phone: profile.phone });
      updateUser(res.data);
      toast.success('Admin profile updated.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="Administrator Profile"
        subtitle="Manage your platform administrator details and inspect granted permissions."
        breadcrumbs={[{ label: 'Overall Admin', to: '/admin/dashboard' }, { label: 'Profile' }]}
        actions={<StatusBadge status={profile.tier || 'super_admin'} />}
      />

      <div className="grid grid-2">
        <div className="card">
          <div className="card-header"><div className="card-title">Account Details</div></div>
          <div className="card-body">
            <form onSubmit={handleSave} className="flex-col gap-3">
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input className="form-control" value={profile.fullName || ''} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-control" value={profile.email || ''} disabled />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="form-control" value={profile.phone || ''} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary mt-2">
                <Save size={15} /> Save Changes
              </button>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Granted Permissions</div></div>
          <div className="card-body flex flex-wrap gap-2">
            {(profile.permissions || []).map((perm) => (
              <span key={perm} className="badge badge-purple">{perm}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
