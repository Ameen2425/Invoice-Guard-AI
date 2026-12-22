import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileText,
  GitCompare,
  GitPullRequest,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { invoicesApi, validationApi, vendorsApi } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';
import { ExceptionTypeBadge } from '../common/StatusBadge';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, end: true },
  { label: 'Upload Invoice', to: '/upload', icon: UploadCloud },
  { label: 'All Invoices', to: '/invoices', icon: FileText },
  { label: 'Pending Review', to: '/pending-review', icon: ClipboardCheck },
  { label: 'Exceptions & Duplicates', to: '/exceptions', icon: AlertTriangle },
  { label: 'Risk Intelligence', to: '/risk', icon: ShieldAlert },
  { label: 'Procurement & Matching', to: '/procurement', icon: GitCompare },
  { label: 'Approvals', to: '/approvals', icon: GitPullRequest },
  { label: 'Vendors', to: '/vendors', icon: Building2 },
  { label: 'Analytics', to: '/analytics', icon: BarChart3 },
  { label: 'Audit Log', to: '/audit', icon: ShieldCheck },
  { label: 'Settings', to: '/settings', icon: Settings },
];

const ROUTE_META = [
  { match: /^\/dashboard/, title: 'Dashboard', crumbs: ['Home', 'Overview'] },
  { match: /^\/upload/, title: 'Upload Invoice', crumbs: ['Home', 'Upload Invoice'] },
  { match: /^\/invoices\/\d+\/review/, title: 'Invoice Review', crumbs: ['Home', 'Invoices', 'Review'] },
  { match: /^\/invoices/, title: 'All Invoices', crumbs: ['Home', 'All Invoices'] },
  { match: /^\/pending-review/, title: 'Pending Review', crumbs: ['Home', 'Pending Review'] },
  { match: /^\/exceptions/, title: 'Exceptions & Duplicates', crumbs: ['Home', 'Exceptions & Duplicates'] },
  { match: /^\/risk/, title: 'Risk Intelligence', crumbs: ['Home', 'Risk Intelligence'] },
  { match: /^\/procurement/, title: 'Procurement & 3-Way Matching', crumbs: ['Home', 'Procurement & Matching'] },
  { match: /^\/approvals/, title: 'Approval Workflows', crumbs: ['Home', 'Approvals'] },
  { match: /^\/vendors\/\d+/, title: 'Vendor Profile', crumbs: ['Home', 'Vendors', 'Details'] },
  { match: /^\/vendors/, title: 'Vendors', crumbs: ['Home', 'Vendors'] },
  { match: /^\/analytics/, title: 'Analytics & Reports', crumbs: ['Home', 'Analytics'] },
  { match: /^\/audit/, title: 'Immutable Audit Log', crumbs: ['Home', 'Governance', 'Audit Log'] },
  { match: /^\/settings/, title: 'Settings', crumbs: ['Home', 'Settings'] },
];

function SidebarNav({ collapsed, isMobile = false, openExcCount, onCloseMobile, onToggleCollapse }) {
  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-[#E6EAF0] px-4">
        <Link to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4169E1] text-white shadow-xs">
            <ShieldCheck className="h-5 w-5" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-[#172B4D]">InvoiceGuard AI</p>
              <p className="truncate text-[11px] font-medium text-[#667085]">Enterprise AP Platform</p>
            </div>
          )}
        </Link>
        {isMobile ? (
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-[#667085] hover:bg-slate-100 hover:text-[#172B4D]"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={onToggleCollapse}
            className="hidden rounded-lg p-1.5 text-[#667085] hover:bg-slate-100 hover:text-[#172B4D] lg:inline-flex"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const showExcBadge = item.to === '/exceptions' && openExcCount > 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={collapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                `group flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#EEF4FF] text-[#4169E1]'
                    : 'text-[#667085] hover:bg-[#F7F9FC] hover:text-[#172B4D]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4.5 w-4.5 shrink-0 ${
                      isActive ? 'text-[#4169E1]' : 'text-[#667085] group-hover:text-[#172B4D]'
                    }`}
                  />
                  {(!collapsed || isMobile) && (
                    <>
                      <span className="flex-1 truncate">{item.label}</span>
                      {showExcBadge && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-[#F79009] tabular-nums">
                          {openExcCount}
                        </span>
                      )}
                    </>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-[#E6EAF0] p-3">
        {(!collapsed || isMobile) ? (
          <div className="rounded-xl border border-[#E6EAF0] bg-[#F7F9FC] p-3">
            <p className="text-xs font-semibold text-[#172B4D]">Human-in-the-Loop</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#667085]">
              AI extracts &amp; validates; final AP sign-off remains under staff control.
            </p>
          </div>
        ) : (
          <div className="flex justify-center" title="Human approval required for all payments">
            <ShieldCheck className="h-5 w-5 text-[#4169E1]" />
          </div>
        )}
      </div>
    </div>
  );
}

export function AppShell({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [openExcCount, setOpenExcCount] = useState(0);

  // Global Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState({ invoices: [], vendors: [] });
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const routeMeta = ROUTE_META.find((r) => r.match.test(location.pathname)) || {
    title: 'InvoiceGuard AI',
    crumbs: ['Home'],
  };

  // Close drawers & dropdowns on navigation
  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
    setNotifOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  // Fetch active open exceptions count for badge & notification popover
  useEffect(() => {
    let active = true;
    const loadAlerts = async () => {
      try {
        const res = await validationApi.listExceptions({ resolved: 'false', page_size: 6 });
        if (!active) return;
        setNotifications(res.data.results || []);
        setOpenExcCount(res.data.summary_counts?.total_open ?? (res.data.count || 0));
      } catch {
        // Silent fallback on transient auth transitions
      }
    };
    loadAlerts();
    return () => {
      active = false;
    };
  }, [location.pathname]);

  // Debounced global search across Invoices and Vendors
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults({ invoices: [], vendors: [] });
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const [invRes, venRes] = await Promise.all([
          invoicesApi.list({ search: q, page_size: 5 }),
          vendorsApi.list({ search: q, page_size: 4 }),
        ]);
        setSearchResults({
          invoices: invRes.data.results || [],
          vendors: venRes.data.results || [],
        });
        setSearchOpen(true);
      } catch {
        // Ignore
      } finally {
        setSearching(false);
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Outside click handler for popovers
  useEffect(() => {
    const onClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleGlobalSearchSubmit = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchOpen(false);
    navigate(`/invoices?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  const initials =
    `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`.toUpperCase() ||
    user?.username?.slice(0, 2).toUpperCase() ||
    'AP';

  return (
    <div className="flex min-h-screen bg-[#F7F9FC] text-[#172B4D]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#E6EAF0] bg-white transition-all duration-200 lg:block ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">
          <SidebarNav
            collapsed={collapsed}
            openExcCount={openExcCount}
            onCloseMobile={() => setMobileOpen(false)}
            onToggleCollapse={() => setCollapsed((c) => !c)}
          />
        </div>
      </aside>

      {/* Mobile Hamburger Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-slate-900/40"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="relative z-10 h-full w-72 max-w-[85vw] border-r border-[#E6EAF0] bg-white shadow-xl"
            >
              <SidebarNav
                collapsed={false}
                isMobile
                openExcCount={openExcCount}
                onCloseMobile={() => setMobileOpen(false)}
                onToggleCollapse={() => setCollapsed((c) => !c)}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E6EAF0] bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6EAF0] bg-white text-[#172B4D] hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="hidden items-center gap-1 text-[11px] font-medium text-[#667085] sm:flex">
                {routeMeta.crumbs.map((crumb, idx) => (
                  <span key={crumb} className="inline-flex items-center gap-1">
                    {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-400" />}
                    <span className={idx === routeMeta.crumbs.length - 1 ? 'text-[#4169E1]' : ''}>
                      {crumb}
                    </span>
                  </span>
                ))}
              </div>
              <h1 className="truncate text-base font-semibold text-[#172B4D] sm:text-lg">
                {routeMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Help Guide Link */}
            <Link
              to="/settings"
              title="Validation rules, auth methods & help"
              aria-label="Help and settings"
              className="hidden h-9 w-9 items-center justify-center rounded-lg border border-[#E6EAF0] bg-white text-[#667085] hover:bg-[#F7F9FC] hover:text-[#4169E1] sm:inline-flex"
            >
              <HelpCircle className="h-4.5 w-4.5" />
            </Link>

            {/* Global Search */}
            <div ref={searchRef} className="relative hidden md:block md:w-72 lg:w-80">
              <form onSubmit={handleGlobalSearchSubmit}>
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => searchQuery.trim().length >= 2 && setSearchOpen(true)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search invoices, vendors, PO#..."
                  aria-label="Global search"
                  className="h-9 w-full rounded-lg border border-[#E6EAF0] bg-[#F7F9FC] pr-3 pl-9 text-sm text-[#172B4D] placeholder:text-slate-400 focus:border-[#4169E1] focus:bg-white focus:ring-2 focus:ring-[#4169E1]/15 focus:outline-none"
                />
              </form>

              {searchOpen && (
                <div className="absolute right-0 left-0 mt-1.5 max-h-96 overflow-y-auto rounded-xl border border-[#E6EAF0] bg-white p-2 shadow-lg">
                  {searching ? (
                    <p className="px-3 py-2 text-xs text-[#667085]">Searching records...</p>
                  ) : searchResults.invoices.length === 0 && searchResults.vendors.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-[#667085]">
                      No matches for &ldquo;{searchQuery}&rdquo;. Press Enter to search all invoices.
                    </p>
                  ) : (
                    <>
                      {searchResults.invoices.length > 0 && (
                        <div>
                          <p className="px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[#667085] uppercase">
                            Invoices
                          </p>
                          {searchResults.invoices.map((inv) => (
                            <button
                              key={inv.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                navigate(`/invoices/${inv.id}/review`);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-[#172B4D]">
                                  {inv.invoice_number || inv.original_filename}
                                </p>
                                <p className="truncate text-[11px] text-[#667085]">
                                  {inv.vendor_name || 'Unidentified vendor'}
                                </p>
                              </div>
                              <span className="ml-2 text-xs font-medium text-[#172B4D] tabular-nums">
                                {formatCurrency(inv.grand_total, inv.currency)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.vendors.length > 0 && (
                        <div className="mt-1 border-t border-[#E6EAF0] pt-1">
                          <p className="px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[#667085] uppercase">
                            Vendors
                          </p>
                          {searchResults.vendors.map((v) => (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => {
                                setSearchOpen(false);
                                navigate(`/vendors/${v.id}`);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
                            >
                              <span className="truncate text-xs font-medium text-[#172B4D]">{v.name}</span>
                              <span className="text-[11px] text-[#667085] tabular-nums">
                                {v.invoice_count} inv.
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Notifications Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                aria-label="Open exception notifications"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6EAF0] bg-white text-[#667085] hover:bg-slate-50 hover:text-[#172B4D]"
              >
                <Bell className="h-4.5 w-4.5" />
                {openExcCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F04438] px-1 text-[10px] font-bold text-white tabular-nums">
                    {openExcCount > 99 ? '99+' : openExcCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#E6EAF0] bg-white p-3 shadow-lg">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#172B4D]">
                      Active Validation Alerts ({openExcCount})
                    </p>
                    <Link
                      to="/exceptions"
                      className="text-xs font-medium text-[#4169E1] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#667085]">
                      No unresolved invoice exceptions.
                    </p>
                  ) : (
                    <div className="max-h-72 space-y-2 overflow-y-auto">
                      {notifications.map((exc) => (
                        <Link
                          key={exc.id}
                          to={`/invoices/${exc.invoice}/review`}
                          className="block rounded-lg border border-[#E6EAF0] p-2.5 hover:bg-slate-50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <ExceptionTypeBadge type={exc.exception_type} />
                            <span className="text-[11px] text-[#667085]">
                              {exc.invoice_number || `Invoice #${exc.invoice}`}
                            </span>
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-xs text-[#172B4D]">{exc.reason}</p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex h-9 items-center gap-2 rounded-lg border border-[#E6EAF0] bg-white pr-2.5 pl-1.5 hover:bg-slate-50"
              >
                <span className="flex h-6.5 w-6.5 items-center justify-center rounded-md bg-[#4169E1] text-xs font-semibold text-white">
                  {initials}
                </span>
                <span className="hidden max-w-28 truncate text-xs font-medium text-[#172B4D] sm:inline">
                  {user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#667085]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-[#E6EAF0] bg-white p-1.5 shadow-lg">
                  <div className="border-b border-[#E6EAF0] px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-[#172B4D]">
                      {user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username}
                    </p>
                    <p className="truncate text-xs text-[#667085]">{user?.email}</p>
                    <span className="mt-1.5 inline-block rounded bg-[#EEF4FF] px-2 py-0.5 text-[11px] font-medium text-[#4169E1]">
                      {user?.role_display || user?.role}
                    </span>
                  </div>
                  <Link
                    to="/settings"
                    className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#172B4D] hover:bg-slate-50"
                  >
                    <Settings className="h-4 w-4 text-[#667085]" />
                    Settings & Rules
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[#F04438] hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[2100px] flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:pb-6">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile quick navigation"
          className="fixed right-0 bottom-0 left-0 z-30 border-t border-[#E6EAF0] bg-white/95 backdrop-blur-xs pb-safe lg:hidden"
        >
          <div className="grid grid-cols-5">
            {[
              { label: 'Home', to: '/dashboard', icon: LayoutDashboard, end: true },
              { label: 'Upload', to: '/upload', icon: UploadCloud },
              { label: 'Invoices', to: '/invoices', icon: FileText },
              { label: 'Review', to: '/pending-review', icon: ClipboardCheck },
              { label: 'Alerts', to: '/exceptions', icon: AlertTriangle, badge: openExcCount },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium ${
                      isActive ? 'text-[#4169E1]' : 'text-[#667085]'
                    }`
                  }
                >
                  <Icon className="h-4.5 w-4.5" />
                  <span className="truncate">{item.label}</span>
                  {item.badge > 0 && (
                    <span className="absolute top-1.5 right-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F04438] px-1 text-[9px] font-bold text-white tabular-nums">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
