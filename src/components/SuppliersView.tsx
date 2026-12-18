import React, { useState } from 'react';
import { ShoppingCart } from 'lucide-react';
import type { OperationsWorkspacePayload, Supplier } from '../types/nexora.ts';
import { ModalDialog, StatusLabel, SurfaceCard } from './ui/Primitives.tsx';

interface SuppliersViewProps {
  workspace: OperationsWorkspacePayload;
  onWorkspaceUpdated: (next: OperationsWorkspacePayload) => void;
}

export const SuppliersView: React.FC<SuppliersViewProps> = ({
  workspace,
  onWorkspaceUpdated,
}) => {
  const [poSupplier, setPoSupplier] = useState<Supplier | null>(null);
  const [poProductId, setPoProductId] = useState<string>('');
  const [poQty, setPoQty] = useState('40');
  const [poBusy, setPoBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const openPoModal = (sup: Supplier) => {
    const firstProd =
      workspace.products.find((p) => p.supplierId === sup.id) ?? workspace.products[0];
    setPoSupplier(sup);
    setPoProductId(firstProd?.id ?? '');
    setPoQty('40');
  };

  const submitPo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poSupplier || !poProductId || poBusy) return;
    setPoBusy(true);
    try {
      const res = await fetch('/api/suppliers/po', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: workspace.organization.id,
          supplierId: poSupplier.id,
          productId: poProductId,
          quantity: Number(poQty),
          userName: 'Claire Bennett',
        }),
      });
      const data = await res.json();
      if (res.ok && data.workspace) {
        onWorkspaceUpdated(data.workspace);
        setNotice(`Purchase Order ${data.referenceNumber} dispatched to ${data.supplierName}.`);
        setPoSupplier(null);
      }
    } finally {
      setPoBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#14233B] dark:text-white">
          Suppliers & Procurement Performance
        </h1>
        <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-1">
          Vendor SLA tracking, lead-time compliance, and replenishment purchase order dispatch
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-md border border-[#16A36A]/35 bg-[#16A36A]/8 text-xs text-[#16A36A] dark:text-emerald-300 flex justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <SurfaceCard className="p-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#14233B]/10 dark:border-white/10 text-[#14233B]/60 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Supplier / Category</th>
                <th className="py-2.5 px-3 font-medium">Contact</th>
                <th className="py-2.5 px-3 font-medium text-right">Lead Time</th>
                <th className="py-2.5 px-3 font-medium text-right">On-Time Rate</th>
                <th className="py-2.5 px-3 font-medium text-right">Delayed Inbound</th>
                <th className="py-2.5 px-3 font-medium text-right">Active POs</th>
                <th className="py-2.5 px-3 font-medium">Tier Status</th>
                <th className="py-2.5 pl-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#14233B]/6 dark:divide-white/6">
              {workspace.suppliers.map((sup) => (
                <tr
                  key={sup.id}
                  className="hover:bg-[#F4F7FB] dark:hover:bg-[#182842]/60 transition-colors"
                >
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-[#14233B] dark:text-white">
                      {sup.name}
                    </div>
                    <div className="font-mono text-[11px] text-[#14233B]/55 dark:text-slate-400">
                      {sup.code} · {sup.category}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-[#14233B]/75 dark:text-slate-300">
                    {sup.contactEmail}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {sup.leadTimeDays} days
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                    {sup.onTimeRatePct}%
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    <span
                      className={
                        sup.delayedDeliveriesCount > 0
                          ? 'text-[#DC4C4C] font-semibold'
                          : 'text-[#14233B]/70 dark:text-slate-300'
                      }
                    >
                      {sup.delayedDeliveriesCount}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {sup.activePoCount}
                  </td>
                  <td className="py-3 px-3">
                    <StatusLabel
                      tone={
                        sup.status === 'preferred'
                          ? 'success'
                          : sup.status === 'watch'
                          ? 'critical'
                          : 'accent'
                      }
                      label={sup.status.toUpperCase()}
                    />
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => openPoModal(sup)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-[#3478F6]/40 text-[#3478F6] hover:bg-[#3478F6]/10"
                    >
                      <ShoppingCart className="w-3 h-3" />
                      <span>Issue PO</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      <ModalDialog
        open={Boolean(poSupplier)}
        onClose={() => setPoSupplier(null)}
        title={`Issue Purchase Order · ${poSupplier?.name ?? ''}`}
      >
        <form onSubmit={submitPo} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">SKU to Replenish</label>
            <select
              value={poProductId}
              onChange={(e) => setPoProductId(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
            >
              {workspace.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.name} (Avail: {p.availableStock})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Order Quantity</label>
            <input
              type="number"
              min={1}
              required
              value={poQty}
              onChange={(e) => setPoQty(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#14233B]/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setPoSupplier(null)}
              className="px-4 py-2 rounded border border-[#14233B]/15 dark:border-white/15"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={poBusy}
              className="px-4 py-2 rounded bg-[#3478F6] text-white font-medium"
            >
              {poBusy ? 'Issuing...' : 'Send Purchase Order'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
