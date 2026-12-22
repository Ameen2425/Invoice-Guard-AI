import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/auth/AuthLayout';
import { authApi } from '../services/api';
import { extractApiError } from '../utils/formatters';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(extractApiError(err, 'Unable to process password reset request.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your registered work email and we will send you a password reset link."
    >
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#F04438]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {sent ? (
        <div className="space-y-4 py-2 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#12B76A]" />
          <p className="text-sm font-semibold text-[#172B4D]">Check your email</p>
          <p className="text-xs leading-relaxed text-[#667085]">
            If an account matches <strong>{email}</strong>, a password reset link has been sent.
          </p>
          <Link
            to="/login"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#4169E1] px-5 text-xs font-semibold text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="mb-1.5 block text-xs font-semibold text-[#172B4D]">
              Work Email Address <span className="text-[#F04438]">*</span>
            </label>
            <input
              id="reset-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@organization.gov"
              className="h-11 w-full rounded-xl border border-[#E6EAF0] bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#4169E1] focus:ring-2 focus:ring-[#4169E1]/15 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#4169E1] px-4 text-sm font-semibold text-white shadow-xs hover:bg-[#3558C8] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            {loading ? 'Sending...' : 'Send Reset Link'}
          </button>
          <Link
            to="/login"
            className="inline-flex w-full items-center justify-center gap-1 text-xs font-semibold text-[#4169E1] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </Link>
        </form>
      )}
    </AuthLayout>
  );
}
