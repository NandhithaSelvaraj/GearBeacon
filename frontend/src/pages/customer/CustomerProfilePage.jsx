import { useEffect, useState, useCallback } from 'react';
import { Save, MessageSquarePlus, KeyRound, MapPin, Plus, Pencil, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { LoadingState, ErrorState } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { authService } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { SERVICE_PREFERENCES } from '../../constants/enums';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { getErrorMessage, validatePasswordMessage } from '../../utils/validation';

export function CustomerProfilePage() {
  const { updateUser } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [payments, setPayments] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);

  const [profile, setProfile] = useState({
    fullName: '',
    phone: '',
    preferredServiceMode: 'walk_in',
    email: '',
    addresses: [],
  });

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwSaving, setPwSaving] = useState(false);

  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [editingAddrIdx, setEditingAddrIdx] = useState(null);
  const [addrForm, setAddrForm] = useState({ label: 'Home', line1: '', city: '', state: '', postalCode: '' });
  const [addrSaving, setAddrSaving] = useState(false);

  const [fbForm, setFbForm] = useState({
    type: 'feedback',
    rating: 5,
    subject: '',
    message: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, payRes, fbRes] = await Promise.all([
        customerService.getProfile(),
        customerService.getPayments(),
        customerService.getFeedback(),
      ]);
      const p = pRes.data || {};
      setProfile({
        fullName: p.fullName || '',
        phone: p.phone || '',
        preferredServiceMode: p.preferredServiceMode || 'walk_in',
        email: p.email || '',
        addresses: Array.isArray(p.addresses) ? p.addresses : [],
      });
      setPayments(payRes.data || []);
      setFeedbackList(fbRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await customerService.updateProfile({
        fullName: profile.fullName,
        phone: profile.phone,
        preferredServiceMode: profile.preferredServiceMode,
      });
      updateUser(res.data);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!pwForm.currentPassword) {
      toast.error('Current password is required.');
      return;
    }
    const pwErr = validatePasswordMessage(pwForm.newPassword);
    if (pwErr) {
      toast.error(pwErr);
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error('New password and confirmation do not match.');
      return;
    }
    setPwSaving(true);
    try {
      await authService.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPwSaving(false);
    }
  };

  const openAddAddress = () => {
    setEditingAddrIdx(null);
    setAddrForm({ label: 'Home', line1: '', city: '', state: '', postalCode: '' });
    setAddrModalOpen(true);
  };

  const openEditAddress = (idx) => {
    setEditingAddrIdx(idx);
    setAddrForm({ ...profile.addresses[idx] });
    setAddrModalOpen(true);
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    if (!addrForm.line1.trim() || !addrForm.city.trim()) {
      toast.error('Address line and city are required.');
      return;
    }
    const nextAddresses =
      editingAddrIdx !== null
        ? profile.addresses.map((a, i) => (i === editingAddrIdx ? addrForm : a))
        : [...profile.addresses, addrForm];

    setAddrSaving(true);
    try {
      const res = await customerService.updateProfile({ addresses: nextAddresses });
      setProfile((prev) => ({ ...prev, addresses: nextAddresses }));
      updateUser(res.data || { addresses: nextAddresses });
      toast.success(editingAddrIdx !== null ? 'Address updated.' : 'Address added.');
      setAddrModalOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAddrSaving(false);
    }
  };

  const handleDeleteAddress = async (idx) => {
    const nextAddresses = profile.addresses.filter((_, i) => i !== idx);
    try {
      const res = await customerService.updateProfile({ addresses: nextAddresses });
      setProfile((prev) => ({ ...prev, addresses: nextAddresses }));
      updateUser(res.data || { addresses: nextAddresses });
      toast.success('Address removed.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (!fbForm.subject.trim() || !fbForm.message.trim()) {
      toast.error('Subject and message are required.');
      return;
    }
    try {
      const res = await customerService.createFeedback({
        ...fbForm,
        rating: Number(fbForm.rating),
      });
      setFeedbackList((prev) => [res.data, ...prev]);
      setFbForm({ type: 'feedback', rating: 5, subject: '', message: '' });
      toast.success('Feedback submitted.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="Profile, Payments & Feedback"
        subtitle="Manage your personal preferences, view recorded payments, and submit feedback or complaints."
        breadcrumbs={[{ label: 'Customer', to: '/customer/dashboard' }, { label: 'Profile' }]}
      />

      <div className="grid grid-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Personal Details</div>
          </div>
          <div className="card-body">
            <form onSubmit={handleSaveProfile} className="flex-col gap-3">
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input className="form-control" value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-control" value={profile.email} disabled />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="form-control" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Preferred Service Mode</label>
                <select className="form-control" value={profile.preferredServiceMode} onChange={(e) => setProfile({ ...profile, preferredServiceMode: e.target.value })}>
                  {SERVICE_PREFERENCES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>
              <button type="submit" className="btn btn-primary mt-2" disabled={saving}>
                <Save size={15} /> Save Profile
              </button>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Submit Feedback or Complaint</div>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmitFeedback} className="flex-col gap-3">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Type</label>
                  <select className="form-control" value={fbForm.type} onChange={(e) => setFbForm({ ...fbForm, type: e.target.value })}>
                    <option value="feedback">Feedback</option>
                    <option value="complaint">Complaint</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Rating (1–5)</label>
                  <input type="number" min="1" max="5" className="form-control" value={fbForm.rating} onChange={(e) => setFbForm({ ...fbForm, rating: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Subject</label>
                <input className="form-control" value={fbForm.subject} onChange={(e) => setFbForm({ ...fbForm, subject: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Message</label>
                <textarea className="form-control" rows={3} value={fbForm.message} onChange={(e) => setFbForm({ ...fbForm, message: e.target.value })} required />
              </div>
              <button type="submit" className="btn btn-gold mt-2">
                <MessageSquarePlus size={15} /> Submit
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="grid grid-2 mt-6">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Recorded Payments</div>
          </div>
          <div className="card-body">
            {payments.length === 0 ? (
              <p className="text-sm text-muted">No recorded payments yet.</p>
            ) : (
              <div className="flex-col gap-2">
                {payments.map((p) => (
                  <div key={p._id} className="flex items-center justify-between text-sm" style={{ padding: '0.6rem 0', borderBottom: '1px solid var(--color-border)' }}>
                    <div>
                      <div className="font-semibold">{p.bookingCode} • {p.method?.toUpperCase()}</div>
                      <div className="text-xs text-muted">{formatDate(p.createdAt)} • Ref: {p.gatewayTransactionId || '—'}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <strong>{formatCurrency(p.amount)}</strong>
                      <StatusBadge status={p.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">My Feedback &amp; Complaints</div>
          </div>
          <div className="card-body">
            {feedbackList.length === 0 ? (
              <p className="text-sm text-muted">No feedback submitted yet.</p>
            ) : (
              <div className="flex-col gap-3">
                {feedbackList.map((f) => (
                  <div key={f._id} className="card" style={{ padding: '0.75rem' }}>
                    <div className="flex items-center justify-between">
                      <strong className="text-sm">{f.subject}</strong>
                      <StatusBadge status={f.status} />
                    </div>
                    <p className="text-xs text-muted mt-1">{f.message}</p>
                    {f.workshopResponse && (
                      <div className="text-xs text-purple mt-2"><strong>Response:</strong> {f.workshopResponse}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-2 mt-6">
        <div className="card">
          <div className="card-header">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-purple" />
              <div className="card-title">Saved Addresses</div>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={openAddAddress}>
              <Plus size={14} /> Add Address
            </button>
          </div>
          <div className="card-body">
            {profile.addresses.length === 0 ? (
              <p className="text-sm text-muted">No saved addresses yet.</p>
            ) : (
              <div className="flex-col gap-3">
                {profile.addresses.map((addr, idx) => (
                  <div key={`${addr.label}-${idx}`} className="card" style={{ padding: '0.75rem 1rem' }}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="badge badge-purple">{addr.label || 'Address'}</span>
                        <div className="text-sm font-semibold mt-1">{addr.line1}</div>
                        <div className="text-xs text-muted">
                          {addr.city}{addr.state ? `, ${addr.state}` : ''} {addr.postalCode || ''}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditAddress(idx)} aria-label="Edit address">
                          <Pencil size={13} />
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteAddress(idx)} aria-label="Delete address">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="flex items-center gap-2">
              <KeyRound size={18} className="text-purple" />
              <div className="card-title">Change Password</div>
            </div>
          </div>
          <div className="card-body">
            <form onSubmit={handleChangePassword} className="flex-col gap-3">
              <div className="form-group">
                <label className="form-label">Current Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">New Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  placeholder="Min 8 chars, upper, lower & number"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Confirm New Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary mt-1" disabled={pwSaving}>
                {pwSaving && <span className="btn-spinner" />}
                Update Password
              </button>
            </form>
          </div>
        </div>
      </div>

      <Modal
        open={addrModalOpen}
        onClose={() => setAddrModalOpen(false)}
        title={editingAddrIdx !== null ? 'Edit Saved Address' : 'Add Saved Address'}
        size="sm"
      >
        <form onSubmit={handleSaveAddress} className="flex-col gap-3">
          <div className="form-group">
            <label className="form-label">Label</label>
            <input className="form-control" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} placeholder="Home / Work" required />
          </div>
          <div className="form-group">
            <label className="form-label">Address Line</label>
            <input className="form-control" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} required />
          </div>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">City</label>
              <input className="form-control" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">State</label>
              <input className="form-control" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Postal Code</label>
            <input className="form-control" value={addrForm.postalCode} onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <button type="button" className="btn btn-outline" onClick={() => setAddrModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={addrSaving}>Save Address</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
