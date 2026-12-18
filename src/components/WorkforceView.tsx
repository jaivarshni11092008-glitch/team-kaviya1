import React, { useMemo, useState } from 'react';
import { Plus, Search, UserCheck } from 'lucide-react';
import type { Employee, OperationsWorkspacePayload } from '../types/nexora.ts';
import {
  EmptyState,
  ModalDialog,
  SectionHeader,
  StatusLabel,
  SurfaceCard,
} from './ui/Primitives.tsx';

interface WorkforceViewProps {
  workspace: OperationsWorkspacePayload;
  onWorkspaceUpdated: (next: OperationsWorkspacePayload) => void;
}

export const WorkforceView: React.FC<WorkforceViewProps> = ({
  workspace,
  onWorkspaceUpdated,
}) => {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [regOpen, setRegOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [regBusy, setRegBusy] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    department: 'Production',
    designation: '',
    email: '',
    phone: '',
    managerName: 'Claire Bennett',
    shift: 'Day Shift' as Employee['shift'],
    status: 'active' as Employee['status'],
  });

  const departments = useMemo(
    () => Array.from(new Set(workspace.employees.map((e) => e.department))),
    [workspace.employees]
  );

  const stats = useMemo(() => {
    const total = workspace.employees.length;
    const active = workspace.employees.filter(
      (e) => e.status === 'active' || e.status === 'probation'
    );
    const present = active.filter(
      (e) => e.todayCheckInStatus === 'checked_in' || e.todayCheckInStatus === 'late'
    );
    const late = active.filter((e) => e.todayCheckInStatus === 'late');
    const absent = active.filter((e) => e.todayCheckInStatus === 'absent');
    const attendancePct =
      active.length > 0 ? Math.round((present.length / active.length) * 100) : 0;

    const deptCounts = new Map<string, number>();
    for (const e of workspace.employees) {
      deptCounts.set(e.department, (deptCounts.get(e.department) ?? 0) + 1);
    }

    return {
      total,
      activeCount: active.length,
      attendancePct,
      lateCount: late.length,
      absentCount: absent.length,
      deptBreakdown: Array.from(deptCounts.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [workspace.employees]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.employees.filter((e) => {
      if (deptFilter !== 'all' && e.department !== deptFilter) return false;
      if (
        q &&
        !e.name.toLowerCase().includes(q) &&
        !e.employeeCode.toLowerCase().includes(q) &&
        !e.designation.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workspace.employees, deptFilter, search]);

  const handleCheckIn = async (
    employeeId: string,
    checkInStatus: Employee['todayCheckInStatus']
  ) => {
    setBusyId(employeeId);
    try {
      const res = await fetch('/api/workforce/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: workspace.organization.id,
          employeeId,
          checkInStatus,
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

  const handleRegisterEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regBusy) return;
    setRegBusy(true);
    setRegError(null);
    try {
      const res = await fetch('/api/workforce/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: workspace.organization.id,
          ...form,
          userName: 'Claire Bennett',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to register employee');
      onWorkspaceUpdated(data.workspace);
      setRegOpen(false);
      setForm((prev) => ({ ...prev, name: '', designation: '', email: '', phone: '' }));
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Employee registration failed');
    } finally {
      setRegBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#14233B] dark:text-white">
            Workforce & Shift Attendance Intelligence
          </h1>
          <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-1">
            Personnel directory, department allocation, and live daily shift check-in monitoring
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRegOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#3478F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap self-start"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Register Employee</span>
        </button>
      </div>

      {/* Workforce KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <SurfaceCard className="p-4">
          <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400">
            Total Employees
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#14233B] dark:text-white">
            {stats.total}
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400">
            Active Workforce
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#3478F6] dark:text-sky-400">
            {stats.activeCount}
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400">
            Today&apos;s Attendance
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#16A36A] dark:text-emerald-400">
            {stats.attendancePct}%
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400">
            Late Arrivals
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#B77514] dark:text-amber-400">
            {stats.lateCount}
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-4 col-span-2 lg:col-span-1">
          <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400">
            Unplanned Absences
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#DC4C4C] dark:text-rose-400">
            {stats.absentCount}
          </div>
        </SurfaceCard>
      </div>

      {/* Department Distribution */}
      <SurfaceCard className="p-5">
        <SectionHeader
          title="Department Distribution"
          subtitle="Headcount split across operational units"
        />
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.deptBreakdown.map(([dept, count]) => {
            const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
            return (
              <div key={dept} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#14233B] dark:text-slate-200">{dept}</span>
                  <span className="font-mono tabular-nums text-[#14233B]/75 dark:text-slate-300">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#14233B]/8 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#18B6C9] rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </SurfaceCard>

      {/* Directory & Live Check-in Table */}
      <SurfaceCard className="p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDeptFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                deptFilter === 'all'
                  ? 'bg-[#14233B] text-white dark:bg-[#3478F6]'
                  : 'bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B]/70 dark:text-slate-300'
              }`}
            >
              All Departments
            </button>
            {departments.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDeptFilter(d)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  deptFilter === d
                    ? 'bg-[#14233B] text-white dark:bg-[#3478F6]'
                    : 'bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B]/70 dark:text-slate-300'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#14233B]/45 dark:text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee or ID..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-md border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B] dark:text-white focus:outline-none focus:border-[#3478F6]"
            />
          </div>
        </div>

        {filteredEmployees.length === 0 ? (
          <EmptyState
            title="No employees match your filter"
            description="Adjust department selection or search text."
            actionLabel="Show All"
            onAction={() => {
              setDeptFilter('all');
              setSearch('');
            }}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#14233B]/10 dark:border-white/10 text-[#14233B]/60 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Employee</th>
                  <th className="py-2.5 px-3 font-medium">Department / Role</th>
                  <th className="py-2.5 px-3 font-medium">Manager / Shift</th>
                  <th className="py-2.5 px-3 font-medium">Joined</th>
                  <th className="py-2.5 px-3 font-medium">Today&apos;s Attendance</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Check-In Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#14233B]/6 dark:divide-white/6">
                {filteredEmployees.map((emp) => {
                  const initials = emp.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2);

                  const attTone =
                    emp.todayCheckInStatus === 'checked_in'
                      ? 'success'
                      : emp.todayCheckInStatus === 'late'
                      ? 'warning'
                      : emp.todayCheckInStatus === 'absent'
                      ? 'critical'
                      : 'neutral';

                  const attLabel =
                    emp.todayCheckInStatus === 'checked_in'
                      ? `On Time (${emp.checkInTime ?? '--'})`
                      : emp.todayCheckInStatus === 'late'
                      ? `Late (${emp.checkInTime ?? '--'})`
                      : emp.todayCheckInStatus === 'absent'
                      ? 'Absent'
                      : 'On Leave';

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-[#F4F7FB] dark:hover:bg-[#182842]/60 transition-colors"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-3">
                          {emp.avatarUrl ? (
                            <img
                              src={emp.avatarUrl}
                              alt={emp.name}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover border border-[#14233B]/15 dark:border-white/15 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#1C3557] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                              {initials}
                            </div>
                          )}
                          <div>
                            <div className="font-semibold text-[#14233B] dark:text-slate-100">
                              {emp.name}
                            </div>
                            <div className="font-mono text-[11px] text-[#14233B]/55 dark:text-slate-400">
                              {emp.employeeCode} · {emp.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-[#14233B] dark:text-slate-200 font-medium">
                          {emp.designation}
                        </div>
                        <div className="text-[11px] text-[#14233B]/55 dark:text-slate-400">
                          {emp.department} · {emp.status.replace('_', ' ')}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#14233B]/75 dark:text-slate-300">
                        <div>{emp.managerName}</div>
                        <div className="text-[11px] text-[#14233B]/55 dark:text-slate-400">
                          {emp.shift}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#14233B]/65 dark:text-slate-400">
                        {emp.joiningDate}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusLabel tone={attTone} label={attLabel} />
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === emp.id}
                            onClick={() => handleCheckIn(emp.id, 'checked_in')}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-[#16A36A]/35 text-[#16A36A] hover:bg-[#16A36A]/10 transition-colors"
                          >
                            <UserCheck className="w-3 h-3" />
                            <span>Present</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === emp.id}
                            onClick={() => handleCheckIn(emp.id, 'late')}
                            className="px-2 py-1 text-[11px] font-medium rounded border border-[#E9A23B]/40 text-[#B77514] dark:text-amber-400 hover:bg-[#E9A23B]/10 transition-colors"
                          >
                            Late
                          </button>
                          <button
                            type="button"
                            disabled={busyId === emp.id}
                            onClick={() => handleCheckIn(emp.id, 'absent')}
                            className="px-2 py-1 text-[11px] font-medium rounded border border-[#DC4C4C]/35 text-[#DC4C4C] hover:bg-[#DC4C4C]/10 transition-colors"
                          >
                            Absent
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SurfaceCard>

      {/* Register Employee Modal */}
      <ModalDialog
        open={regOpen}
        onClose={() => setRegOpen(false)}
        title="Register Workforce Member"
        subtitle="Creates employee record and initializes shift roster"
      >
        <form onSubmit={handleRegisterEmployee} className="space-y-3 text-xs">
          {regError && (
            <div className="p-3 rounded border border-[#DC4C4C]/40 bg-[#DC4C4C]/8 text-[#DC4C4C]">
              {regError}
            </div>
          )}
          <div>
            <label className="block font-medium mb-1">Full Name</label>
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
              <label className="block font-medium mb-1">Department</label>
              <input
                type="text"
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Designation</label>
              <input
                type="text"
                required
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Work Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Phone</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Manager</label>
              <input
                type="text"
                value={form.managerName}
                onChange={(e) => setForm({ ...form, managerName: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Shift</label>
              <select
                value={form.shift}
                onChange={(e) =>
                  setForm({ ...form, shift: e.target.value as Employee['shift'] })
                }
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              >
                <option value="Day Shift">Day Shift</option>
                <option value="Swing Shift">Swing Shift</option>
                <option value="Night Shift">Night Shift</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as Employee['status'] })
                }
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              >
                <option value="active">Active</option>
                <option value="probation">Probation</option>
                <option value="on_leave">On Leave</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#14233B]/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setRegOpen(false)}
              className="px-4 py-2 rounded border border-[#14233B]/15 dark:border-white/15"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={regBusy}
              className="px-4 py-2 rounded bg-[#3478F6] hover:bg-[#2563EB] disabled:opacity-50 text-white font-medium"
            >
              {regBusy ? 'Registering...' : 'Add Employee'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
