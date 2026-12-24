import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '../../components/BrandLogo';
import { authService } from '../../services/authService';
import { useToast } from '../../context/ToastContext';
import { ROLES } from '../../constants/enums';
import { isValidEmail, isValidOtp, validatePasswordMessage, getErrorMessage } from '../../utils/validation';

export function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [role, setRole] = useState(searchParams.get('role') || ROLES.CUSTOMER);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!isValidEmail(email)) return setErrorMsg('Enter a valid email address.');
    setSubmitting(true);
    try {
      await authService.requestOtp({ role, email: email.trim(), purpose: 'password_reset' });
      setOtpSent(true);
      toast.success('Password reset OTP sent.');
    } catch (err) {
      setErrorMsg(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!isValidOtp(otp)) return setErrorMsg('Enter the 6-digit OTP.');
    const pwErr = validatePasswordMessage(newPassword);
    if (pwErr) return setErrorMsg(pwErr);

    setSubmitting(true);
    try {
      await authService.resetPassword({ role, email: email.trim(), otp: otp.trim(), newPassword });
      toast.success('Password updated! Please sign in.');
      navigate(`/login?role=${role}`, { replace: true });
    } catch (err) {
      setErrorMsg(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-brand-panel">
        <Link to="/"><BrandLogo light /></Link>
        <div>
          <h1 style={{ color: '#fff' }}>Reset Your Password</h1>
          <p className="mt-2" style={{ color: 'var(--color-purple-200)' }}>
            Verify your identity via a 6-digit email OTP to set a new strong password.
          </p>
        </div>
        <Link to="/login" className="text-sm" style={{ color: 'var(--color-gold-300)' }}>Back to Sign In</Link>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card">
          <h2>Forgot Password</h2>
          <p className="text-sm text-muted mt-1">Select your account role and enter your email.</p>

          {errorMsg && <div className="alert alert-danger mt-4">{errorMsg}</div>}

          <form onSubmit={otpSent ? handleReset : handleRequestOtp} className="flex-col gap-4 mt-4">
            <div className="form-group">
              <label className="form-label">Role</label>
              <select className="form-control" value={role} onChange={(e) => setRole(e.target.value)} disabled={otpSent}>
                <option value={ROLES.CUSTOMER}>Customer</option>
                <option value={ROLES.WORKSHOP}>Workshop Admin</option>
                <option value={ROLES.ADMIN}>Overall Admin</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                className="form-control"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={otpSent}
                required
              />
            </div>

            {otpSent && (
              <>
                <div className="form-group">
                  <label className="form-label">6-Digit OTP</label>
                  <input
                    className="form-control"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">New Password</label>
                  <input
                    type="password"
                    className="form-control"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 chars, upper, lower & number"
                    required
                  />
                </div>
              </>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting && <span className="btn-spinner" />}
              {otpSent ? 'Reset Password' : 'Send Reset OTP'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
