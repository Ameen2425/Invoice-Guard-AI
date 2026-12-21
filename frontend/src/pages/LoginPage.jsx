import { AlertCircle, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiError } from '../utils/formatters';

export function LoginPage() {
  const { user, login, register } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [regForm, setRegForm] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    department: 'City Council Accounts Payable',
    job_title: 'AP Clerk',
    password: '',
    password_confirm: '',
  });

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    if (!loginForm.username.trim() || !loginForm.password) {
      setError('Please enter both username and password.');
      return;
    }
    setLoading(true);
    try {
      await login(loginForm);
      toast.success('Signed in', 'Welcome back to InvoiceGuard AI.');
    } catch (err) {
      setError(extractApiError(err, 'Invalid username or password.'));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (regForm.password !== regForm.password_confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await register(regForm);
      toast.success('Account created', 'Signed in as Accounts Payable Clerk.');
    } catch (err) {
      setError(extractApiError(err, 'Unable to register account.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F8FAFC] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4F46E5] text-white shadow-sm">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">InvoiceGuard AI</h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Municipal Accounts Payable Extraction &amp; Verification Platform
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 grid grid-cols-2 rounded-lg bg-[#F8FAFC] p-1 border border-[#E5E7EB]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-md py-2 text-xs font-semibold transition ${
                mode === 'login' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#64748B] hover:text-[#111827]'
              }`}
            >
              Staff Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`rounded-md py-2 text-xs font-semibold transition ${
                mode === 'register' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#64748B] hover:text-[#111827]'
              }`}
            >
              Create Clerk Account
            </button>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#DC2626]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#111827]">Username</label>
                <input
                  type="text"
                  autoComplete="username"
                  value={loginForm.username}
                  onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                  placeholder="Enter your staff username"
                  className="h-10 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm text-[#111827] focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#111827]">Password</label>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  placeholder="Enter your password"
                  className="h-10 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm text-[#111827] focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15 focus:outline-none"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#4F46E5] px-4 text-sm font-medium text-white shadow-xs hover:bg-[#4338CA] disabled:opacity-60"
              >
                <Lock className="h-4 w-4" />
                {loading ? 'Signing in...' : 'Sign In to Workspace'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#111827]">First Name</label>
                  <input
                    type="text"
                    value={regForm.first_name}
                    onChange={(e) => setRegForm({ ...regForm, first_name: e.target.value })}
                    className="h-9.5 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm focus:border-[#4F46E5] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#111827]">Last Name</label>
                  <input
                    type="text"
                    value={regForm.last_name}
                    onChange={(e) => setRegForm({ ...regForm, last_name: e.target.value })}
                    className="h-9.5 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm focus:border-[#4F46E5] focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#111827]">Username</label>
                <input
                  type="text"
                  value={regForm.username}
                  onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                  className="h-9.5 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm focus:border-[#4F46E5] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#111827]">Work Email</label>
                <input
                  type="email"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="clerk@citycouncil.gov"
                  className="h-9.5 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm focus:border-[#4F46E5] focus:outline-none"
                  required
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#111827]">Password</label>
                  <input
                    type="password"
                    minLength={8}
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    className="h-9.5 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm focus:border-[#4F46E5] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#111827]">Confirm Password</label>
                  <input
                    type="password"
                    minLength={8}
                    value={regForm.password_confirm}
                    onChange={(e) => setRegForm({ ...regForm, password_confirm: e.target.value })}
                    className="h-9.5 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm focus:border-[#4F46E5] focus:outline-none"
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#4F46E5] px-4 text-sm font-medium text-white shadow-xs hover:bg-[#4338CA] disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                {loading ? 'Creating account...' : 'Create AP Staff Account'}
              </button>
            </form>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-[#64748B]">
          Protected municipal AP environment. Unauthorized document access is blocked.
        </p>
      </div>
    </div>
  );
}
