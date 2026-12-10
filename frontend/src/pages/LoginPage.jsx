import { useEffect, useState } from 'react';
import { Lock, Phone, KeyRound, AlertTriangle, ShieldCheck, ArrowRight } from 'lucide-react';
import RoseMark from '../components/RoseMark';
import { useAuth } from '../context/AuthContext';
import { apiPost } from '../lib/api';

export default function LoginPage() {
  const { ownerName, smsConfigured, smsProvider, refreshAuth } = useAuth();
  const [mobileNumber, setMobileNumber] = useState('+91 90677 58245');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('MOBILE'); // MOBILE | OTP
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    if (expirySeconds <= 0) return;
    const t = setInterval(() => setExpirySeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [expirySeconds]);

  const handleRequestOtp = async (e) => {
    e?.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await apiPost('/auth/request-otp', { mobileNumber });
      setStep('OTP');
      setInfo(res.message);
      setCooldown(res.cooldownSeconds || 60);
      setExpirySeconds(res.expiresInSeconds || 300);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiPost('/auth/verify-otp', { mobileNumber, otp });
      await refreshAuth();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-[#FFF9FA] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <RoseMark className="h-12 w-12" />
          </div>
          <h1 className="font-display text-2xl font-bold text-zinc-900 tracking-tight">
            PRASHANT ROSE SUPPLIERS
          </h1>
          <p className="text-sm text-zinc-500">
            Owner-Only Business Management Portal • {ownerName}
          </p>
        </div>

        {!smsConfigured && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-sm text-amber-950 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>SMS Gateway Setup Pending ({smsProvider})</span>
            </div>
            <p className="text-xs leading-relaxed text-amber-900/90">
              Live SMS OTP delivery requires configuring MSG91 or Twilio credentials in the
              backend environment variables (<code>SMS_PROVIDER</code>,{' '}
              <code>MSG91_AUTH_KEY</code>, <code>MSG91_TEMPLATE_ID</code> or{' '}
              <code>TWILIO_*</code>). No fake or hardcoded OTP is enabled.
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-[#F0E2E5] bg-white p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <Lock className="h-4 w-4 text-rosebrand-700" />
              <span>Secure Owner Verification</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-rosebrand-50 px-2.5 py-0.5 text-xs font-medium text-rosebrand-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Exclusive Access
            </span>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              {info}
            </div>
          )}

          {step === 'MOBILE' ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label
                  htmlFor="mobileNumber"
                  className="block text-sm font-medium text-zinc-700 mb-1.5"
                >
                  Registered Owner Mobile Number
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                  <input
                    id="mobileNumber"
                    type="tel"
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="+91 90677 58245"
                    className="w-full rounded-lg border border-zinc-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 focus:border-rosebrand-600 focus:outline-none focus:ring-2 focus:ring-rosebrand-100 tabular-nums"
                  />
                </div>
                <p className="mt-1.5 text-xs text-zinc-500">
                  Only the authorized owner mobile number can request an SMS OTP.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-rosebrand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rosebrand-800 disabled:opacity-60 transition-colors"
              >
                <span>{loading ? 'Sending OTP...' : 'Send Verification OTP'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="flex items-center justify-between text-xs text-zinc-500 bg-zinc-50 rounded-lg px-3 py-2">
                <span>
                  Mobile: <strong className="text-zinc-800 tabular-nums">{mobileNumber}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStep('MOBILE');
                    setOtp('');
                    setError('');
                    setInfo('');
                  }}
                  className="text-rosebrand-700 font-medium hover:underline"
                >
                  Change
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="otpInput"
                    className="block text-sm font-medium text-zinc-700"
                  >
                    Enter 6-Digit SMS OTP
                  </label>
                  {expirySeconds > 0 && (
                    <span className="text-xs font-medium text-zinc-500 tabular-nums">
                      Expires in {formatTimer(expirySeconds)}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                  <input
                    id="otpInput"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit OTP"
                    className="w-full rounded-lg border border-zinc-300 bg-white pl-10 pr-3.5 py-2.5 text-sm tracking-[0.25em] font-semibold text-zinc-900 focus:border-rosebrand-600 focus:outline-none focus:ring-2 focus:ring-rosebrand-100 tabular-nums"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full rounded-lg bg-rosebrand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rosebrand-800 disabled:opacity-60 transition-colors"
              >
                {loading ? 'Verifying OTP...' : 'Verify & Sign In'}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-zinc-500">Did not receive the SMS?</span>
                <button
                  type="button"
                  disabled={cooldown > 0 || loading}
                  onClick={handleRequestOtp}
                  className="font-semibold text-rosebrand-700 hover:underline disabled:text-zinc-400 disabled:no-underline"
                >
                  {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-zinc-400">
          Public registration is disabled. All sessions are protected with HttpOnly JWT cookies.
        </p>
      </div>
    </div>
  );
}
