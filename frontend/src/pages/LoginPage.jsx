import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Phone, KeyRound, Eye, EyeOff, ShieldCheck, ArrowRight } from 'lucide-react';
import RoseMark from '../components/RoseMark';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { ownerName, login } = useAuth();
  const navigate = useNavigate();

  const [mobileNumber, setMobileNumber] = useState('+91 90677 58245');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(mobileNumber, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your credentials and try again.');
    } finally {
      setLoading(false);
    }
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

        <div className="rounded-2xl border border-[#F0E2E5] bg-white p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <Lock className="h-4 w-4 text-rosebrand-700" />
              <span>Owner Sign In</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-rosebrand-50 px-2.5 py-0.5 text-xs font-medium text-rosebrand-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Exclusive Access
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="mobileNumber"
                className="block text-sm font-medium text-zinc-700 mb-1.5"
              >
                Mobile Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <input
                  id="mobileNumber"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="+91 90677 58245"
                  className="w-full rounded-lg border border-zinc-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 focus:border-rosebrand-600 focus:outline-none focus:ring-2 focus:ring-rosebrand-100 tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-zinc-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter owner password"
                  className="w-full rounded-lg border border-zinc-300 bg-white pl-10 pr-10 py-2.5 text-sm text-zinc-900 focus:border-rosebrand-600 focus:outline-none focus:ring-2 focus:ring-rosebrand-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-rosebrand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rosebrand-800 disabled:opacity-60 transition-colors"
            >
              <span>{loading ? 'Signing In...' : 'Sign In'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-zinc-400">
          Public registration is disabled. All sessions are protected with HttpOnly JWT cookies.
        </p>
      </div>
    </div>
  );
}
