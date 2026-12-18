import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import type { NavModule, OperationsWorkspacePayload } from '../types/nexora.ts';

interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  module: NavModule;
}

interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
  workspace: OperationsWorkspacePayload;
  onNavigate: (module: NavModule, searchFilter?: string) => void;
}

export const CommandSearchModal: React.FC<CommandSearchModalProps> = ({
  open,
  onClose,
  workspace,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const items: SearchResultItem[] = [];

    for (const p of workspace.products) {
      if (
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.includes(q) ||
        p.category.toLowerCase().includes(q)
      ) {
        items.push({
          id: p.id,
          title: `${p.sku} · ${p.name}`,
          subtitle: `${p.availableStock} ${p.unit} available · ${p.category}`,
          category: 'Inventory SKU',
          module: 'inventory',
        });
      }
    }

    for (const e of workspace.employees) {
      if (
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q)
      ) {
        items.push({
          id: e.id,
          title: `${e.name} (${e.employeeCode})`,
          subtitle: `${e.designation} · ${e.department}`,
          category: 'Workforce',
          module: 'workforce',
        });
      }
    }

    for (const o of workspace.orders) {
      if (
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.trackingCode.toLowerCase().includes(q)
      ) {
        items.push({
          id: o.id,
          title: `${o.orderNumber} · ${o.customerName}`,
          subtitle: `Order ${o.status} · Shipment ${o.shipmentStatus.replace('_', ' ')}`,
          category: 'Orders & Logistics',
          module: 'orders',
        });
      }
    }

    for (const s of workspace.suppliers) {
      if (!q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)) {
        items.push({
          id: s.id,
          title: `${s.name} (${s.code})`,
          subtitle: `${s.onTimeRatePct}% on-time · ${s.leadTimeDays}d lead time`,
          category: 'Supplier',
          module: 'suppliers',
        });
      }
    }

    for (const c of workspace.customers) {
      if (!q || c.name.toLowerCase().includes(q) || c.accountCode.toLowerCase().includes(q)) {
        items.push({
          id: c.id,
          title: `${c.name} (${c.accountCode})`,
          subtitle: `${c.segment} · Next follow-up ${c.nextFollowUpDate}`,
          category: 'Customer',
          module: 'customers',
        });
      }
    }

    for (const a of workspace.alerts) {
      if (!q || a.title.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)) {
        items.push({
          id: a.id,
          title: a.title,
          subtitle: `${a.severity.toUpperCase()} · ${a.status}`,
          category: 'Alert',
          module: 'alerts',
        });
      }
    }

    return items.slice(0, 14);
  }, [query, workspace]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-[#0B1320]/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#111D30] border border-[#14233B]/15 dark:border-white/15 rounded-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#14233B]/10 dark:border-white/10">
          <Search className="w-4 h-4 text-[#3478F6] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SKUs, barcodes, employees, orders, suppliers, alerts..."
            className="w-full bg-transparent text-sm text-[#14233B] dark:text-white placeholder:text-[#14233B]/45 dark:placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 text-[#14233B]/55 hover:text-[#14233B] dark:text-slate-400 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[56vh] overflow-y-auto divide-y divide-[#14233B]/5 dark:divide-white/5">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#14233B]/60 dark:text-slate-400">
              No matching operational records found for "{query}".
            </div>
          ) : (
            results.map((item) => (
              <button
                key={`${item.module}-${item.id}`}
                type="button"
                onClick={() => {
                  onNavigate(item.module, query.trim() || undefined);
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-[#F4F7FB] dark:hover:bg-[#182842] transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#14233B] dark:text-slate-100 truncate">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400 truncate mt-0.5">
                    {item.category} · {item.subtitle}
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#3478F6] shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
