import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExceptionsPage } from './pages/ExceptionsPage';
import { InvoiceReviewPage } from './pages/InvoiceReviewPage';
import { InvoicesListPage } from './pages/InvoicesListPage';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage } from './pages/SettingsPage';
import { UploadInvoicePage } from './pages/UploadInvoicePage';
import { VendorDetailPage } from './pages/VendorDetailPage';
import { VendorsPage } from './pages/VendorsPage';

function ProtectedShell({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#4F46E5] border-t-transparent" />
          <p className="text-xs font-medium text-[#64748B]">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <AppShell>{children}</AppShell>;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedShell>
                  <DashboardPage />
                </ProtectedShell>
              }
            />
            <Route
              path="/upload"
              element={
                <ProtectedShell>
                  <UploadInvoicePage />
                </ProtectedShell>
              }
            />
            <Route
              path="/invoices"
              element={
                <ProtectedShell>
                  <InvoicesListPage pendingOnly={false} />
                </ProtectedShell>
              }
            />
            <Route
              path="/pending-review"
              element={
                <ProtectedShell>
                  <InvoicesListPage pendingOnly />
                </ProtectedShell>
              }
            />
            <Route
              path="/invoices/:id/review"
              element={
                <ProtectedShell>
                  <InvoiceReviewPage />
                </ProtectedShell>
              }
            />
            <Route
              path="/exceptions"
              element={
                <ProtectedShell>
                  <ExceptionsPage />
                </ProtectedShell>
              }
            />
            <Route
              path="/vendors"
              element={
                <ProtectedShell>
                  <VendorsPage />
                </ProtectedShell>
              }
            />
            <Route
              path="/vendors/:id"
              element={
                <ProtectedShell>
                  <VendorDetailPage />
                </ProtectedShell>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedShell>
                  <AnalyticsPage />
                </ProtectedShell>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedShell>
                  <SettingsPage />
                </ProtectedShell>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
    </MotionConfig>
  );
}
