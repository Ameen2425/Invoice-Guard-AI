import { MotionConfig } from 'framer-motion';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ThemeProvider } from './hooks/useTheme';
import { ToastProvider } from './hooks/useToast';

const LandingPage = lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import('./pages/SignupPage').then((m) => ({ default: m.SignupPage })));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const UploadInvoicePage = lazy(() => import('./pages/UploadInvoicePage').then((m) => ({ default: m.UploadInvoicePage })));
const InvoicesListPage = lazy(() => import('./pages/InvoicesListPage').then((m) => ({ default: m.InvoicesListPage })));
const InvoiceReviewPage = lazy(() => import('./pages/InvoiceReviewPage').then((m) => ({ default: m.InvoiceReviewPage })));
const ExceptionsPage = lazy(() => import('./pages/ExceptionsPage').then((m) => ({ default: m.ExceptionsPage })));
const RiskIntelligencePage = lazy(() => import('./pages/RiskIntelligencePage').then((m) => ({ default: m.RiskIntelligencePage })));
const ProcurementMatchingPage = lazy(() => import('./pages/ProcurementMatchingPage').then((m) => ({ default: m.ProcurementMatchingPage })));
const ApprovalsPage = lazy(() => import('./pages/ApprovalsPage').then((m) => ({ default: m.ApprovalsPage })));
const VendorsPage = lazy(() => import('./pages/VendorsPage').then((m) => ({ default: m.VendorsPage })));
const VendorDetailPage = lazy(() => import('./pages/VendorDetailPage').then((m) => ({ default: m.VendorDetailPage })));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const AuditLogPage = lazy(() => import('./pages/AuditLogPage').then((m) => ({ default: m.AuditLogPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

function PageLoader() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-7 w-7 animate-spin rounded-full border-3 border-[#4169E1] border-t-transparent" />
        <p className="text-xs font-medium text-[#667085]">Loading workspace...</p>
      </div>
    </div>
  );
}

function ProtectedShell({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#4169E1] border-t-transparent" />
          <p className="text-xs font-medium text-[#667085]">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AppShell>
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </AppShell>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignupPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/dashboard" element={<ProtectedShell><DashboardPage /></ProtectedShell>} />
                  <Route path="/upload" element={<ProtectedShell><UploadInvoicePage /></ProtectedShell>} />
                  <Route path="/invoices" element={<ProtectedShell><InvoicesListPage pendingOnly={false} /></ProtectedShell>} />
                  <Route path="/pending-review" element={<ProtectedShell><InvoicesListPage pendingOnly /></ProtectedShell>} />
                  <Route path="/invoices/:id/review" element={<ProtectedShell><InvoiceReviewPage /></ProtectedShell>} />
                  <Route path="/exceptions" element={<ProtectedShell><ExceptionsPage /></ProtectedShell>} />
                  <Route path="/risk" element={<ProtectedShell><RiskIntelligencePage /></ProtectedShell>} />
                  <Route path="/procurement" element={<ProtectedShell><ProcurementMatchingPage /></ProtectedShell>} />
                  <Route path="/approvals" element={<ProtectedShell><ApprovalsPage /></ProtectedShell>} />
                  <Route path="/vendors" element={<ProtectedShell><VendorsPage /></ProtectedShell>} />
                  <Route path="/vendors/:id" element={<ProtectedShell><VendorDetailPage /></ProtectedShell>} />
                  <Route path="/analytics" element={<ProtectedShell><AnalyticsPage /></ProtectedShell>} />
                  <Route path="/audit" element={<ProtectedShell><AuditLogPage /></ProtectedShell>} />
                  <Route path="/settings" element={<ProtectedShell><SettingsPage /></ProtectedShell>} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
