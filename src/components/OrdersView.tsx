import React, { useMemo, useState } from 'react';
import { Plus, Truck } from 'lucide-react';
import type { OperationsWorkspacePayload, Order } from '../types/nexora.ts';
import {
  EmptyState,
  formatCurrency,
  ModalDialog,
  StatusLabel,
  SurfaceCard,
} from './ui/Primitives.tsx';

interface OrdersViewProps {
  workspace: OperationsWorkspacePayload;
  initialFilter?: string;
  onWorkspaceUpdated: (next: OperationsWorkspacePayload) => void;
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  workspace,
  initialFilter,
  onWorkspaceUpdated,
}) => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'delayed' | 'delivered'>(
    initialFilter === 'delayed'
      ? 'delayed'
      : initialFilter === 'pending'
      ? 'pending'
      : 'all'
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formBusy, setFormBusy] = useState(false);
  const [form, setForm] = useState({
    customerId: workspace.customers[0]?.id ?? '',
    productId: workspace.products[0]?.id ?? '',
    quantity: '10',
    carrier: 'FedEx Industrial',
    promisedDays: '5',
  });

  const filteredOrders = useMemo(() => {
    return workspace.orders.filter((o) => {
      if (filter === 'pending') return o.status === 'pending' || o.status === 'processing';
      if (filter === 'delayed') return o.shipmentStatus === 'delayed';
      if (filter === 'delivered') return o.status === 'delivered';
      return true;
    });
  }, [workspace.orders, filter]);

  const handleUpdateOrder = async (
    order: Order,
    status: Order['status'],
    shipmentStatus: Order['shipmentStatus']
  ) => {
    setBusyId(order.id);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: workspace.organization.id,
          status,
          shipmentStatus,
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

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formBusy) return;
    setFormBusy(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: workspace.organization.id,
          ...form,
          quantity: Number(form.quantity),
          promisedDays: Number(form.promisedDays),
          userName: 'Claire Bennett',
        }),
      });
      const data = await res.json();
      if (res.ok && data.workspace) {
        onWorkspaceUpdated(data.workspace);
        setCreateOpen(false);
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
            Orders & Freight Logistics
          </h1>
          <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-1">
            Order fulfillment pipeline, carrier tracking, and delayed shipment escalation
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#3478F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap self-start"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Sales Order</span>
        </button>
      </div>

      <SurfaceCard className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All Orders (${workspace.orders.length})` },
              { id: 'pending', label: 'Pending / Processing' },
              { id: 'delayed', label: 'Delayed Shipments' },
              { id: 'delivered', label: 'Delivered' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                filter === f.id
                  ? 'bg-[#14233B] text-white dark:bg-[#3478F6]'
                  : 'bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B]/70 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filteredOrders.length === 0 ? (
          <EmptyState
            title="No orders match this status"
            description="Select another fulfillment filter or create a new customer order."
            actionLabel="Show All Orders"
            onAction={() => setFilter('all')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#14233B]/10 dark:border-white/10 text-[#14233B]/60 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Order / Customer</th>
                  <th className="py-2.5 px-3 font-medium">Line Item</th>
                  <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                  <th className="py-2.5 px-3 font-medium">Carrier / Tracking</th>
                  <th className="py-2.5 px-3 font-medium">Promised SLA</th>
                  <th className="py-2.5 px-3 font-medium">Fulfillment / Transit</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#14233B]/6 dark:divide-white/6">
                {filteredOrders.map((ord) => {
                  const shipTone =
                    ord.shipmentStatus === 'delayed'
                      ? 'critical'
                      : ord.shipmentStatus === 'delivered'
                      ? 'success'
                      : ord.shipmentStatus === 'in_transit'
                      ? 'accent'
                      : 'warning';
                  return (
                    <tr
                      key={ord.id}
                      className="hover:bg-[#F4F7FB] dark:hover:bg-[#182842]/60 transition-colors"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-mono font-semibold text-[#14233B] dark:text-white">
                          {ord.orderNumber}
                        </div>
                        <div className="text-[11px] text-[#14233B]/65 dark:text-slate-400">
                          {ord.customerName}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-[#14233B] dark:text-slate-100">
                          {ord.productName}
                        </div>
                        <div className="font-mono text-[11px] text-[#14233B]/55 dark:text-slate-400">
                          Qty: {ord.quantity}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                        {formatCurrency(ord.totalAmount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5 text-[#14233B] dark:text-slate-200">
                          <Truck className="w-3.5 h-3.5 text-[#18B6C9]" />
                          <span>{ord.carrier}</span>
                        </div>
                        <div className="font-mono text-[11px] text-[#14233B]/55 dark:text-slate-400">
                          {ord.trackingCode}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#14233B]/75 dark:text-slate-300">
                        {ord.promisedDate}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusLabel
                          tone={shipTone}
                          label={`${ord.status} · ${ord.shipmentStatus.replace('_', ' ')}`}
                        />
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {ord.status !== 'delivered' && (
                            <button
                              type="button"
                              disabled={busyId === ord.id}
                              onClick={() =>
                                handleUpdateOrder(
                                  ord,
                                  ord.status === 'pending'
                                    ? 'processing'
                                    : ord.status === 'processing'
                                    ? 'shipped'
                                    : 'delivered',
                                  ord.status === 'shipped' ? 'delivered' : 'in_transit'
                                )
                              }
                              className="px-2.5 py-1 text-[11px] font-medium rounded border border-[#3478F6]/40 text-[#3478F6] hover:bg-[#3478F6]/10"
                            >
                              {ord.status === 'shipped' ? 'Mark Delivered' : 'Advance'}
                            </button>
                          )}
                          {ord.shipmentStatus === 'in_transit' && (
                            <button
                              type="button"
                              disabled={busyId === ord.id}
                              onClick={() =>
                                handleUpdateOrder(ord, 'shipped', 'delayed')
                              }
                              className="px-2.5 py-1 text-[11px] font-medium rounded border border-[#DC4C4C]/35 text-[#DC4C4C] hover:bg-[#DC4C4C]/10"
                            >
                              Flag Delay
                            </button>
                          )}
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

      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Customer Sales Order"
      >
        <form onSubmit={handleCreateOrder} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">Customer Account</label>
            <select
              value={form.customerId}
              onChange={(e) => setForm({ ...form, customerId: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
            >
              {workspace.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.accountCode})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Product SKU</label>
            <select
              value={form.productId}
              onChange={(e) => setForm({ ...form, productId: e.target.value })}
              className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
            >
              {workspace.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.name} (${p.sellingPrice})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Quantity</label>
              <input
                type="number"
                min={1}
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Carrier</label>
              <input
                type="text"
                required
                value={form.carrier}
                onChange={(e) => setForm({ ...form, carrier: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">SLA Days</label>
              <input
                type="number"
                min={1}
                required
                value={form.promisedDays}
                onChange={(e) => setForm({ ...form, promisedDays: e.target.value })}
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
              {formBusy ? 'Creating...' : 'Create Order'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
