import React, { useState } from 'react';
import {
  AlertOctagon,
  Bell,
  Boxes,
  Building2,
  ChevronDown,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  Sun,
  Truck,
  Users,
  Briefcase,
  Factory,
  X,
} from 'lucide-react';
import type { NavModule, OperationsWorkspacePayload } from '../types/nexora.ts';
import { NexoraLogo } from './NexoraLogo.tsx';
import { formatRelativeTime } from './ui/Primitives.tsx';

interface ShellProps {
  workspace: OperationsWorkspacePayload;
  activeModule: NavModule;
  onSelectModule: (mod: NavModule) => void;
  onSelectOrg: (orgId: string) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  sseConnected: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavModule; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'workforce', label: 'Workforce', icon: Users },
  { id: 'orders', label: 'Orders & Logistics', icon: Truck },
  { id: 'suppliers', label: 'Suppliers', icon: Factory },
  { id: 'customers', label: 'Customers', icon: Briefcase },
  { id: 'alerts', label: 'Operational Alerts', icon: AlertOctagon },
  { id: 'intelligence', label: 'AI Intelligence', icon: Sparkles },
];

export const Shell: React.FC<ShellProps> = ({
  workspace,
  activeModule,
  onSelectModule,
  onSelectOrg,
  theme,
  onToggleTheme,
  onOpenSearch,
  sseConnected,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const openAlerts = workspace.alerts.filter((a) => a.status !== 'resolved');
  const activeNav = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  const handleNav = (id: NavModule) => {
    onSelectModule(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B] dark:text-[#E8EEF6]">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0B1320]/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Enterprise Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 lg:sticky lg:top-0 lg:h-screen flex flex-col bg-[#14233B] text-white border-r border-white/10 transition-[width,transform] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Row */}
        <div className="h-14 flex items-center justify-between px-4 border-b border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <NexoraLogo size={26} className="text-white shrink-0" />
            {!collapsed && (
              <span className="text-[15px] font-bold tracking-tight whitespace-nowrap">
                NEXORA
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:flex p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-md text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Organization Switcher */}
        <div className="px-3 py-3 border-b border-white/10 relative">
          <button
            type="button"
            onClick={() => setOrgMenuOpen((v) => !v)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md bg-[#1C3557] hover:bg-[#23416B] transition-colors text-left ${
              collapsed ? 'justify-center' : 'justify-between'
            }`}
            title={workspace.organization.name}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-[#18B6C9] shrink-0" />
              {!collapsed && (
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    {workspace.organization.name}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">
                    {workspace.organization.code}
                  </div>
                </div>
              )}
            </div>
            {!collapsed && <ChevronDown className="w-3.5 h-3.5 text-slate-300 shrink-0" />}
          </button>

          {orgMenuOpen && (
            <div className="absolute left-3 right-3 top-[calc(100%-4px)] z-50 bg-[#1C3557] border border-white/15 rounded-md shadow-xl overflow-hidden">
              {workspace.organizations.map((org) => (
                <button
                  key={org.id}
                  type="button"
                  onClick={() => {
                    onSelectOrg(org.id);
                    setOrgMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2.5 text-left hover:bg-white/10 transition-colors ${
                    org.id === workspace.organization.id ? 'bg-white/10' : ''
                  }`}
                >
                  <div className="text-xs font-semibold text-white truncate">{org.name}</div>
                  <div className="text-[11px] text-slate-300 truncate">
                    {org.code} · {org.region}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeModule;
            const alertCount = item.id === 'alerts' ? openAlerts.length : 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#3478F6] text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/8'
                } ${collapsed ? 'justify-center px-0' : 'justify-between'}`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && alertCount > 0 && (
                  <span className="font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded bg-[#DC4C4C] text-white">
                    {alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Stream Indicator (strictly real SSE telemetry) */}
        <div className="p-3 border-t border-white/10 text-[11px] text-slate-300">
          <div className={`flex items-center gap-2 ${collapsed ? 'justify-center' : ''}`}>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                sseConnected ? 'bg-[#16A36A]' : 'bg-[#E9A23B]'
              }`}
            />
            {!collapsed && (
              <span className="truncate">
                {sseConnected ? 'Live stream connected' : 'Reconnecting stream'}
              </span>
            )}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (3-zone clean enterprise header) */}
        <header className="sticky top-0 z-30 h-14 bg-white dark:bg-[#111D30] border-b border-[#14233B]/10 dark:border-white/10 px-4 lg:px-6 flex items-center justify-between gap-4">
          {/* Zone 1: Mobile Menu + Breadcrumbs */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-md text-[#14233B] dark:text-slate-200 hover:bg-[#14233B]/5 dark:hover:bg-white/10"
            >
              <Menu className="w-4 h-4" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs min-w-0">
              <span className="text-[#14233B]/55 dark:text-slate-400 hidden sm:inline truncate">
                {workspace.organization.name}
              </span>
              <span className="text-[#14233B]/35 dark:text-slate-600 hidden sm:inline">/</span>
              <span className="font-semibold text-[#14233B] dark:text-white truncate">
                {activeNav.label}
              </span>
            </nav>
          </div>

          {/* Zone 2: Global Command Search */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="hidden md:flex items-center justify-between gap-6 px-3 py-1.5 w-72 lg:w-80 rounded-md border border-[#14233B]/12 dark:border-white/12 bg-[#F4F7FB] dark:bg-[#0B1320] text-xs text-[#14233B]/60 dark:text-slate-400 hover:border-[#3478F6]/50 transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Search SKUs, orders, workforce...</span>
            </span>
            <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-[#111D30] border border-[#14233B]/10 dark:border-white/10">
              ⌘K
            </kbd>
          </button>

          {/* Zone 3: Action Controls (Search mobile, Notifications, Theme, User) */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search workspace"
              className="md:hidden p-2 rounded-md text-[#14233B]/70 dark:text-slate-300 hover:bg-[#14233B]/5 dark:hover:bg-white/10"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Notification Center */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Open notifications"
                className="relative p-2 rounded-md text-[#14233B]/75 dark:text-slate-300 hover:bg-[#14233B]/5 dark:hover:bg-white/10 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {openAlerts.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#DC4C4C]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#111D30] border border-[#14233B]/15 dark:border-white/15 rounded-lg shadow-xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#14233B]/10 dark:border-white/10">
                    <span className="text-xs font-semibold text-[#14233B] dark:text-white">
                      Operational Notifications ({openAlerts.length} open)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onSelectModule('alerts');
                      }}
                      className="text-xs font-medium text-[#3478F6] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#14233B]/5 dark:divide-white/5">
                    {openAlerts.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        All operational alerts are resolved.
                      </div>
                    ) : (
                      openAlerts.slice(0, 6).map((alert) => (
                        <button
                          key={alert.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            onSelectModule('alerts');
                          }}
                          className="w-full px-4 py-3 text-left hover:bg-[#F4F7FB] dark:hover:bg-[#182842] transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span
                              className={`font-semibold uppercase ${
                                alert.severity === 'critical'
                                  ? 'text-[#DC4C4C]'
                                  : 'text-[#E9A23B]'
                              }`}
                            >
                              {alert.severity}
                            </span>
                            <span className="text-[#14233B]/50 dark:text-slate-400">
                              {formatRelativeTime(alert.createdAt)}
                            </span>
                          </div>
                          <div className="text-xs font-medium text-[#14233B] dark:text-slate-100 mt-0.5">
                            {alert.title}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Switch */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="p-2 rounded-md text-[#14233B]/75 dark:text-slate-300 hover:bg-[#14233B]/5 dark:hover:bg-white/10 transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* User Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-md hover:bg-[#14233B]/5 dark:hover:bg-white/10 transition-colors"
              >
                <img
                  src="/src/assets/images/avatar_operations_director_1797600965780.jpg"
                  alt="Claire Bennett"
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-[#14233B]/15 dark:border-white/20"
                />
                <span className="hidden sm:block text-left">
                  <span className="block text-xs font-semibold text-[#14233B] dark:text-white leading-tight">
                    Claire Bennett
                  </span>
                  <span className="block text-[11px] text-[#14233B]/55 dark:text-slate-400 leading-tight">
                    Operations Director
                  </span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#14233B]/50 dark:text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#111D30] border border-[#14233B]/15 dark:border-white/15 rounded-lg shadow-xl z-50 p-3 text-xs">
                  <div className="pb-2.5 border-b border-[#14233B]/10 dark:border-white/10">
                    <div className="font-semibold text-[#14233B] dark:text-white">
                      Claire Bennett
                    </div>
                    <div className="text-[#14233B]/60 dark:text-slate-400 mt-0.5">
                      c.bennett@nexora.internal
                    </div>
                  </div>
                  <div className="py-2 text-[#14233B]/75 dark:text-slate-300 space-y-1">
                    <div>Role: Principal Plant Director</div>
                    <div>Org: {workspace.organization.code}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onToggleTheme();
                    }}
                    className="w-full mt-1 px-2.5 py-1.5 text-left rounded bg-[#F4F7FB] dark:bg-[#182842] hover:bg-[#3478F6]/10 text-[#14233B] dark:text-slate-200 transition-colors"
                  >
                    Switch to {theme === 'light' ? 'Dark' : 'Light'} Theme
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
