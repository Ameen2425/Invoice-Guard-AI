import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Loader2, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AuthLayout } from '../components/auth/AuthLayout';
import { PasswordInput } from '../components/auth/PasswordInput';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiError } from '../utils/formatters';

function getPasswordStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  const labels = ['Weak', 'Fair', 'Good', 'Strong'];
  const colors = ['bg-[#F04438]', 'bg-[#F79009]', 'bg-[#4169E1]', 'bg-[#12B76A]'];
  return {
    score,
    label: pw ? labels[Math.max(0, score - 1)] : '',
    color: pw ? colors[Math.max(0, score - 1)] : 'bg-slate-200',
  };
}

export function SignupPage() {
  const { user, register } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone_number: '',
    organization_name: 'City Council Finance',
    job_title: 'Accounts Payable Clerk',
    account_type: 'ap_clerk',
    password: '',
    password_confirm: '',
    terms_accepted: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdSuccess, setCreatedSuccess] = useState(false);

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);

  if (user && !createdSuccess) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
      setError('Please enter a valid work email address.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (form.password !== form.password_confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (!form.terms_accepted) {
      setError('Please accept the Terms of Service and Privacy Policy.');
      return;
    }

    const parts = form.full_name.trim().split(/\s+/);
    const first_name = parts[0] || '';
    const last_name = parts.slice(1).join(' ') || '';

    setLoading(true);
    try {
      await register({
        username: form.username.trim() || form.email.split('@')[0],
        email: form.email.trim(),
        phone_number: form.phone_number.trim() || null,
        first_name,
        last_name,
        organization_name: form.organization_name.trim(),
        job_title: form.job_title.trim(),
        account_type: form.account_type,
        terms_accepted: form.terms_accepted,
        password: form.password,
        password_confirm: form.password_confirm,
      });
      setCreatedSuccess(true);
      toast.success('Account created', 'Welcome to InvoiceGuard AI.');
    } catch (err) {
      setError(extractApiError(err, 'Unable to create account.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your AP account"
      subtitle="Register as AP Clerk or Finance Staff. Administrator privileges are provisioned by admins only."
    >
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#F04438]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </motion.div>
      )}

      {createdSuccess ? (
        <div className="space-y-4 py-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#12B76A]" />
          <p className="text-sm font-semibold text-[#172B4D]">Account created successfully!</p>
          <Link
            to="/"
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#4169E1] px-5 text-xs font-semibold text-white"
          >
            Continue to Dashboard
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Full Name *</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="Priya Sharma"
                className="h-10 w-full rounded-xl border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Username *</label>
              <input
                type="text"
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="priya_ap"
                className="h-10 w-full rounded-xl border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Work Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="priya@citycouncil.gov"
                className="h-10 w-full rounded-xl border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Phone (Optional)</label>
              <input
                type="tel"
                value={form.phone_number}
                onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                placeholder="+91 98765 43210"
                className="h-10 w-full rounded-xl border border-[#E6EAF0] px-3 text-sm tabular-nums focus:border-[#4169E1] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Organization</label>
              <input
                type="text"
                value={form.organization_name}
                onChange={(e) => setForm({ ...form, organization_name: e.target.value })}
                className="h-10 w-full rounded-xl border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Account Type</label>
              <select
                value={form.account_type}
                onChange={(e) => setForm({ ...form, account_type: e.target.value })}
                className="h-10 w-full rounded-xl border border-[#E6EAF0] bg-white px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              >
                <option value="ap_clerk">AP Clerk</option>
                <option value="staff">Finance Staff</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Designation</label>
            <input
              type="text"
              value={form.job_title}
              onChange={(e) => setForm({ ...form, job_title: e.target.value })}
              className="h-10 w-full rounded-xl border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <PasswordInput
              id="signup-password"
              label="Password"
              autoComplete="new-password"
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Min 8 characters"
            />
            <PasswordInput
              id="signup-password-confirm"
              label="Confirm Password"
              autoComplete="new-password"
              minLength={8}
              value={form.password_confirm}
              onChange={(e) => setForm({ ...form, password_confirm: e.target.value })}
              placeholder="Repeat password"
            />
          </div>

          {form.password && (
            <div className="space-y-1">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className={`h-1.5 rounded-full ${
                      strength.score >= n ? strength.color : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <p className="text-[11px] text-[#667085]">Password strength: {strength.label}</p>
            </div>
          )}

          <label className="flex items-start gap-2 pt-1 text-xs text-[#667085]">
            <input
              type="checkbox"
              checked={form.terms_accepted}
              onChange={(e) => setForm({ ...form, terms_accepted: e.target.checked })}
              className="mt-0.5 rounded border-[#E6EAF0] text-[#4169E1]"
            />
            <span>
              I accept the InvoiceGuard AI Terms of Service and Privacy Policy for financial records.
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#4169E1] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#3558C8] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            {loading ? 'Creating account...' : 'Create Account'}
          </button>

          <p className="pt-2 text-center text-xs text-[#667085]">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#4169E1] hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
