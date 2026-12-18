import React, { useCallback, useEffect, useState } from 'react';
import type { NavModule, OperationsWorkspacePayload } from './types/nexora.ts';
import { Shell } from './components/Shell.tsx';
import { CommandSearchModal } from './components/CommandSearchModal.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { InventoryView } from './components/InventoryView.tsx';
import { WorkforceView } from './components/WorkforceView.tsx';
import { OrdersView } from './components/OrdersView.tsx';
import { SuppliersView } from './components/SuppliersView.tsx';
import { CustomersView } from './components/CustomersView.tsx';
import { AlertsView } from './components/AlertsView.tsx';
import { AiIntelligenceView } from './components/AiIntelligenceView.tsx';

export default function App() {
  const [orgId, setOrgId] = useState<string>(() => {
    return localStorage.getItem('nexora_org_id') || 'org-mfg';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('nexora_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [activeModule, setActiveModule] = useState<NavModule>('dashboard');
  const [moduleFilterHint, setModuleFilterHint] = useState<string | undefined>(undefined);
  const [searchOpen, setSearchOpen] = useState(false);

  const [workspace, setWorkspace] = useState<OperationsWorkspacePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('nexora_theme', theme);
  }, [theme]);

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadWorkspace = useCallback(async (targetOrgId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspace/${encodeURIComponent(targetOrgId)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load operational workspace');
      setWorkspace(data as OperationsWorkspacePayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load NEXORA workspace');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('nexora_org_id', orgId);
    loadWorkspace(orgId);
  }, [orgId, loadWorkspace]);

  // Live SSE activity subscription
  useEffect(() => {
    const es = new EventSource(`/api/events/${encodeURIComponent(orgId)}`);
    es.addEventListener('connected', () => setSseConnected(true));
    es.addEventListener('workspace_update', () => {
      // Refresh computed KPIs & health index on live stream signal
      fetch(`/api/workspace/${encodeURIComponent(orgId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) setWorkspace(data as OperationsWorkspacePayload);
        })
        .catch(() => undefined);
    });
    es.onerror = () => setSseConnected(false);
    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [orgId]);

  const handleNavigate = (module: NavModule, filterHint?: string) => {
    setModuleFilterHint(filterHint);
    setActiveModule(module);
  };

  if (loading && !workspace) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] dark:bg-[#0B1320] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white dark:bg-[#111D30] border border-[#14233B]/10 dark:border-white/10 rounded-lg p-6 space-y-3">
          <div className="h-4 w-32 bg-[#14233B]/10 dark:bg-white/10 rounded animate-pulse" />
          <div className="h-3 w-64 bg-[#14233B]/8 dark:bg-white/8 rounded animate-pulse" />
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="h-16 bg-[#14233B]/6 dark:bg-white/6 rounded animate-pulse" />
            <div className="h-16 bg-[#14233B]/6 dark:bg-white/6 rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] dark:bg-[#0B1320] flex items-center justify-center p-6">
        <div className="max-w-md bg-white dark:bg-[#111D30] border border-[#DC4C4C]/30 rounded-lg p-6 space-y-3">
          <h1 className="text-sm font-semibold text-[#DC4C4C]">
            Workspace Initialization Error
          </h1>
          <p className="text-xs text-[#14233B]/75 dark:text-slate-300">
            {error || 'Unexpected state while loading NEXORA.'}
          </p>
          <button
            type="button"
            onClick={() => loadWorkspace(orgId)}
            className="px-4 py-2 text-xs font-medium rounded bg-[#3478F6] text-white"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Shell
        workspace={workspace}
        activeModule={activeModule}
        onSelectModule={(mod) => handleNavigate(mod)}
        onSelectOrg={(nextOrg) => setOrgId(nextOrg)}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onOpenSearch={() => setSearchOpen(true)}
        sseConnected={sseConnected}
      >
        {activeModule === 'dashboard' && (
          <DashboardView workspace={workspace} onNavigate={handleNavigate} />
        )}
        {activeModule === 'inventory' && (
          <InventoryView
            key={`${orgId}-${moduleFilterHint ?? 'default'}`}
            workspace={workspace}
            initialFilter={moduleFilterHint}
            onWorkspaceUpdated={setWorkspace}
          />
        )}
        {activeModule === 'workforce' && (
          <WorkforceView workspace={workspace} onWorkspaceUpdated={setWorkspace} />
        )}
        {activeModule === 'orders' && (
          <OrdersView
            key={`${orgId}-${moduleFilterHint ?? 'default'}`}
            workspace={workspace}
            initialFilter={moduleFilterHint}
            onWorkspaceUpdated={setWorkspace}
          />
        )}
        {activeModule === 'suppliers' && (
          <SuppliersView workspace={workspace} onWorkspaceUpdated={setWorkspace} />
        )}
        {activeModule === 'customers' && (
          <CustomersView
            key={`${orgId}-${moduleFilterHint ?? 'default'}`}
            workspace={workspace}
            initialFilter={moduleFilterHint}
            onWorkspaceUpdated={setWorkspace}
          />
        )}
        {activeModule === 'alerts' && (
          <AlertsView
            key={`${orgId}-${moduleFilterHint ?? 'default'}`}
            workspace={workspace}
            initialFilter={moduleFilterHint}
            onWorkspaceUpdated={setWorkspace}
          />
        )}
        {activeModule === 'intelligence' && (
          <AiIntelligenceView workspace={workspace} onNavigate={handleNavigate} />
        )}
      </Shell>

      <CommandSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        workspace={workspace}
        onNavigate={handleNavigate}
      />
    </>
  );
}
