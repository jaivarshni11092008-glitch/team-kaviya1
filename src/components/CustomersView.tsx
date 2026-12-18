import React, { useMemo, useState } from 'react';
import { CalendarCheck, Plus } from 'lucide-react';
import type { Customer, OperationsWorkspacePayload } from '../types/nexora.ts';
import {
  formatCurrency,
  ModalDialog,
  StatusLabel,
  SurfaceCard,
} from './ui/Primitives.tsx';

interface CustomersViewProps {
  workspace: OperationsWorkspacePayload;
  initialFilter?: string;
  onWorkspaceUpdated: (next: OperationsWorkspacePayload) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  workspace,
  initialFilter,
  onWorkspaceUpdated,
}) => {
  const [filter, setFilter] = useState<'all' | 'overdue'>(
    initialFilter === 'overdue' ? 'overdue' : 'all'
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formBusy, setFormBusy] = useState(false);
  const [form, setForm] = useState({
    name: '',
    industry: 'Industrial Automation',
    segment: 'Enterprise' as Customer['segment'],
    accountOwner: 'Claire Bennett',
    pipelineValue: '125000',
  });

  const today = new Date().toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    if (filter === 'overdue') {
      return workspace.customers.filter((c) => c.nextFollowUpDate < today);
    }
    return workspace.customers;
  }, [workspace.customers, filter, today]);

  const handleLogFollowUp = async (customerId: string) => {
    setBusyId(customerId);
    try {
      const res = await fetch(`/api/customers/${customerId}/followup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: workspace.organization.id,
          nextFollowUpDays: 7,
          userName: 'Claire Bennett',
        }),
      });
      const data = await res.json();
      if (res.ok && data.workspace) {
        onWorkspaceUpdated(data.workspace);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formBusy) return;
    setFormBusy(true);
    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: workspace.organization.id,
          ...form,
          pipelineValue: Number(form.pipelineValue),
          userName: 'Claire Bennett',
        }),
      });
      const data = await res.json();
      if (res.ok && data.workspace) {
        onWorkspaceUpdated(data.workspace);
        setCreateOpen(false);
        setForm((prev) => ({ ...prev, name: '' }));
      }
    } finally {
      setFormBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#14233B] dark:text-white">
            Customers & Account Pipeline
          </h1>
          <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-1">
            Commercial account health, contract pipeline, and SLA follow-up hygiene
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#3478F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap self-start"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Customer</span>
        </button>
      </div>

      <SurfaceCard className="p-4 space-y-4">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md ${
              filter === 'all'
                ? 'bg-[#14233B] text-white dark:bg-[#3478F6]'
                : 'bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B]/70 dark:text-slate-300'
            }`}
          >
            All Accounts ({workspace.customers.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('overdue')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md ${
              filter === 'overdue'
                ? 'bg-[#14233B] text-white dark:bg-[#3478F6]'
                : 'bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B]/70 dark:text-slate-300'
            }`}
          >
            Overdue Follow-Ups
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#14233B]/10 dark:border-white/10 text-[#14233B]/60 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Account / Industry</th>
                <th className="py-2.5 px-3 font-medium">Segment / Owner</th>
                <th className="py-2.5 px-3 font-medium text-right">Pipeline Value</th>
                <th className="py-2.5 px-3 font-medium">Last Contact</th>
                <th className="py-2.5 px-3 font-medium">Next Follow-Up</th>
                <th className="py-2.5 px-3 font-medium">Health</th>
                <th className="py-2.5 pl-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#14233B]/6 dark:divide-white/6">
              {filtered.map((c) => {
                const isOverdue = c.nextFollowUpDate < today;
                return (
                  <tr
                    key={c.id}
                    className="hover:bg-[#F4F7FB] dark:hover:bg-[#182842]/60 transition-colors"
                  >
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-[#14233B] dark:text-white">
                        {c.name}
                      </div>
                      <div className="font-mono text-[11px] text-[#14233B]/55 dark:text-slate-400">
                        {c.accountCode} · {c.industry}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div>{c.segment}</div>
                      <div className="text-[11px] text-[#14233B]/55 dark:text-slate-400">
                        {c.accountOwner}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                      {formatCurrency(c.pipelineValue)}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px]">{c.lastContactDate}</td>
                    <td className="py-3 px-3 font-mono text-[11px]">
                      <span className={isOverdue ? 'text-[#DC4C4C] font-semibold' : ''}>
                        {c.nextFollowUpDate}
                        {isOverdue ? ' (Overdue)' : ''}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <StatusLabel
                        tone={
                          c.status === 'at_risk'
                            ? 'warning'
                            : c.status === 'onboarding'
                            ? 'accent'
                            : 'success'
                        }
                        label={c.status.replace('_', ' ')}
                      />
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleLogFollowUp(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-[#3478F6]/40 text-[#3478F6] hover:bg-[#3478F6]/10"
                      >
                        <CalendarCheck className="w-3 h-3" />
                        <span>Log Follow-Up</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register Customer Account"
      >
        <form onSubmit={handleCreateCustomer} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">Company Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Industry</label>
              <input
                type="text"
                required
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Segment</label>
              <select
                value={form.segment}
                onChange={(e) =>
                  setForm({ ...form, segment: e.target.value as Customer['segment'] })
                }
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              >
                <option value="Enterprise">Enterprise</option>
                <option value="Mid-Market">Mid-Market</option>
                <option value="Industrial Partner">Industrial Partner</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Account Owner</label>
              <input
                type="text"
                required
                value={form.accountOwner}
                onChange={(e) => setForm({ ...form, accountOwner: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Pipeline Value ($)</label>
              <input
                type="number"
                min={0}
                required
                value={form.pipelineValue}
                onChange={(e) => setForm({ ...form, pipelineValue: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#14233B]/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded border border-[#14233B]/15 dark:border-white/15"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={formBusy}
              className="px-4 py-2 rounded bg-[#3478F6] text-white font-medium"
            >
              {formBusy ? 'Saving...' : 'Create Customer'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
