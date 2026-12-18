import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export const SurfaceCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`bg-white dark:bg-[#111D30] border border-[#14233B]/10 dark:border-white/10 rounded-lg ${className}`}
  >
    {children}
  </div>
);

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
    <div>
      <h2 className="text-base font-semibold tracking-tight text-[#14233B] dark:text-[#F1F5F9]">
        {title}
      </h2>
      {subtitle && (
        <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-0.5">{subtitle}</p>
      )}
    </div>
    {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export const StatusLabel: React.FC<{
  tone: 'success' | 'warning' | 'critical' | 'accent' | 'neutral';
  label: string;
}> = ({ tone, label }) => {
  const styles: Record<typeof tone, string> = {
    success: 'text-[#16A36A] dark:text-emerald-400',
    warning: 'text-[#B77514] dark:text-amber-400',
    critical: 'text-[#DC4C4C] dark:text-rose-400',
    accent: 'text-[#3478F6] dark:text-sky-400',
    neutral: 'text-[#14233B]/70 dark:text-slate-400',
  };

  const icons: Record<typeof tone, React.ReactNode> = {
    success: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    warning: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
    critical: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
    accent: <Info className="w-3.5 h-3.5 shrink-0" />,
    neutral: null,
  };

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${styles[tone]}`}>
      {icons[tone]}
      <span>{label}</span>
    </span>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="py-12 px-6 text-center border border-dashed border-[#14233B]/15 dark:border-white/15 rounded-lg">
    <p className="text-sm font-semibold text-[#14233B] dark:text-slate-100">{title}</p>
    <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-1 max-w-md mx-auto">
      {description}
    </p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#3478F6] hover:bg-[#2563EB] rounded-md transition-colors whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const ModalDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidthClass = 'max-w-lg', children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1320]/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidthClass} bg-white dark:bg-[#111D30] border border-[#14233B]/15 dark:border-white/15 rounded-lg shadow-xl overflow-hidden max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#14233B]/10 dark:border-white/10">
          <div>
            <h3 className="text-sm font-semibold text-[#14233B] dark:text-white">{title}</h3>
            {subtitle && (
              <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[#14233B]/60 hover:text-[#14233B] hover:bg-[#14233B]/5 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs)) return iso;
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}
