import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Home, Eye, EyeOff, AlertCircle, User, Building2, ShieldCheck,
  X, Check, Mail, RefreshCw, Loader2, CheckCircle2
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GOOGLE_ACCOUNTS } from '../data/googleAccounts';
import { sendOTPEmail, sendWelcomeEmail } from '../services/emailService';

function GoogleIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  );
}

export default function Register() {
  const { register, loginWithGoogle, generateOTP, verifyOTP, clearOTP } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [role, setRole]       = useState(params.get('role') || 'customer');
  const [form, setForm]       = useState({ name: '', email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  // OTP state
  const [otpStep, setOtpStep]       = useState(false);
  const [otpCode, setOtpCode]       = useState('');
  const [otpError, setOtpError]     = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [pendingUser, setPendingUser] = useState(null);
  const [emailSending, setEmailSending] = useState(false);  // while sending email
  const [emailSent, setEmailSent]       = useState(false);  // email sent successfully
  const [emailFailed, setEmailFailed]   = useState(false);  // email failed — show fallback code
  const [fallbackCode, setFallbackCode] = useState('');     // shown only if email fails

  // Google picker
  const [showGooglePicker, setShowGooglePicker] = useState(false);
  const [googleLoading, setGoogleLoading]       = useState(false);

  const ADMIN_EMAIL = 'nishimwenyirimanzi5@gmail.com';

  // ── Step 1: Register + send OTP email ────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.email.toLowerCase() === ADMIN_EMAIL) {
      setError('This email is reserved for the administrator. Please use the Admin Login page.');
      return;
    }
    if (form.password.length < 6) { setError('Password must be at least 6 characters'); return; }

    setLoading(true);
    const result = await register({ ...form, role });
    setLoading(false);
    if (result.error) { setError(result.error); return; }

    // Generate OTP
    const code = generateOTP(form.email);
    setPendingUser(result.user);
    setFallbackCode(code);

    // Send real email
    setEmailSending(true);
    setOtpStep(true); // show OTP screen immediately while email sends
    const emailResult = await sendOTPEmail({
      toEmail: form.email,
      toName:  form.name,
      otpCode: code,
    });
    setEmailSending(false);

    if (emailResult.success) {
      setEmailSent(true);
      setEmailFailed(false);
    } else {
      setEmailSent(false);
      setEmailFailed(true); // show fallback code
    }
  };

  // ── Step 2: Verify OTP ────────────────────────────────────────────────────
  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setOtpError('');
    setOtpLoading(true);
    await new Promise(r => setTimeout(r, 400));
    const valid = verifyOTP(form.email, otpCode);
    setOtpLoading(false);
    if (!valid) { setOtpError('Invalid code. Please check and try again.'); return; }
    clearOTP(form.email);

    // Send welcome email (fire and forget)
    sendWelcomeEmail({ toEmail: form.email, toName: form.name, role });

    if (role === 'seller') navigate('/payment', { state: { userId: pendingUser.id } });
    else navigate('/customer');
  };

  // ── Resend OTP ────────────────────────────────────────────────────────────
  const resendOTP = async () => {
    const code = generateOTP(form.email);
    setFallbackCode(code);
    setOtpCode('');
    setOtpError('');
    setEmailSending(true);
    setEmailSent(false);
    setEmailFailed(false);

    const emailResult = await sendOTPEmail({
      toEmail: form.email,
      toName:  form.name,
      otpCode: code,
    });
    setEmailSending(false);
    if (emailResult.success) { setEmailSent(true); }
    else { setEmailFailed(true); }
  };

  // ── Google sign-up ────────────────────────────────────────────────────────
  const handleGoogleSelect = async (account) => {
    setGoogleLoading(true);
    setShowGooglePicker(false);
    await new Promise(r => setTimeout(r, 600));
    const result = loginWithGoogle(account);
    setGoogleLoading(false);
    if (result.error) { setError(result.error); return; }
    navigate(`/${result.user.role}`);
  };

  const roles = [
    { id: 'customer', label: 'Customer', desc: 'Browse & rent/buy homes', icon: User,      color: 'border-green-500 bg-green-50' },
    { id: 'seller',   label: 'Seller',   desc: 'List & sell properties',  icon: Building2, color: 'border-blue-500 bg-blue-50' },
  ];

  // ── OTP Screen ────────────────────────────────────────────────────────────
  if (otpStep) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-900 via-primary-700 to-primary-500 flex items-center justify-center p-4 py-8">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <Link to="/" className="inline-flex items-center gap-2 mb-4">
              <div className="w-10 h-10 bg-white rounded-2xl flex items-center justify-center shadow-lg">
                <Home className="w-6 h-6 text-primary-600" />
              </div>
              <span className="font-black text-xl text-white">Digital<span className="text-yellow-400">Housing</span></span>
            </Link>
          </div>

          <div className="bg-white rounded-3xl shadow-2xl p-6 sm:p-8">
            {/* Icon */}
            <div className="w-16 h-16 bg-primary-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Mail className="w-8 h-8 text-primary-600" />
            </div>

            <h2 className="text-2xl font-black text-gray-900 text-center mb-2">Verify your email</h2>
            <p className="text-gray-500 text-sm text-center mb-1">We sent a 6-digit code to</p>
            <p className="font-bold text-gray-900 text-center text-sm mb-5 break-all">{form.email}</p>

            {/* Email sending status */}
            {emailSending && (
              <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 text-blue-700 px-4 py-3 rounded-xl mb-4 text-sm">
                <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                Sending verification email...
              </div>
            )}

            {emailSent && !emailSending && (
              <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-xl mb-4 text-sm">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                Email sent! Check your inbox (and spam folder).
              </div>
            )}

            {emailFailed && !emailSending && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-4">
                <p className="text-xs text-amber-700 font-semibold mb-1">⚠️ Email could not be sent automatically.</p>
                <p className="text-xs text-amber-600 mb-2">
                  EmailJS is not configured yet. Use this code to continue:
                </p>
                <div className="flex items-center justify-center gap-2 bg-white border border-amber-300 rounded-xl py-3">
                  <span className="text-2xl font-black text-amber-900 tracking-[0.3em]">{fallbackCode}</span>
                </div>
                <p className="text-xs text-amber-500 mt-2 text-center">
                  See setup instructions below to enable real email sending.
                </p>
              </div>
            )}

            {otpError && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />{otpError}
              </div>
            )}

            <form onSubmit={handleVerifyOTP} className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-3 text-center">Enter 6-digit code</label>
                <div className="flex gap-1.5 sm:gap-2 justify-center">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <input key={i} type="text" inputMode="numeric" maxLength={1}
                      value={otpCode[i] || ''}
                      onChange={e => {
                        const val = e.target.value.replace(/\D/g, '');
                        const arr = otpCode.split('');
                        arr[i] = val;
                        const next = arr.join('').slice(0, 6);
                        setOtpCode(next);
                        if (val && i < 5) {
                          e.target.closest('div').querySelectorAll('input')[i + 1]?.focus();
                        }
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Backspace' && !otpCode[i] && i > 0) {
                          e.target.closest('div').querySelectorAll('input')[i - 1]?.focus();
                        }
                      }}
                      className={`w-10 h-12 sm:w-11 sm:h-12 text-center text-xl font-black rounded-xl border-2 focus:outline-none transition-all
                        ${otpCode[i] ? 'border-primary-500 bg-primary-50 text-primary-700' : 'border-gray-200 focus:border-primary-400'}`}
                    />
                  ))}
                </div>
              </div>

              <button type="submit" disabled={otpLoading || otpCode.length < 6 || emailSending}
                className="btn-primary w-full py-3.5 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                {otpLoading
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Verifying...</>
                  : <><Check className="w-4 h-4" /> Verify & Continue</>
                }
              </button>
            </form>

            <div className="flex items-center justify-center gap-2 mt-5 text-sm text-gray-500">
              Didn't receive it?{' '}
              <button onClick={resendOTP} disabled={emailSending}
                className="text-primary-600 font-semibold hover:underline flex items-center gap-1 disabled:opacity-50">
                <RefreshCw className="w-3.5 h-3.5" /> Resend
              </button>
            </div>

            <button onClick={() => { setOtpStep(false); setOtpCode(''); setOtpError(''); setEmailSent(false); setEmailFailed(false); }}
              className="w-full text-center text-sm text-gray-400 hover:text-gray-600 mt-3 transition-colors">
              ← Back to registration
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Registration Form ─────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-900 via-primary-700 to-primary-500 flex items-center justify-center p-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-6 sm:mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-4 sm:mb-6">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white rounded-2xl flex items-center justify-center shadow-lg">
              <Home className="w-6 h-6 sm:w-7 sm:h-7 text-primary-600" />
            </div>
            <span className="font-black text-xl sm:text-2xl text-white">Digital<span className="text-yellow-400">Housing</span></span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-white mb-2">Create Account</h1>
          <p className="text-blue-200 text-sm">Join thousands of users today</p>
        </div>

        <div className="bg-white rounded-3xl shadow-2xl p-5 sm:p-8">
          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-5 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />{error}
            </div>
          )}

          <button onClick={() => setShowGooglePicker(true)} disabled={googleLoading}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl border-2 border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-all font-semibold text-gray-700 text-sm mb-5 disabled:opacity-60">
            {googleLoading ? <Loader2 className="w-5 h-5 animate-spin text-gray-400" /> : <GoogleIcon />}
            {googleLoading ? 'Connecting...' : 'Continue with Google'}
          </button>

          <div className="flex items-center gap-3 mb-5">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400 font-medium">or register with email</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          <div className="mb-5">
            <p className="text-sm font-semibold text-gray-700 mb-3">I want to join as</p>
            <div className="grid grid-cols-2 gap-3">
              {roles.map(r => (
                <button key={r.id} type="button" onClick={() => setRole(r.id)}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${role === r.id ? r.color : 'border-gray-200 hover:border-gray-300'}`}>
                  <r.icon className={`w-6 h-6 mb-2 ${role === r.id ? 'text-primary-600' : 'text-gray-400'}`} />
                  <p className="font-bold text-gray-900 text-sm">{r.label}</p>
                  <p className="text-xs text-gray-500">{r.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Full Name</label>
              <input type="text" className="input" placeholder="John Doe" value={form.name}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Email Address</label>
              <input type="email" className="input" placeholder="you@example.com" value={form.email}
                onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Password</label>
              <div className="relative">
                <input type={showPass ? 'text' : 'password'} className="input pr-12" placeholder="Min. 6 characters"
                  value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} required />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {role === 'seller' && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 text-sm text-yellow-800 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>Sellers must purchase a plan after registration. You'll be redirected to payment after email verification.</span>
              </div>
            )}

            <button type="submit" disabled={loading}
              className="btn-primary w-full py-3.5 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
              {loading
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating account...</>
                : 'Create Account & Verify Email'
              }
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-5">
            Already have an account?{' '}
            <Link to="/login" className="text-primary-600 font-semibold hover:underline">Sign in</Link>
          </p>
          <p className="text-center text-xs text-gray-400 mt-2">
            Admin?{' '}
            <Link to="/admin-login" className="text-red-500 font-semibold hover:underline">Admin Login →</Link>
          </p>
        </div>
      </div>

      {showGooglePicker && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <GoogleIcon />
                <span className="font-bold text-gray-900 text-sm">Sign up with Google</span>
              </div>
              <button onClick={() => setShowGooglePicker(false)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-gray-500 mb-4 text-center">
                Choose an account to continue to <span className="font-semibold text-gray-700">DigitalHousing</span>
              </p>
              <div className="space-y-2">
                {GOOGLE_ACCOUNTS.map(acc => (
                  <button key={acc.email} onClick={() => handleGoogleSelect(acc)}
                    className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 border border-gray-100 hover:border-gray-200 transition-all text-left group">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                      {acc.avatar}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 text-sm">{acc.name}</p>
                      <p className="text-xs text-gray-500 truncate">{acc.email}</p>
                    </div>
                    <Check className="w-4 h-4 text-gray-300 group-hover:text-primary-500 transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
