import { useState, type ReactNode } from 'react';
import {
  ClipboardCheck,
  Database,
  Gauge,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  X,
} from 'lucide-react';
import type { AppRoute } from '../types/instrument';
import { formatDisplayDate, getTodayIso } from '../utils/dateUtils';

interface SidebarLayoutProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  dueCount: number;
  overdueCount: number;
  totalCount: number;
  pageTitle: string;
  pageSubtitle: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function SidebarLayout({
  activeRoute,
  onNavigate,
  dueCount,
  overdueCount,
  totalCount,
  pageTitle,
  pageSubtitle,
  headerActions,
  children,
}: SidebarLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const navItems: Array<{
    id: AppRoute;
    label: string;
    icon: typeof ClipboardCheck;
    count?: number;
    urgent?: boolean;
  }> = [
    {
      id: 'dashboard',
      label: 'Calibration Due',
      icon: ClipboardCheck,
      count: dueCount,
      urgent: overdueCount > 0,
    },
    {
      id: 'register',
      label: 'Add Instrument',
      icon: PlusCircle,
    },
    {
      id: 'registry',
      label: 'All Instruments',
      icon: Database,
      count: totalCount,
    },
  ];

  const handleSelectRoute = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex print:block print:bg-white">
      {/* Mobile overlay backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        aria-label="Primary navigation"
        className={`no-print fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200 bg-white transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-[72px]' : 'w-[256px]'} shrink-0`}
      >
        {/* Brand Row */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
          <button
            type="button"
            onClick={() => handleSelectRoute('dashboard')}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#0F294A] text-white">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </span>
            {!collapsed && (
              <span className="font-[var(--font-display)] text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap truncate">
                CalibTrack QC
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectRoute(item.id)}
                title={collapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-[#0F172A]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  {!collapsed && (
                    <span className="whitespace-nowrap truncate">{item.label}</span>
                  )}
                </span>
                {!collapsed && typeof item.count === 'number' && (
                  <span
                    className={`ml-2 rounded px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                      isActive
                        ? 'bg-white/15 text-white'
                        : item.urgent && item.count > 0
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Utility: Shop-Floor Date & Desktop Collapse */}
        <div className="border-t border-slate-200 p-3 space-y-2">
          {!collapsed && (
            <div className="px-2 py-1 text-xs text-slate-500">
              <div className="font-medium text-slate-700">Shop-Floor Date</div>
              <div className="font-mono tabular-nums text-slate-600 mt-0.5">
                {formatDisplayDate(getTodayIso())}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="hidden lg:flex w-full items-center justify-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span className="whitespace-nowrap">Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Contextual Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight text-[#0F172A] truncate">
                {pageTitle}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {pageSubtitle}
              </p>
            </div>
          </div>

          {headerActions && (
            <div className="flex items-center gap-2.5 shrink-0">{headerActions}</div>
          )}
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto print:p-0 print:max-w-none">
          {children}
        </main>
      </div>
    </div>
  );
}
