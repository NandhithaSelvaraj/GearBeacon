import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../../components/BrandLogo';
import { authService } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ROLES, VEHICLE_CATEGORIES, SERVICE_PREFERENCES } from '../../constants/enums';
import {
  isValidEmail,
  isValidPhone,
  isValidOtp,
  validatePasswordMessage,
  getErrorMessage,
  mapApiFieldErrors,
} from '../../utils/validation';

export function RegisterPage() {
  const { loginWithTokens } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState(ROLES.CUSTOMER);
  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [otp, setOtp] = useState('');

  const [customerForm, setCustomerForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    preferredServiceMode: 'walk_in',
  });

 const [workshopForm, setWorkshopForm] = useState({
  businessName: '',
  ownerName: '',
  email: '',
  phone: '',
  password: '',
  registrationNumber: '',
  city: '',
  state: '',
  line1: '',
  postalCode: '',
  latitude: '',
  longitude: '',
  supportedVehicleCategories: ['car'],
});

  const activeEmail = role === ROLES.CUSTOMER ? customerForm.email : workshopForm.email;

  const toggleCategory = (cat) => {
    setWorkshopForm((prev) => {
      const exists = prev.supportedVehicleCategories.includes(cat);
      const next = exists
        ? prev.supportedVehicleCategories.filter((c) => c !== cat)
        : [...prev.supportedVehicleCategories, cat];
      return { ...prev, supportedVehicleCategories: next.length ? next : [cat] };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setFieldErrors({});

    if (role === ROLES.CUSTOMER) {
      if (!customerForm.fullName.trim()) return setErrorMsg('Full name is required.');
      if (!isValidEmail(customerForm.email)) return setErrorMsg('Enter a valid email address.');
      if (!isValidPhone(customerForm.phone)) return setErrorMsg('Enter a valid phone number (7-20 digits).');
      const pwErr = validatePasswordMessage(customerForm.password);
      if (pwErr) return setErrorMsg(pwErr);

      setSubmitting(true);
      try {
        await authService.registerCustomer({
          ...customerForm,
          email: customerForm.email.trim(),
        });
        toast.success('Registration created! Please verify the OTP sent to your email.');
        setStep('otp');
      } catch (err) {
        setFieldErrors(mapApiFieldErrors(err));
        setErrorMsg(getErrorMessage(err));
      } finally {
        setSubmitting(false);
      }
    } else {
      if (!workshopForm.businessName.trim() || !workshopForm.ownerName.trim()) {
        return setErrorMsg('Business name and owner name are required.');
      }
      if (!isValidEmail(workshopForm.email)) return setErrorMsg('Enter a valid email address.');
      if (!isValidPhone(workshopForm.phone)) return setErrorMsg('Enter a valid phone number.');
      const pwErr = validatePasswordMessage(workshopForm.password);
      if (pwErr) return setErrorMsg(pwErr);
      if (workshopForm.line1.trim().length < 2) {
  return setErrorMsg('Enter a valid street address.');
}

if (workshopForm.city.trim().length < 2) {
  return setErrorMsg('Enter a valid city.');
}

if (workshopForm.state.trim().length < 2) {
  return setErrorMsg('Enter a valid state.');
}

if (!/^\d{6}$/.test(workshopForm.postalCode.trim())) {
  return setErrorMsg('Enter a valid 6-digit postal PIN code.');
}

const hasCoords =
  workshopForm.latitude !== '' &&
  workshopForm.longitude !== '' &&
  Number.isFinite(Number(workshopForm.latitude)) &&
  Number.isFinite(Number(workshopForm.longitude));

      setSubmitting(true);
      try {
        const workshopPayload = {
          businessName: workshopForm.businessName.trim(),
          ownerName: workshopForm.ownerName.trim(),
          email: workshopForm.email.trim(),
          phone: workshopForm.phone.trim(),
          password: workshopForm.password,
          registrationNumber: workshopForm.registrationNumber.trim(),
          supportedVehicleCategories: workshopForm.supportedVehicleCategories,
          address: {
            line1: workshopForm.line1.trim(),
            city: workshopForm.city.trim(),
            state: workshopForm.state.trim(),
            postalCode: workshopForm.postalCode.trim(),
          },
        };
        if (hasCoords) {
          workshopPayload.location = {
            type: 'Point',
            coordinates: [
              Number(workshopForm.longitude),
              Number(workshopForm.latitude),
            ],
          };
        }
        await authService.registerWorkshop(workshopPayload);
        toast.success('Workshop registration submitted! Verify your email OTP to continue.');
        setStep('otp');
      } catch (err) {
        setFieldErrors(mapApiFieldErrors(err));
        setErrorMsg(getErrorMessage(err));
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!isValidOtp(otp)) {
      setErrorMsg('Enter the 6-digit OTP.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authService.verifyOtp({ role, email: activeEmail.trim(), otp: otp.trim() });
      const { user, tokens } = res.data || {};
      if (user && tokens) {
        loginWithTokens(user, role, tokens);
        toast.success('Email verified and signed in!');
        navigate(role === ROLES.WORKSHOP ? '/workshop/dashboard' : '/customer/dashboard', { replace: true });
      } else {
        toast.success('Email verified! Please sign in.');
        navigate(`/login?role=${role}`, { replace: true });
      }
    } catch (err) {
      setErrorMsg(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-brand-panel">
        <Link to="/">
          <BrandLogo light />
        </Link>
        <div>
          <span className="badge badge-gold mb-3">Join GearBeacon</span>
          <h1 style={{ color: '#fff', fontSize: 'var(--text-3xl)' }}>
            Register Your Garage or Workshop
          </h1>
          <p className="mt-3" style={{ color: 'var(--color-purple-200)', maxWidth: 420 }}>
            Customers gain unified vehicle lifecycle tracking. Workshops gain smart booking intake,
            capacity controls, and mechanic scheduling after admin approval.
          </p>
        </div>
        <div className="text-xs" style={{ color: 'var(--color-purple-200)' }}>
          Already registered? <Link to="/login" style={{ color: 'var(--color-gold-300)' }}>Sign in</Link>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card" style={{ maxWidth: 520 }}>
          <h2 className="text-2xl">{step === 'otp' ? 'Verify Your Email' : 'Create Account'}</h2>
          <p className="text-sm text-muted mt-1">
            {step === 'otp'
              ? `Enter the 6-digit verification code sent to ${activeEmail}.`
              : 'Select account type to begin.'}
          </p>

          {step === 'form' && (
            <div className="tabs mt-4">
              <button
                type="button"
                className={`tab-btn ${role === ROLES.CUSTOMER ? 'active' : ''}`}
                onClick={() => {
                  setRole(ROLES.CUSTOMER);
                  setErrorMsg('');
                }}
              >
                Customer Account
              </button>
              <button
                type="button"
                className={`tab-btn ${role === ROLES.WORKSHOP ? 'active' : ''}`}
                onClick={() => {
                  setRole(ROLES.WORKSHOP);
                  setErrorMsg('');
                }}
              >
                Workshop Partner
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="alert alert-danger mb-4 mt-3" role="alert">
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 'otp' ? (
            <form onSubmit={handleVerifyOtp} className="flex-col gap-4 mt-4">
              <div className="form-group">
                <label className="form-label" htmlFor="reg-otp">6-Digit OTP</label>
                <input
                  id="reg-otp"
                  type="text"
                  maxLength={6}
                  className="form-control"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter 6-digit code"
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting && <span className="btn-spinner" />}
                Verify &amp; Continue
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => authService.requestOtp({ role, email: activeEmail.trim(), purpose: 'verify_email' })}
              >
                Resend OTP
              </button>
            </form>
          ) : role === ROLES.CUSTOMER ? (
            <form onSubmit={handleSubmit} className="flex-col gap-3" noValidate>
              <div className="form-group">
                <label className="form-label">Full Name <span className="required">*</span></label>
                <input
                  className={`form-control ${fieldErrors.fullName ? 'has-error' : ''}`}
                  value={customerForm.fullName}
                  onChange={(e) => setCustomerForm({ ...customerForm, fullName: e.target.value })}
                  placeholder="Aarav Mehta"
                  required
                />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Email <span className="required">*</span></label>
                  <input
                    type="email"
                    className="form-control"
                    value={customerForm.email}
                    onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })}
                    placeholder="you@example.com"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone <span className="required">*</span></label>
                  <input
                    className="form-control"
                    value={customerForm.phone}
                    onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
                    placeholder="+91 98450 11223"
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Preferred Service Mode</label>
                <select
                  className="form-control"
                  value={customerForm.preferredServiceMode}
                  onChange={(e) => setCustomerForm({ ...customerForm, preferredServiceMode: e.target.value })}
                >
                  {SERVICE_PREFERENCES.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Password <span className="required">*</span></label>
                <input
                  type="password"
                  className="form-control"
                  value={customerForm.password}
                  onChange={(e) => setCustomerForm({ ...customerForm, password: e.target.value })}
                  placeholder="Min 8 chars, upper, lower & number"
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary btn-block mt-2" disabled={submitting}>
                {submitting && <span className="btn-spinner" />}
                Register Customer Account
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="flex-col gap-3" noValidate>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Workshop Name <span className="required">*</span></label>
                  <input
                    className="form-control"
                    value={workshopForm.businessName}
                    onChange={(e) => setWorkshopForm({ ...workshopForm, businessName: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Owner Name <span className="required">*</span></label>
                  <input
                    className="form-control"
                    value={workshopForm.ownerName}
                    onChange={(e) => setWorkshopForm({ ...workshopForm, ownerName: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email <span className="required">*</span></label>
                  <input
                    type="email"
                    className="form-control"
                    value={workshopForm.email}
                    onChange={(e) => setWorkshopForm({ ...workshopForm, email: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone <span className="required">*</span></label>
                  <input
                    className="form-control"
                    value={workshopForm.phone}
                    onChange={(e) => setWorkshopForm({ ...workshopForm, phone: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Registration No.</label>
                  <input
                    className="form-control"
                    value={workshopForm.registrationNumber}
                    onChange={(e) => setWorkshopForm({ ...workshopForm, registrationNumber: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">City</label>
                  <input
                    className="form-control"
                    value={workshopForm.city}
                    onChange={(e) => setWorkshopForm({ ...workshopForm, city: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
  <label className="form-label">Street Address *</label>
  <input
    className="form-control"
    value={workshopForm.line1}
    onChange={(e) =>
      setWorkshopForm({ ...workshopForm, line1: e.target.value })
    }
    placeholder="Workshop street address"
    required
  />
</div>

<div className="form-group">
  <label className="form-label">State *</label>
  <input
    className="form-control"
    value={workshopForm.state}
    onChange={(e) =>
      setWorkshopForm({ ...workshopForm, state: e.target.value })
    }
    placeholder="Tamil Nadu"
    required
  />
</div>

<div className="form-group">
  <label className="form-label">Postal PIN Code *</label>
  <input
    type="text"
    inputMode="numeric"
    maxLength={6}
    className="form-control"
    value={workshopForm.postalCode}
    onChange={(e) =>
      setWorkshopForm({
        ...workshopForm,
        postalCode: e.target.value.replace(/\D/g, '').slice(0, 6),
      })
    }
    placeholder="6-digit PIN code"
    required
  />
</div>

<div className="form-group">
  <button
    type="button"
    className="btn btn-outline btn-sm"
    onClick={() => {
      if (!navigator?.geolocation) {
        toast.error('Geolocation is not supported by your browser.');
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          setWorkshopForm((prev) => ({
            ...prev,
            latitude: String(Number(pos.coords.latitude.toFixed(6))),
            longitude: String(Number(pos.coords.longitude.toFixed(6))),
          }));
          toast.success('Current location captured.');
         try {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
  );
  const data = await res.json();
  const a = data.address || {};
  setWorkshopForm((prev) => ({
    ...prev,
    line1: prev.line1 || a.suburb || a.road || '',
    city: a.city || a.town || a.village || prev.city,
    state: a.state || prev.state,
  }));
} catch {
  toast.error('Address not found. Please type it.');
}
        },
        () => {
          toast.error('Unable to capture current location. You can still register with PIN code.');
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }}
  >
    Use my current location
  </button>
  
</div>
              <div className="form-group">
                <label className="form-label">Supported Vehicle Categories</label>
                <div className="chip-group">
                  {VEHICLE_CATEGORIES.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      className={`chip ${workshopForm.supportedVehicleCategories.includes(c.value) ? 'selected' : ''}`}
                      onClick={() => toggleCategory(c.value)}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Password <span className="required">*</span></label>
                <input
                  type="password"
                  className="form-control"
                  value={workshopForm.password}
                  onChange={(e) => setWorkshopForm({ ...workshopForm, password: e.target.value })}
                  placeholder="Min 8 chars, upper, lower & number"
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary btn-block mt-2" disabled={submitting}>
                {submitting && <span className="btn-spinner" />}
                Submit Workshop Registration
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
