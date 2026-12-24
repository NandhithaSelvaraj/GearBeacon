import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Mail, KeyRound, Eye, Sparkles } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authService } from '../../services/authService';
import { ROLES } from '../../constants/enums';
import { isValidEmail, isValidOtp, getErrorMessage } from '../../utils/validation';

const ROLE_TABS = [
  { value: ROLES.CUSTOMER, label: 'Customer' },
  { value: ROLES.WORKSHOP, label: 'Workshop Admin' },
  { value: ROLES.ADMIN, label: 'Overall Admin' },
];

const ROLE_REDIRECT = {
  customer: '/customer/dashboard',
  workshop: '/workshop/dashboard',
  admin: '/admin/dashboard',
};

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const initialRole = ROLE_TABS.some((r) => r.value === searchParams.get('role'))
    ? searchParams.get('role')
    : ROLES.CUSTOMER;

  const { login, loginWithTokens, enterDemoMode } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState(initialRole);
  const [mode, setMode] = useState('password'); // 'password' | 'otp'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const allowDemoPreview = import.meta.env.VITE_ALLOW_DEMO_PREVIEW !== 'false';

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!isValidEmail(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ role, email: email.trim(), password });
      toast.success('Signed in successfully.');
      navigate(ROLE_REDIRECT[role] || '/', { replace: true });
    } catch (err) {
      setErrorMsg(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async () => {
    setErrorMsg('');
    if (!isValidEmail(email)) {
      setErrorMsg('Enter your registered email address first.');
      return;
    }
    setSubmitting(true);
    try {
      await authService.requestOtp({ role, email: email.trim(), purpose: 'login' });
      setOtpSent(true);
      toast.success('6-digit OTP sent to your email.');
    } catch (err) {
      setErrorMsg(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOtpLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!isValidEmail(email) || !isValidOtp(otp)) {
      setErrorMsg('Enter a valid email and 6-digit OTP.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authService.loginWithOtp({ role, email: email.trim(), otp: otp.trim() });
      const { user, tokens } = res.data || {};
      loginWithTokens(user, role, tokens);
      toast.success('Signed in via OTP.');
      navigate(ROLE_REDIRECT[role] || '/', { replace: true });
    } catch (err) {
      setErrorMsg(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = () => {
    enterDemoMode(role);
    toast.info(`Entered Demo Preview Mode as ${role}.`);
    navigate(ROLE_REDIRECT[role] || '/', { replace: true });
  };

  return (
    <div className="auth-page">
      <div className="auth-brand-panel">
        <Link to="/">
          <BrandLogo light />
        </Link>
        <div>
          <span className="badge badge-gold mb-3">Role-Isolated Authentication</span>
          <h1 style={{ color: '#fff', fontSize: 'var(--text-3xl)' }}>
            Welcome back to GearBeacon
          </h1>
          <p className="mt-3" style={{ color: 'var(--color-purple-200)', maxWidth: 420 }}>
            Select your portal role to sign in with password or email OTP. Customer, Workshop Admin,
            and Overall Admin sessions are strictly isolated.
          </p>
        </div>
        <div className="text-xs" style={{ color: 'var(--color-purple-200)' }}>
          Need a new account? <Link to="/register" style={{ color: 'var(--color-gold-300)' }}>Register here</Link>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card">
          <h2 className="text-2xl">Sign In</h2>
          <p className="text-sm text-muted mt-1">Choose your portal role and credentials.</p>

          <div className="tabs mt-4" role="tablist" aria-label="Select portal role">
            {ROLE_TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={role === t.value}
                className={`tab-btn ${role === t.value ? 'active' : ''}`}
                onClick={() => {
                  setRole(t.value);
                  setErrorMsg('');
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2 mb-4">
            <button
              type="button"
              className={`btn btn-sm ${mode === 'password' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => {
                setMode('password');
                setErrorMsg('');
              }}
            >
              <Lock size={14} /> Password
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'otp' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => {
                setMode('otp');
                setErrorMsg('');
              }}
            >
              <KeyRound size={14} /> Email OTP
            </button>
          </div>

          {errorMsg && (
            <div className="alert alert-danger mb-4" role="alert">
              <span>{errorMsg}</span>
            </div>
          )}

          {mode === 'password' ? (
            <form onSubmit={handlePasswordLogin} className="flex-col gap-4" noValidate>
              <div className="form-group">
                <label className="form-label" htmlFor="login-email">
                  Email Address <span className="required">*</span>
                </label>
                <div className="search-box" style={{ maxWidth: '100%' }}>
                  <Mail size={16} />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="login-password">
                  Password <span className="required">*</span>
                </label>
                <input
                  id="login-password"
                  type="password"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <Link to={`/forgot-password?role=${role}`}>Forgot password?</Link>
                <Link to="/register">Create account</Link>
              </div>

              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting && <span className="btn-spinner" />}
                Sign In as {ROLE_TABS.find((r) => r.value === role)?.label}
              </button>
            </form>
          ) : (
            <form onSubmit={handleOtpLogin} className="flex-col gap-4" noValidate>
              <div className="form-group">
                <label className="form-label" htmlFor="otp-email">
                  Email Address <span className="required">*</span>
                </label>
                <input
                  id="otp-email"
                  type="email"
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleRequestOtp}
                disabled={submitting}
              >
                {otpSent ? 'Resend 6-Digit OTP' : 'Send 6-Digit OTP'}
              </button>

              {otpSent && (
                <div className="form-group">
                  <label className="form-label" htmlFor="otp-code">
                    6-Digit OTP <span className="required">*</span>
                  </label>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="form-control"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    required
                  />
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-block" disabled={submitting || !otpSent}>
                {submitting && <span className="btn-spinner" />}
                Verify &amp; Sign In
              </button>
            </form>
          )}

          {allowDemoPreview && (
            <div className="mt-6" style={{ borderTop: '1px solid var(--color-border)', paddingTop: '1rem' }}>
              <div className="text-xs text-muted mb-2 flex items-center gap-1">
                <Eye size={14} /> Inspect UI with isolated sample data (no live backend required):
              </div>
              <button type="button" className="btn btn-gold btn-sm btn-block" onClick={handleDemo}>
                <Sparkles size={15} /> Open Demo Preview ({ROLE_TABS.find((r) => r.value === role)?.label})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
