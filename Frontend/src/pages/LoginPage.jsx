import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Eye, EyeOff, Loader2, Lock, User } from 'lucide-react';
import { NotificationBanner } from '../components/NotificationBanner';
import { useAuth } from '../hooks/useAuth';

/**
 * Split-screen administrator sign-in page using HttpOnly cookie JWT authentication.
 */
export function LoginPage() {
  const { isAuthenticated, isAuthLoading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isAuthLoading && isAuthenticated) {
    const redirectTo = location.state?.from?.pathname || '/';
    return <Navigate to={redirectTo} replace />;
  }

  const validateForm = () => {
    const errors = {};
    if (!username.trim()) {
      errors.username = 'Username is required.';
    } else if (username.trim().length < 3) {
      errors.username = 'Username must be at least 3 characters.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError('');

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ username: username.trim(), password });
      const redirectTo = location.state?.from?.pathname || '/';
      navigate(redirectTo, { replace: true });
    } catch (error) {
      const detail =
        error.response?.data?.detail ||
        'Unable to sign in. Please verify your credentials and try again.';
      setApiError(detail);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#F8F7F2]">
      {/* Left Library Illustration Panel */}
      <div className="relative overflow-hidden bg-[#064E3B] text-white p-8 sm:p-12 flex flex-col justify-between">
        {/* Subtle architectural dot pattern */}
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage: 'radial-gradient(#6EE7B7 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
          aria-hidden="true"
        />

        <div className="relative flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#047857] text-[#D1FAE5] shadow-xs ring-1 ring-[#6EE7B7]/25">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight">LibraryDesk</p>
            <p className="text-xs text-[#6EE7B7]">Library Management System</p>
          </div>
        </div>

        <div className="relative my-10 lg:my-0 flex flex-col items-center lg:items-start">
          {/* Custom Library Bookshelf & Ledger Illustration */}
          <svg
            viewBox="0 0 360 220"
            className="w-full max-w-sm mb-8 animate-float-slow"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <rect x="16" y="20" width="328" height="176" rx="14" fill="#047857" fillOpacity="0.45" />
            <rect x="34" y="158" width="292" height="10" rx="5" fill="#6EE7B7" fillOpacity="0.85" />
            {/* Books on shelf */}
            <rect x="46" y="64" width="26" height="94" rx="4" fill="#D1FAE5" />
            <rect x="52" y="78" width="14" height="6" rx="2" fill="#047857" />
            <rect x="76" y="50" width="30" height="108" rx="4" fill="#6EE7B7" />
            <rect x="83" y="66" width="16" height="5" rx="2" fill="#064E3B" />
            <rect x="110" y="74" width="24" height="84" rx="4" fill="#F8F7F2" />
            <rect x="138" y="58" width="32" height="100" rx="4" fill="#047857" stroke="#6EE7B7" strokeWidth="2" />
            <rect x="146" y="76" width="16" height="4" rx="2" fill="#D1FAE5" />
            {/* Leaning book */}
            <path d="M178 68L204 62L222 154L196 158L178 68Z" fill="#D1FAE5" />
            {/* Open Catalog Ledger */}
            <rect x="234" y="88" width="76" height="70" rx="6" fill="#F8F7F2" />
            <line x1="272" y1="94" x2="272" y2="152" stroke="#D1FAE5" strokeWidth="2" />
            <rect x="244" y="102" width="20" height="4" rx="2" fill="#047857" />
            <rect x="244" y="112" width="20" height="4" rx="2" fill="#6B7280" fillOpacity="0.45" />
            <rect x="244" y="122" width="16" height="4" rx="2" fill="#6B7280" fillOpacity="0.45" />
            <rect x="280" y="102" width="20" height="4" rx="2" fill="#047857" />
            <rect x="280" y="112" width="20" height="4" rx="2" fill="#6B7280" fillOpacity="0.45" />
            <rect x="280" y="122" width="16" height="4" rx="2" fill="#6B7280" fillOpacity="0.45" />
          </svg>

          <h1 className="text-2xl sm:text-3xl font-semibold leading-snug text-white text-center lg:text-left">
            Organized catalog, smooth circulation, accurate records.
          </h1>
          <p className="mt-3 text-sm text-[#D1FAE5]/90 max-w-md leading-relaxed text-center lg:text-left">
            Manage daily book issues, returns, member profiles, overdue fines, and library reports from one unified workspace.
          </p>

          <div className="mt-6 flex flex-wrap justify-center lg:justify-start gap-2.5">
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#047857]/60 text-[#D1FAE5] border border-[#6EE7B7]/25">
              Catalog &amp; ISBN Control
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#047857]/60 text-[#D1FAE5] border border-[#6EE7B7]/25">
              Atomic Issue &amp; Return
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#047857]/60 text-[#D1FAE5] border border-[#6EE7B7]/25">
              Fine Ledger &amp; Reports
            </span>
          </div>
        </div>

        <p className="relative text-xs text-[#D1FAE5]/75 hidden lg:block">
          Authorized Library Staff Access Only
        </p>
      </div>

      {/* Right Login Form Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#E5E7EB] shadow-md p-7 sm:p-9 animate-page-enter">
          <div className="mb-7">
            <h2 className="text-2xl font-semibold text-[#1F2937]">Admin Sign In</h2>
            <p className="text-sm text-[#6B7280] mt-1">
              Enter your administrator credentials to access the dashboard.
            </p>
          </div>

          {apiError && (
            <div className="mb-5">
              <NotificationBanner
                type="error"
                message={apiError}
                onDismiss={() => setApiError('')}
              />
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label
                htmlFor="username"
                className="block text-sm font-medium text-[#1F2937] mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (fieldErrors.username) {
                      setFieldErrors((prev) => ({ ...prev, username: '' }));
                    }
                  }}
                  placeholder="Enter your username"
                  className={`w-full pl-10 pr-3.5 py-2.5 rounded-lg border text-sm text-[#1F2937] bg-white focus:outline-none focus:ring-2 transition-colors ${
                    fieldErrors.username
                      ? 'border-[#DC2626] focus:ring-red-200'
                      : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                  }`}
                />
              </div>
              {fieldErrors.username && (
                <p className="mt-1.5 text-xs text-[#DC2626]">{fieldErrors.username}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-[#1F2937] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: '' }));
                    }
                  }}
                  placeholder="Enter your password"
                  className={`w-full pl-10 pr-10 py-2.5 rounded-lg border text-sm text-[#1F2937] bg-white focus:outline-none focus:ring-2 transition-colors ${
                    fieldErrors.password
                      ? 'border-[#DC2626] focus:ring-red-200'
                      : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1.5 text-xs text-[#DC2626]">{fieldErrors.password}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-lg bg-[#047857] hover:bg-[#064E3B] active:scale-[0.99] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-150 shadow-xs cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
