import React, { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type {
  OperationalAlert,
  OperationsWorkspacePayload,
} from '../types/nexora.ts';
import {
  EmptyState,
  formatRelativeTime,
  ModalDialog,
  StatusLabel,
  SurfaceCard,
} from './ui/Primitives.tsx';

interface AlertsViewProps {
  workspace: OperationsWorkspacePayload;
  initialFilter?: string;
  onWorkspaceUpdated: (next: OperationsWorkspacePayload) => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  workspace,
  initialFilter,
  onWorkspaceUpdated,
}) => {
  const [statusFilter, setStatusFilter] = useState<'unresolved' | 'all' | 'resolved'>(
    'unresolved'
  );
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'warning'>(
    initialFilter === 'critical' ? 'critical' : 'all'
  );
  const [resolvingAlert, setResolvingAlert] = useState<OperationalAlert | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    return workspace.alerts.filter((a) => {
      if (statusFilter === 'unresolved' && a.status === 'resolved') return false;
      if (statusFilter === 'resolved' && a.status !== 'resolved') return false;
      if (severityFilter !== 'all' && a.severity !== severityFilter) return false;
      return true;
    });
  }, [workspace.alerts, statusFilter, severityFilter]);

  const updateAlert = async (
    alertId: string,
    status: OperationalAlert['status'],
    resolutionNote?: string
  ) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/alerts/${alertId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: workspace.organization.id,
          status,
          resolutionNote,
          userName: 'Claire Bennett',
        }),
      });
      const data = await res.json();
      if (res.ok && data.workspace) {
        onWorkspaceUpdated(data.workspace);
        setResolvingAlert(null);
        setNote('');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#14233B] dark:text-white">
          Operational Monitoring & Alert Console
        </h1>
        <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-1">
          Threshold exceptions across inventory, suppliers, freight logistics, and workforce shifts
        </p>
      </div>

      <SurfaceCard className="p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'unresolved', label: 'Unresolved' },
                { id: 'resolved', label: 'Resolved' },
                { id: 'all', label: 'All Alerts' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  statusFilter === s.id
                    ? 'bg-[#14233B] text-white dark:bg-[#3478F6]'
                    : 'bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B]/70 dark:text-slate-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex gap-1.5">
            {(['all', 'critical', 'warning'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize ${
                  severityFilter === sev
                    ? 'bg-[#3478F6] text-white'
                    : 'bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B]/70 dark:text-slate-300'
                }`}
              >
                {sev === 'all' ? 'All Severities' : sev}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No alerts in this view"
            description="All matching operational alerts have been addressed."
          />
        ) : (
          <div className="divide-y divide-[#14233B]/8 dark:divide-white/8">
            {filtered.map((alert) => {
              const tone =
                alert.status === 'resolved'
                  ? 'success'
                  : alert.severity === 'critical'
                  ? 'critical'
                  : alert.severity === 'warning'
                  ? 'warning'
                  : 'accent';

              return (
                <div
                  key={alert.id}
                  className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <StatusLabel
                        tone={tone}
                        label={`${alert.severity.toUpperCase()} · ${alert.status}`}
                      />
                      <span className="text-[11px] text-[#14233B]/55 dark:text-slate-400">
                        {alert.category} · Raised {formatRelativeTime(alert.createdAt)}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-[#14233B] dark:text-white">
                      {alert.title}
                    </div>
                    <p className="text-xs text-[#14233B]/70 dark:text-slate-300">
                      {alert.description}
                    </p>
                    {alert.resolutionNote && (
                      <p className="text-[11px] text-[#16A36A] dark:text-emerald-400">
                        Resolution ({alert.resolvedBy}): {alert.resolutionNote}
                      </p>
                    )}
                  </div>

                  {alert.status !== 'resolved' && (
                    <div className="flex items-center gap-2 shrink-0">
                      {alert.status === 'open' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => updateAlert(alert.id, 'acknowledged')}
                          className="px-3 py-1.5 text-xs font-medium rounded border border-[#14233B]/15 dark:border-white/15 hover:bg-[#F4F7FB] dark:hover:bg-[#182842]"
                        >
                          Acknowledge
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setResolvingAlert(alert);
                          setNote('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-[#16A36A] hover:bg-[#15803D] text-white"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Resolve</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SurfaceCard>

      <ModalDialog
        open={Boolean(resolvingAlert)}
        onClose={() => setResolvingAlert(null)}
        title="Resolve Operational Alert"
        subtitle={resolvingAlert?.title}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (resolvingAlert) updateAlert(resolvingAlert.id, 'resolved', note);
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-medium mb-1">Resolution Note</label>
            <textarea
              required
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Document corrective action taken..."
              className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setResolvingAlert(null)}
              className="px-4 py-2 rounded border border-[#14233B]/15 dark:border-white/15"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded bg-[#16A36A] text-white font-medium"
            >
              {busy ? 'Resolving...' : 'Confirm Resolution'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
