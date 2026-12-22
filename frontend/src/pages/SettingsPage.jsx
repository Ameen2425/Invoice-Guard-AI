import { CheckCircle2, Cpu, Database, History, KeyRound, Save, ShieldCheck, Sliders, Sparkles, Trash2, User } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { CardSkeleton } from '../components/common/Skeleton';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { authApi, invoicesApi, validationApi } from '../services/api';
import { extractApiError, formatDateTime } from '../utils/formatters';

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [providerInfo, setProviderInfo] = useState(null);
  const [config, setConfig] = useState({
    rounding_tolerance: '0.05',
    duplicate_amount_tolerance: '0.05',
    low_confidence_threshold: 0.75,
    blur_threshold: 35.0,
    require_due_date: true,
    max_invoice_age_days: 365,
    future_date_grace_days: 7,
  });
  const [savingConfig, setSavingConfig] = useState(false);

  const [profile, setProfile] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    organization_name: '',
    department: '',
    job_title: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [authHistory, setAuthHistory] = useState([]);

  const [passwords, setPasswords] = useState({ old_password: '', new_password: '' });
  const [changingPass, setChangingPass] = useState(false);

  const [demoBusy, setDemoBusy] = useState(false);
  const [clearDemoOpen, setClearDemoOpen] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const [res, histRes] = await Promise.all([
        validationApi.getConfig(),
        authApi.history().catch(() => ({ data: { results: [] } })),
      ]);
      if (res.data.config) setConfig(res.data.config);
      if (res.data.extraction_provider) setProviderInfo(res.data.extraction_provider);
      setAuthHistory(histRes.data?.results || histRes.data || []);
    } catch (err) {
      toast.error('Failed to load settings', extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (user) {
      setProfile({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        phone_number: user.phone_number || '',
        organization_name: user.organization_name || '',
        department: user.department || '',
        job_title: user.job_title || '',
      });
    }
  }, [user]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await validationApi.updateConfig({
        ...config,
        low_confidence_threshold: Number(config.low_confidence_threshold),
        blur_threshold: Number(config.blur_threshold),
        max_invoice_age_days: Number(config.max_invoice_age_days),
        future_date_grace_days: Number(config.future_date_grace_days),
      });
      setConfig(res.data.config);
      toast.success('Validation rules updated', 'New thresholds apply to subsequent extractions & edits.');
    } catch (err) {
      toast.error('Failed to save rules', extractApiError(err));
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await authApi.updateMe(profile);
      await refreshUser();
      toast.success('Profile updated', 'Staff profile details saved.');
    } catch (err) {
      toast.error('Update failed', extractApiError(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setChangingPass(true);
    try {
      await authApi.changePassword(passwords);
      setPasswords({ old_password: '', new_password: '' });
      toast.success('Password updated', 'Use your new password next time you sign in.');
    } catch (err) {
      toast.error('Password update failed', extractApiError(err));
    } finally {
      setChangingPass(false);
    }
  };

  const handleGenerateDemo = async () => {
    setDemoBusy(true);
    try {
      const res = await invoicesApi.generateDemoSamples();
      toast.success(
        'Demo sample documents created',
        `${res.data.count} sample invoices processed via real OCR & validation.`
      );
    } catch (err) {
      toast.error('Failed to generate demo samples', extractApiError(err));
    } finally {
      setDemoBusy(false);
    }
  };

  const handleClearDemo = async () => {
    setDemoBusy(true);
    try {
      const res = await invoicesApi.clearDemoSamples();
      setClearDemoOpen(false);
      toast.success('Demo samples cleared', `Removed ${res.data.deleted} demo sample invoice(s).`);
    } catch (err) {
      toast.error('Failed to remove demo samples', extractApiError(err));
    } finally {
      setDemoBusy(false);
    }
  };

  if (loading) return <CardSkeleton height="h-96" />;

  return (
    <div className="space-y-6">
      <p className="text-sm text-[#667085]">
        Configure business validation thresholds, inspect AI/OCR extraction engine status, manage
        account security, or seed clearly-labelled demo test documents.
      </p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Validation Engine Configuration */}
        <form
          onSubmit={handleSaveConfig}
          className="space-y-4 rounded-xl border border-[#E6EAF0] bg-white p-5"
        >
          <div className="flex items-center justify-between border-b border-[#E6EAF0] pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4.5 w-4.5 text-[#4169E1]" />
              <h2 className="text-sm font-semibold text-[#172B4D]">Validation Rules &amp; Thresholds</h2>
            </div>
            <button
              type="submit"
              disabled={savingConfig}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4169E1] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3558C8] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {savingConfig ? 'Saving...' : 'Save Rules'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">
                Financial Rounding Tolerance ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={config.rounding_tolerance}
                onChange={(e) => setConfig({ ...config, rounding_tolerance: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm tabular-nums focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">
                Duplicate Amount Tolerance ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={config.duplicate_amount_tolerance}
                onChange={(e) => setConfig({ ...config, duplicate_amount_tolerance: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm tabular-nums focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">
                Low Confidence Threshold (0–1)
              </label>
              <input
                type="number"
                step="0.05"
                min="0.1"
                max="0.99"
                value={config.low_confidence_threshold}
                onChange={(e) => setConfig({ ...config, low_confidence_threshold: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm tabular-nums focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">
                Minimum Scan Clarity (0–100)
              </label>
              <input
                type="number"
                step="1"
                min="5"
                max="95"
                value={config.blur_threshold}
                onChange={(e) => setConfig({ ...config, blur_threshold: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm tabular-nums focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">
                Max Stale Invoice Age (Days)
              </label>
              <input
                type="number"
                min="30"
                value={config.max_invoice_age_days}
                onChange={(e) => setConfig({ ...config, max_invoice_age_days: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm tabular-nums focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">
                Future Date Grace (Days)
              </label>
              <input
                type="number"
                min="0"
                value={config.future_date_grace_days}
                onChange={(e) => setConfig({ ...config, future_date_grace_days: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm tabular-nums focus:border-[#4169E1] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 pt-1 text-xs font-medium text-[#172B4D]">
            <input
              type="checkbox"
              checked={Boolean(config.require_due_date)}
              onChange={(e) => setConfig({ ...config, require_due_date: e.target.checked })}
              className="rounded border-[#E6EAF0]"
            />
            Require Due Date on all supplier invoices
          </label>
        </form>

        {/* Extraction Provider Status & Demo Data Controls */}
        <div className="space-y-6">
          <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
            <div className="mb-3 flex items-center gap-2 border-b border-[#E6EAF0] pb-3">
              <Cpu className="h-4.5 w-4.5 text-[#4169E1]" />
              <h2 className="text-sm font-semibold text-[#172B4D]">AI &amp; OCR Extraction Provider</h2>
            </div>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#667085]">Active Engine</dt>
                <dd className="font-semibold text-[#172B4D]">{providerInfo?.active_provider}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#667085]">Configured Mode</dt>
                <dd className="rounded bg-[#EEF4FF] px-2 py-0.5 font-medium text-[#4169E1]">
                  {providerInfo?.configured_mode} ({providerInfo?.active_mode})
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#667085]">Gemini API Key (.env)</dt>
                <dd className="font-medium text-[#172B4D]">
                  {providerInfo?.gemini_configured ? 'Configured' : 'Not configured (using Local OCR)'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#667085]">OpenAI API Key (.env)</dt>
                <dd className="font-medium text-[#172B4D]">
                  {providerInfo?.openai_configured ? 'Configured' : 'Not configured'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#E6EAF0] bg-white p-5">
            <div className="mb-2 flex items-center gap-2">
              <Database className="h-4.5 w-4.5 text-[#4169E1]" />
              <h2 className="text-sm font-semibold text-[#172B4D]">Demo Test Suite Fixtures</h2>
            </div>
            <p className="text-xs leading-relaxed text-[#667085]">
              Generate 5 real PDF &amp; blurry PNG test documents (Normal, Missing Info, Blurry Scan,
              Normalized Duplicate, and Incorrect Total) processed through the live OCR &amp; validation
              pipeline. All generated records are clearly tagged <strong>DEMO SAMPLE</strong>.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={demoBusy}
                onClick={handleGenerateDemo}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#4169E1] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3558C8] disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {demoBusy ? 'Processing...' : 'Generate 5 Sample Invoices'}
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => setClearDemoOpen(true)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-[#F04438] hover:bg-red-100 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Demo Samples
              </button>
            </div>
          </div>
        </div>

        {/* Staff Profile */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-xl border border-[#E6EAF0] bg-white p-5"
        >
          <div className="flex items-center justify-between border-b border-[#E6EAF0] pb-3">
            <div className="flex items-center gap-2">
              <User className="h-4.5 w-4.5 text-[#4169E1]" />
              <h2 className="text-sm font-semibold text-[#172B4D]">Staff Profile</h2>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6EAF0] bg-white px-3 py-1.5 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
            >
              <Save className="h-3.5 w-3.5" />
              {savingProfile ? 'Saving...' : 'Update Profile'}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">First Name</label>
              <input
                type="text"
                value={profile.first_name}
                onChange={(e) => setProfile({ ...profile, first_name: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">Last Name</label>
              <input
                type="text"
                value={profile.last_name}
                onChange={(e) => setProfile({ ...profile, last_name: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">Department</label>
              <input
                type="text"
                value={profile.department}
                onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">Job Title</label>
              <input
                type="text"
                value={profile.job_title}
                onChange={(e) => setProfile({ ...profile, job_title: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">Organization</label>
              <input
                type="text"
                value={profile.organization_name}
                onChange={(e) => setProfile({ ...profile, organization_name: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">Work Email</label>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#172B4D]">Phone Number</label>
              <input
                type="tel"
                value={profile.phone_number}
                onChange={(e) => setProfile({ ...profile, phone_number: e.target.value })}
                placeholder="+919876543210"
                className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm tabular-nums focus:border-[#4169E1] focus:outline-none"
              />
            </div>
          </div>
        </form>

        {/* Account Security & Sign-In History */}
        <div className="space-y-4 rounded-xl border border-[#E6EAF0] bg-white p-5">
          <div className="flex items-center gap-2 border-b border-[#E6EAF0] pb-3">
            <ShieldCheck className="h-4.5 w-4.5 text-[#4169E1]" />
            <h2 className="text-sm font-semibold text-[#172B4D]">Account Security &amp; Sessions</h2>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#E6EAF0] bg-[#F7F9FC] px-3.5 py-3 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-[#172B4D]">
              <KeyRound className="h-4 w-4 text-[#4169E1]" />
              Email / Username + Password (JWT)
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#12B76A]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Active
            </span>
          </div>
          {authHistory.length > 0 && (
            <div className="border-t border-[#E6EAF0] pt-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#172B4D]">
                <History className="h-3.5 w-3.5 text-[#667085]" />
                Recent Sign-in Activity
              </p>
              <div className="max-h-36 space-y-1.5 overflow-y-auto text-[11px]">
                {authHistory.slice(0, 6).map((h) => (
                  <div key={h.id} className="flex items-center justify-between text-[#667085]">
                    <span>
                      <strong className="text-[#172B4D]">{h.method}</strong> · {h.status}
                    </span>
                    <span>{formatDateTime(h.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Change Password */}
        <form
          onSubmit={handleChangePassword}
          className="space-y-4 rounded-xl border border-[#E6EAF0] bg-white p-5"
        >
          <div className="flex items-center gap-2 border-b border-[#E6EAF0] pb-3">
            <KeyRound className="h-4.5 w-4.5 text-[#4169E1]" />
            <h2 className="text-sm font-semibold text-[#172B4D]">Security &amp; Password</h2>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#172B4D]">Current Password</label>
            <input
              type="password"
              required
              value={passwords.old_password}
              onChange={(e) => setPasswords({ ...passwords, old_password: e.target.value })}
              className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#172B4D]">New Password (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={passwords.new_password}
              onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
              className="h-9.5 w-full rounded-lg border border-[#E6EAF0] px-3 text-sm focus:border-[#4169E1] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={changingPass}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#172B4D] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {changingPass ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      <ConfirmModal
        open={clearDemoOpen}
        title="Remove Demo Sample Invoices"
        description="This deletes only invoices tagged as Demo Sample and leaves real uploaded documents untouched."
        confirmLabel="Remove Demo Samples"
        variant="danger"
        loading={demoBusy}
        onConfirm={handleClearDemo}
        onClose={() => setClearDemoOpen(false)}
      />
    </div>
  );
}
