import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Loader2, Lock } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AuthLayout } from '../components/auth/AuthLayout';
import { PasswordInput } from '../components/auth/PasswordInput';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiError } from '../utils/formatters';

export function LoginPage() {
  const { user, login } = useAuth();
  const toast = useToast();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Please enter your email or username and password.');
      return;
    }
    setLoading(true);
    try {
      await login({ username: username.trim(), password });
      toast.success('Welcome back', 'Signed in to InvoiceGuard AI.');
    } catch (err) {
      setError(extractApiError(err, 'Invalid email/username or password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your InvoiceGuard AI workspace with your staff credentials."
    >
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#F04438]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </motion.div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-ident" className="mb-1.5 block text-xs font-semibold text-[#172B4D]">
            Email or Username <span className="text-[#F04438]">*</span>
          </label>
          <input
            id="login-ident"
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="name@organization.gov or staff username"
            className="h-11 w-full rounded-xl border border-[#E6EAF0] bg-white px-3.5 text-sm text-[#172B4D] placeholder:text-[#667085]/60 focus:border-[#4169E1] focus:ring-2 focus:ring-[#4169E1]/15 focus:outline-none"
          />
        </div>

        <PasswordInput
          id="login-password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          rightSlot={
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-[#4169E1] hover:underline"
            >
              Forgot password?
            </Link>
          }
        />

        <label className="flex items-center gap-2 pt-0.5 text-xs text-[#667085]">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="rounded border-[#E6EAF0] text-[#4169E1]"
          />
          Keep me signed in on this device
        </label>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#4169E1] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#3558C8] disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
          {loading ? 'Signing in...' : 'Sign In'}
          {!loading && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>

      <div className="mt-6 border-t border-[#E6EAF0] pt-5 text-center text-xs text-[#667085]">
        Need an Accounts Payable account?{' '}
        <Link to="/signup" className="font-semibold text-[#4169E1] hover:underline">
          Create Account
        </Link>
      </div>
    </AuthLayout>
  );
}
