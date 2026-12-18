import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  ChevronRight,
  Info,
  Sparkles,
} from 'lucide-react';
import type {
  NavModule,
  OperationsWorkspacePayload,
} from '../types/nexora.ts';
import { OpsTrendChart, type TrendMetricKey } from './charts/OpsCharts.tsx';
import {
  formatRelativeTime,
  SectionHeader,
  StatusLabel,
  SurfaceCard,
} from './ui/Primitives.tsx';

interface DashboardViewProps {
  workspace: OperationsWorkspacePayload;
  onNavigate: (module: NavModule, filterHint?: string) => void;
}

const TREND_METRICS: { key: TrendMetricKey; label: string }[] = [
  { key: 'inventory', label: 'Inventory' },
  { key: 'workforce', label: 'Workforce' },
  { key: 'orders', label: 'Orders' },
  { key: 'pipeline', label: 'Pipeline' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'alerts', label: 'Alerts' },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  workspace,
  onNavigate,
}) => {
  const [trendMetric, setTrendMetric] = useState<TrendMetricKey>('inventory');
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);
  const [showMethodology, setShowMethodology] = useState(false);

  const { healthIndex, kpis, criticalExceptions, activities, trendSeries } = workspace;

  const healthTone =
    healthIndex.overallScore >= 85
      ? 'success'
      : healthIndex.overallScore >= 70
      ? 'warning'
      : 'critical';

  return (
    <div className="space-y-6">
      {/* Context-Aware Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#14233B] dark:text-white">
            Operations Command Center
          </h1>
          <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-1">
            {workspace.organization.name} · {workspace.organization.industry} ·{' '}
            {workspace.organization.region}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('inventory', 'new_tx')}
            className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#14233B]/15 dark:border-white/15 bg-white dark:bg-[#111D30] text-[#14233B] dark:text-slate-100 hover:bg-[#F4F7FB] dark:hover:bg-[#182842] transition-colors whitespace-nowrap"
          >
            Record Stock Movement
          </button>
          <button
            type="button"
            onClick={() => onNavigate('intelligence')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#3478F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Risk Briefing</span>
          </button>
        </div>
      </div>

      {/* A. Executive Overview — 12 Calculated KPIs */}
      <section aria-label="Executive Overview" className="space-y-3">
        <SectionHeader
          title="Executive Operational KPIs"
          subtitle="Live figures computed directly from inventory, workforce, order, supplier, and alert records"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {kpis.map((kpi) => {
            const accentText =
              kpi.tone === 'critical'
                ? 'text-[#DC4C4C] dark:text-rose-400'
                : kpi.tone === 'warning'
                ? 'text-[#B77514] dark:text-amber-400'
                : kpi.tone === 'success'
                ? 'text-[#16A36A] dark:text-emerald-400'
                : kpi.tone === 'accent'
                ? 'text-[#3478F6] dark:text-sky-400'
                : 'text-[#14233B] dark:text-white';

            return (
              <button
                key={kpi.id}
                type="button"
                onClick={() => onNavigate(kpi.targetModule, kpi.filterHint)}
                className="group text-left p-4 bg-white dark:bg-[#111D30] border border-[#14233B]/10 dark:border-white/10 rounded-lg hover:border-[#3478F6]/50 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#14233B]/65 dark:text-slate-400 truncate">
                    {kpi.label}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#14233B]/35 dark:text-slate-500 group-hover:text-[#3478F6] transition-colors shrink-0" />
                </div>
                <div
                  className={`mt-2 text-2xl font-bold font-mono tabular-nums tracking-tight ${accentText}`}
                >
                  {kpi.value}
                </div>
                <div className="mt-1.5 text-[11px] text-[#14233B]/60 dark:text-slate-400 truncate">
                  {kpi.comparisonText ?? 'Current period baseline'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* B. Operations Health Index + E. Critical Operations Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Operations Health Index */}
        <SurfaceCard className="xl:col-span-5 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#14233B] dark:text-white">
                  Operations Health Index
                </h2>
                <p className="text-xs text-[#14233B]/60 dark:text-slate-400 mt-0.5">
                  Calculated {formatRelativeTime(healthIndex.calculatedAt)}
                </p>
              </div>
              <StatusLabel tone={healthTone} label={healthIndex.statusLabel} />
            </div>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="text-4xl font-bold font-mono tabular-nums text-[#14233B] dark:text-white">
                {healthIndex.overallScore}
              </span>
              <span className="text-sm font-mono text-[#14233B]/55 dark:text-slate-400">
                / 100
              </span>
            </div>

            {/* Component Breakdown */}
            <div className="mt-5 space-y-3.5">
              {healthIndex.components.map((comp) => {
                const barColor =
                  comp.score >= 85
                    ? 'bg-[#16A36A]'
                    : comp.score >= 70
                    ? 'bg-[#E9A23B]'
                    : 'bg-[#DC4C4C]';
                return (
                  <div key={comp.key}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#14233B] dark:text-slate-200">
                        {comp.label}{' '}
                        <span className="text-[#14233B]/50 dark:text-slate-400 font-normal">
                          ({comp.weightPct}%)
                        </span>
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#14233B] dark:text-slate-100">
                        {comp.score}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#14233B]/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor} transition-[width] duration-300`}
                        style={{ width: `${comp.score}%` }}
                      />
                    </div>
                    <div className="mt-1 text-[11px] text-[#14233B]/60 dark:text-slate-400">
                      {comp.summary}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#14233B]/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setShowMethodology((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3478F6] hover:underline"
            >
              <Info className="w-3.5 h-3.5" />
              <span>{showMethodology ? 'Hide' : 'View'} calculation methodology</span>
            </button>
            {showMethodology && (
              <p className="mt-2 text-[11px] leading-relaxed text-[#14233B]/75 dark:text-slate-300">
                {healthIndex.methodology}
              </p>
            )}
            <p className="mt-2 text-[11px] text-[#14233B]/55 dark:text-slate-400">
              {healthIndex.disclaimer}
            </p>
          </div>
        </SurfaceCard>

        {/* E. Critical Operations Panel */}
        <SurfaceCard className="xl:col-span-7 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#14233B]/10 dark:border-white/10">
            <div>
              <h2 className="text-base font-semibold text-[#14233B] dark:text-white">
                Critical Operations & Exceptions
              </h2>
              <p className="text-xs text-[#14233B]/60 dark:text-slate-400 mt-0.5">
                Active bottlenecks requiring operational intervention
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-[#DC4C4C] dark:text-rose-400">
              {criticalExceptions.length} active
            </span>
          </div>

          <div className="flex-1 divide-y divide-[#14233B]/8 dark:divide-white/8 mt-1 overflow-y-auto max-h-[380px]">
            {criticalExceptions.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#14233B]/60 dark:text-slate-400">
                No critical exceptions detected across inventory, logistics, or suppliers.
              </div>
            ) : (
              criticalExceptions.map((exc) => (
                <button
                  key={exc.id}
                  type="button"
                  onClick={() => onNavigate(exc.targetModule)}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-[#F4F7FB] dark:hover:bg-[#182842] px-2 -mx-2 rounded-md transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          exc.severity === 'critical'
                            ? 'text-[#DC4C4C]'
                            : 'text-[#E9A23B]'
                        }`}
                      />
                      <span className="text-xs font-semibold text-[#14233B] dark:text-slate-100 truncate">
                        {exc.title}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#14233B]/65 dark:text-slate-400 mt-0.5 pl-5 truncate">
                      {exc.detail}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#3478F6] shrink-0 whitespace-nowrap">
                    <span>Inspect</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              ))
            )}
          </div>
        </SurfaceCard>
      </div>

      {/* D. Operational Trend Analysis + C. Live Operations Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Operational Trend Analysis */}
        <SurfaceCard className="xl:col-span-7 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#14233B] dark:text-white">
                Operational Trend Analysis
              </h2>
              <p className="text-xs text-[#14233B]/60 dark:text-slate-400 mt-0.5">
                Multi-domain telemetry across ledger, workforce, orders, and suppliers
              </p>
            </div>

            {/* Date Range Segmented Control */}
            <div className="inline-flex items-center p-0.5 rounded-md bg-[#F4F7FB] dark:bg-[#0B1320] border border-[#14233B]/10 dark:border-white/10 self-start">
              {([7, 14, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRangeDays(days)}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors ${
                    rangeDays === days
                      ? 'bg-white dark:bg-[#1C3557] text-[#14233B] dark:text-white shadow-xs'
                      : 'text-[#14233B]/65 dark:text-slate-400 hover:text-[#14233B] dark:hover:text-white'
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>
          </div>

          {/* Domain Metric Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 mb-4">
            {TREND_METRICS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setTrendMetric(m.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  trendMetric === m.key
                    ? 'bg-[#14233B] text-white dark:bg-[#3478F6]'
                    : 'bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B]/75 dark:text-slate-300 hover:bg-[#14233B]/8 dark:hover:bg-white/10'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <OpsTrendChart
            series={trendSeries}
            rangeDays={rangeDays}
            metric={trendMetric}
          />
        </SurfaceCard>

        {/* C. Live Operations Activity Stream */}
        <SurfaceCard className="xl:col-span-5 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#14233B]/10 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#18B6C9]" />
              <h2 className="text-base font-semibold text-[#14233B] dark:text-white">
                Live Operations Stream
              </h2>
            </div>
            <span className="text-[11px] font-mono text-[#14233B]/55 dark:text-slate-400">
              {activities.length} events
            </span>
          </div>

          <div className="mt-2 divide-y divide-[#14233B]/8 dark:divide-white/8 overflow-y-auto max-h-[340px]">
            {activities.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => onNavigate(act.targetModule)}
                className="w-full py-2.5 text-left hover:bg-[#F4F7FB] dark:hover:bg-[#182842] px-2 -mx-2 rounded-md transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#14233B] dark:text-slate-100 truncate">
                    {act.title}
                  </span>
                  <span className="font-mono text-[11px] text-[#14233B]/50 dark:text-slate-400 shrink-0">
                    {formatRelativeTime(act.timestamp)}
                  </span>
                </div>
                <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400 mt-0.5 truncate">
                  {act.userName} · {act.detail}
                </div>
              </button>
            ))}
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
};
