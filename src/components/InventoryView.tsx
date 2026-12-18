import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  Plus,
  QrCode,
  Search,
  ShoppingCart,
} from 'lucide-react';
import type {
  OperationsWorkspacePayload,
  Product,
  StockTransactionType,
} from '../types/nexora.ts';
import {
  EmptyState,
  formatCurrency,
  formatRelativeTime,
  ModalDialog,
  SectionHeader,
  StatusLabel,
  SurfaceCard,
} from './ui/Primitives.tsx';

interface InventoryViewProps {
  workspace: OperationsWorkspacePayload;
  initialFilter?: string;
  onWorkspaceUpdated: (next: OperationsWorkspacePayload) => void;
}

type InventoryTab = 'catalog' | 'ledger' | 'replenishment' | 'analytics';
type CatalogFilter = 'all' | 'low_stock' | 'overstock' | 'slow_moving';

export const InventoryView: React.FC<InventoryViewProps> = ({
  workspace,
  initialFilter,
  onWorkspaceUpdated,
}) => {
  const [tab, setTab] = useState<InventoryTab>(
    initialFilter === 'replenishment' ? 'replenishment' : 'catalog'
  );
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>(
    initialFilter === 'low_stock' ? 'low_stock' : 'all'
  );
  const [warehouseFilter, setWarehouseFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(initialFilter === 'new_tx');
  const [txProductId, setTxProductId] = useState<string>(
    workspace.products[0]?.id ?? ''
  );
  const [txType, setTxType] = useState<StockTransactionType>('stock_in');
  const [txQty, setTxQty] = useState<string>('10');
  const [txTargetWh, setTxTargetWh] = useState<string>('');
  const [txReason, setTxReason] = useState('');
  const [txRef, setTxRef] = useState('');
  const [txKey, setTxKey] = useState<string>(() => crypto.randomUUID());
  const [txBusy, setTxBusy] = useState(false);
  const [txError, setTxError] = useState<string | null>(null);

  const [newProdOpen, setNewProdOpen] = useState(false);
  const [prodBusy, setProdBusy] = useState(false);
  const [prodError, setProdError] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    sku: '',
    barcode: '',
    category: 'Automation Electronics',
    warehouseId: workspace.warehouses[0]?.id ?? '',
    supplierId: workspace.suppliers[0]?.id ?? '',
    costPrice: '120',
    sellingPrice: '215',
    unit: 'units',
    initialStock: '50',
    reorderThreshold: '20',
    maxStockLevel: '200',
  });

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [poFeedback, setPoFeedback] = useState<string | null>(null);

  const warehouseMap = useMemo(
    () => new Map(workspace.warehouses.map((w) => [w.id, w.name])),
    [workspace.warehouses]
  );
  const supplierMap = useMemo(
    () => new Map(workspace.suppliers.map((s) => [s.id, s.name])),
    [workspace.suppliers]
  );

  const slowMovingCutoff = Date.now() - 14 * 86_400_000;

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.products.filter((p) => {
      if (warehouseFilter !== 'all' && p.warehouseId !== warehouseFilter) return false;
      if (catalogFilter === 'low_stock' && p.availableStock > p.reorderThreshold)
        return false;
      if (catalogFilter === 'overstock' && p.availableStock <= p.maxStockLevel)
        return false;
      if (
        catalogFilter === 'slow_moving' &&
        new Date(p.lastMovedAt).getTime() >= slowMovingCutoff
      )
        return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !p.barcode.includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workspace.products, warehouseFilter, catalogFilter, search, slowMovingCutoff]);

  const inventoryStats = useMemo(() => {
    const totalCost = workspace.products.reduce(
      (sum, p) => sum + (p.availableStock + p.reservedStock) * p.costPrice,
      0
    );
    const totalRetail = workspace.products.reduce(
      (sum, p) => sum + (p.availableStock + p.reservedStock) * p.sellingPrice,
      0
    );
    const lowCount = workspace.products.filter(
      (p) => p.availableStock <= p.reorderThreshold
    ).length;
    const overCount = workspace.products.filter(
      (p) => p.availableStock > p.maxStockLevel
    ).length;
    const slowCount = workspace.products.filter(
      (p) => new Date(p.lastMovedAt).getTime() < slowMovingCutoff
    ).length;
    return { totalCost, totalRetail, lowCount, overCount, slowCount };
  }, [workspace.products, slowMovingCutoff]);

  // Analytics: Warehouse x Category Heatmap + Category Valuation
  const { categories, heatmapMatrix, categoryTotals, warehouseTotals } = useMemo(() => {
    const catSet = Array.from(new Set(workspace.products.map((p) => p.category)));
    const matrix = new Map<string, number>();
    const catVal = new Map<string, { value: number; units: number }>();
    const whVal = new Map<string, { value: number; units: number }>();

    for (const p of workspace.products) {
      const val = p.availableStock * p.costPrice;
      const key = `${p.warehouseId}::${p.category}`;
      matrix.set(key, (matrix.get(key) ?? 0) + val);

      const curCat = catVal.get(p.category) ?? { value: 0, units: 0 };
      catVal.set(p.category, {
        value: curCat.value + val,
        units: curCat.units + p.availableStock,
      });

      const curWh = whVal.get(p.warehouseId) ?? { value: 0, units: 0 };
      whVal.set(p.warehouseId, {
        value: curWh.value + val,
        units: curWh.units + p.availableStock,
      });
    }

    return {
      categories: catSet,
      heatmapMatrix: matrix,
      categoryTotals: Array.from(catVal.entries()).sort((a, b) => b[1].value - a[1].value),
      warehouseTotals: whVal,
    };
  }, [workspace.products]);

  const openTxForProduct = (product: Product, presetType: StockTransactionType = 'stock_in') => {
    setTxProductId(product.id);
    setTxType(presetType);
    setTxQty('10');
    setTxTargetWh(
      workspace.warehouses.find((w) => w.id !== product.warehouseId)?.id ?? ''
    );
    setTxReason('');
    setTxRef('');
    setTxError(null);
    setTxKey(crypto.randomUUID());
    setTxModalOpen(true);
  };

  const submitStockTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (txBusy) return;
    setTxBusy(true);
    setTxError(null);
    try {
      const res = await fetch('/api/inventory/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: workspace.organization.id,
          productId: txProductId,
          type: txType,
          quantity: Number(txQty),
          targetWarehouseId: txType === 'transfer' ? txTargetWh : undefined,
          reason: txReason,
          referenceNumber: txRef,
          userName: 'Claire Bennett',
          idempotencyKey: txKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Transaction failed');
      onWorkspaceUpdated(data.workspace);
      setTxModalOpen(false);
    } catch (err) {
      setTxError(err instanceof Error ? err.message : 'Stock transaction failed');
    } finally {
      setTxBusy(false);
    }
  };

  const submitNewProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prodBusy) return;
    setProdBusy(true);
    setProdError(null);
    try {
      const res = await fetch('/api/inventory/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: workspace.organization.id,
          ...prodForm,
          costPrice: Number(prodForm.costPrice),
          sellingPrice: Number(prodForm.sellingPrice),
          initialStock: Number(prodForm.initialStock),
          reorderThreshold: Number(prodForm.reorderThreshold),
          maxStockLevel: Number(prodForm.maxStockLevel),
          userName: 'Claire Bennett',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to register SKU');
      onWorkspaceUpdated(data.workspace);
      setNewProdOpen(false);
      setProdForm((prev) => ({ ...prev, name: '', sku: '', barcode: '' }));
    } catch (err) {
      setProdError(err instanceof Error ? err.message : 'Failed to register SKU');
    } finally {
      setProdBusy(false);
    }
  };

  const handleIssuePo = async (productId: string, supplierName: string, qty: number) => {
    const product = workspace.products.find((p) => p.id === productId);
    if (!product) return;
    try {
      const res = await fetch('/api/suppliers/po', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: workspace.organization.id,
          supplierId: product.supplierId,
          productId: product.id,
          quantity: qty,
          userName: 'Claire Bennett',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'PO creation failed');
      onWorkspaceUpdated(data.workspace);
      setPoFeedback(`Issued ${data.referenceNumber} to ${supplierName} for ${qty} ${product.unit}.`);
    } catch (err) {
      setPoFeedback(err instanceof Error ? err.message : 'Failed to issue PO');
    }
  };

  const scannedProduct = useMemo(() => {
    const q = scanInput.trim().toLowerCase();
    if (!q) return null;
    return (
      workspace.products.find(
        (p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q
      ) ?? null
    );
  }, [scanInput, workspace.products]);

  const adjustmentTxs = useMemo(
    () => workspace.transactions.filter((t) => t.type === 'adjustment'),
    [workspace.transactions]
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#14233B] dark:text-white">
            Inventory Intelligence Engine
          </h1>
          <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-1">
            Atomic stock transactions, immutable ledger tracking, and rule-based replenishment coverage
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setScanInput('');
              setScannerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#14233B]/15 dark:border-white/15 bg-white dark:bg-[#111D30] text-[#14233B] dark:text-slate-100 hover:bg-[#F4F7FB] dark:hover:bg-[#182842] transition-colors whitespace-nowrap"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan Barcode / QR</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (workspace.products[0]) openTxForProduct(workspace.products[0], 'stock_in');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#14233B]/15 dark:border-white/15 bg-white dark:bg-[#111D30] text-[#14233B] dark:text-slate-100 hover:bg-[#F4F7FB] dark:hover:bg-[#182842] transition-colors whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Stock Movement</span>
          </button>
          <button
            type="button"
            onClick={() => setNewProdOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#3478F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Register SKU</span>
          </button>
        </div>
      </div>

      {/* Valuation & Stock Health Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <SurfaceCard className="p-4">
          <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400">
            Cost Valuation
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#14233B] dark:text-white">
            {formatCurrency(inventoryStats.totalCost)}
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400">
            Retail Valuation
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#3478F6] dark:text-sky-400">
            {formatCurrency(inventoryStats.totalRetail)}
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400">
            Low-Stock SKUs
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#DC4C4C] dark:text-rose-400">
            {inventoryStats.lowCount}
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400">
            Overstock SKUs
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#B77514] dark:text-amber-400">
            {inventoryStats.overCount}
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-4 col-span-2 lg:col-span-1">
          <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400">
            Slow-Moving (&gt;14d)
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#14233B] dark:text-white">
            {inventoryStats.slowCount}
          </div>
        </SurfaceCard>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#14233B]/5 dark:bg-white/5 w-fit">
        {(
          [
            { id: 'catalog', label: 'SKU Catalog' },
            { id: 'ledger', label: `Transaction Ledger (${workspace.transactions.length})` },
            { id: 'replenishment', label: 'Replenishment & Discrepancies' },
            { id: 'analytics', label: 'Heatmap & Analytics' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white dark:bg-[#1C3557] text-[#14233B] dark:text-white shadow-xs'
                : 'text-[#14233B]/70 dark:text-slate-400 hover:text-[#14233B] dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {poFeedback && (
        <div className="p-3 rounded-md border border-[#16A36A]/30 bg-[#16A36A]/8 text-xs text-[#16A36A] dark:text-emerald-300 flex items-center justify-between">
          <span>{poFeedback}</span>
          <button
            type="button"
            onClick={() => setPoFeedback(null)}
            className="text-xs underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: CATALOG */}
      {tab === 'catalog' && (
        <SurfaceCard className="p-4 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All SKUs' },
                  { id: 'low_stock', label: 'Low Stock' },
                  { id: 'overstock', label: 'Overstock' },
                  { id: 'slow_moving', label: 'Slow Moving' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCatalogFilter(f.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    catalogFilter === f.id
                      ? 'bg-[#14233B] text-white dark:bg-[#3478F6]'
                      : 'bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B]/70 dark:text-slate-300 hover:bg-[#14233B]/10'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={warehouseFilter}
                onChange={(e) => setWarehouseFilter(e.target.value)}
                aria-label="Filter by warehouse"
                className="px-3 py-1.5 text-xs rounded-md border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B] dark:text-slate-200"
              >
                <option value="all">All Warehouses</option>
                {workspace.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#14233B]/45 dark:text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter SKU, barcode, item..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-md border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] text-[#14233B] dark:text-white focus:outline-none focus:border-[#3478F6]"
                />
              </div>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyState
              title="No matching inventory items"
              description="Try adjusting your warehouse or stock status filter, or register a new SKU."
              actionLabel="Reset Filters"
              onAction={() => {
                setCatalogFilter('all');
                setWarehouseFilter('all');
                setSearch('');
              }}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#14233B]/10 dark:border-white/10 text-[#14233B]/60 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">Product / SKU</th>
                    <th className="py-2.5 px-3 font-medium">Facility</th>
                    <th className="py-2.5 px-3 font-medium text-right">Available</th>
                    <th className="py-2.5 px-3 font-medium text-right">Reserved</th>
                    <th className="py-2.5 px-3 font-medium text-right">Reorder Floor</th>
                    <th className="py-2.5 px-3 font-medium text-right">Cost / Sell</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#14233B]/6 dark:divide-white/6">
                  {filteredProducts.map((p) => {
                    const isLow = p.availableStock <= p.reorderThreshold;
                    const isOver = p.availableStock > p.maxStockLevel;
                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-[#F4F7FB] dark:hover:bg-[#182842]/60 transition-colors"
                      >
                        <td className="py-2.5 pr-4">
                          <div className="flex items-center gap-3">
                            {p.imageUrl ? (
                              <img
                                src={p.imageUrl}
                                alt={p.name}
                                referrerPolicy="no-referrer"
                                className="w-10 h-8 rounded object-cover border border-[#14233B]/10 dark:border-white/10 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-8 rounded bg-[#14233B]/5 dark:bg-white/5 flex items-center justify-center shrink-0">
                                <Boxes className="w-4 h-4 text-[#14233B]/45 dark:text-slate-400" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-[#14233B] dark:text-slate-100 truncate">
                                {p.name}
                              </div>
                              <div className="font-mono text-[11px] text-[#14233B]/55 dark:text-slate-400">
                                {p.sku} · {p.category} · {p.barcode}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#14233B]/80 dark:text-slate-300">
                          <div>{warehouseMap.get(p.warehouseId)}</div>
                          <div className="text-[11px] text-[#14233B]/55 dark:text-slate-400">
                            {supplierMap.get(p.supplierId)}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#14233B] dark:text-white">
                          {p.availableStock} {p.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#14233B]/75 dark:text-slate-300">
                          {p.reservedStock}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#14233B]/65 dark:text-slate-400">
                          {p.reorderThreshold} / {p.maxStockLevel}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          <div className="text-[#14233B] dark:text-slate-200">
                            ${p.costPrice}
                          </div>
                          <div className="text-[11px] text-[#14233B]/55 dark:text-slate-400">
                            ${p.sellingPrice}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          {isLow ? (
                            <StatusLabel
                              tone={p.availableStock <= p.reorderThreshold * 0.65 ? 'critical' : 'warning'}
                              label="Low Stock"
                            />
                          ) : isOver ? (
                            <StatusLabel tone="warning" label="Overstock" />
                          ) : (
                            <StatusLabel tone="success" label="Nominal" />
                          )}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => openTxForProduct(p, isLow ? 'stock_in' : 'stock_out')}
                            className="px-2.5 py-1 text-xs font-medium rounded border border-[#3478F6]/40 text-[#3478F6] hover:bg-[#3478F6]/10 transition-colors whitespace-nowrap"
                          >
                            Transact
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SurfaceCard>
      )}

      {/* TAB 2: IMMUTABLE TRANSACTION LEDGER */}
      {tab === 'ledger' && (
        <SurfaceCard className="p-4 space-y-4">
          <SectionHeader
            title="Immutable Inventory Transaction Ledger"
            subtitle="Append-only audit trail protected against concurrent race conditions and duplicate submissions"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#14233B]/10 dark:border-white/10 text-[#14233B]/60 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Reference / ID</th>
                  <th className="py-2.5 px-3 font-medium">Product</th>
                  <th className="py-2.5 px-3 font-medium">Type</th>
                  <th className="py-2.5 px-3 font-medium text-right">Qty</th>
                  <th className="py-2.5 px-3 font-medium text-right">Prev → New</th>
                  <th className="py-2.5 px-3 font-medium">Reason</th>
                  <th className="py-2.5 px-3 font-medium">User</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#14233B]/6 dark:divide-white/6">
                {workspace.transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-[#F4F7FB] dark:hover:bg-[#182842]/60 transition-colors"
                  >
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-[#14233B] dark:text-slate-200">
                      <div>{tx.referenceNumber}</div>
                      <div className="text-[#14233B]/45 dark:text-slate-500">{tx.id}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-[#14233B] dark:text-slate-100">
                        {tx.productName}
                      </div>
                      <div className="font-mono text-[11px] text-[#14233B]/55 dark:text-slate-400">
                        {tx.sku}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono uppercase text-[11px] text-[#3478F6] dark:text-sky-400">
                      {tx.type.replace('_', ' ')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                      {tx.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#14233B]/75 dark:text-slate-300">
                      {tx.previousBalance} → {tx.newBalance}
                    </td>
                    <td className="py-2.5 px-3 text-[#14233B]/75 dark:text-slate-300 max-w-xs truncate">
                      {tx.reason}
                    </td>
                    <td className="py-2.5 px-3 text-[#14233B]/75 dark:text-slate-300">
                      {tx.userName}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-[11px] text-[#14233B]/55 dark:text-slate-400">
                      {formatRelativeTime(tx.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 3: REPLENISHMENT & DISCREPANCIES */}
      {tab === 'replenishment' && (
        <div className="space-y-5">
          <SurfaceCard className="p-4 space-y-4">
            <SectionHeader
              title="Rule-Based Replenishment Recommendations"
              subtitle="Deterministic estimates derived from 30-day outbound consumption history and supplier lead times (rule-based calculation, not ML)"
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#14233B]/10 dark:border-white/10 text-[#14233B]/60 dark:text-slate-400">
                    <th className="py-2.5 pr-3 font-medium">SKU / Product</th>
                    <th className="py-2.5 px-3 font-medium text-right">Available</th>
                    <th className="py-2.5 px-3 font-medium text-right">Avg Daily Usage</th>
                    <th className="py-2.5 px-3 font-medium text-right">Est. Coverage</th>
                    <th className="py-2.5 px-3 font-medium text-right">Suggested PO</th>
                    <th className="py-2.5 px-3 font-medium">Assumptions</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#14233B]/6 dark:divide-white/6">
                  {workspace.replenishment.map((rec) => (
                    <tr
                      key={rec.productId}
                      className="hover:bg-[#F4F7FB] dark:hover:bg-[#182842]/60 transition-colors"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-[#14233B] dark:text-slate-100">
                          {rec.productName}
                        </div>
                        <div className="font-mono text-[11px] text-[#14233B]/55 dark:text-slate-400">
                          {rec.sku} · {rec.supplierName} ({rec.supplierLeadTimeDays}d lead)
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                        {rec.availableStock}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {rec.avgDailyConsumption}/day
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {rec.estimatedCoverageDays !== null
                          ? `${rec.estimatedCoverageDays}d`
                          : 'N/A'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#3478F6] dark:text-sky-400">
                        {rec.recommendedOrderQty > 0 ? `+${rec.recommendedOrderQty}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-[#14233B]/65 dark:text-slate-400 max-w-sm">
                        {rec.assumptions}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        {rec.recommendedOrderQty > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleIssuePo(
                                rec.productId,
                                rec.supplierName,
                                rec.recommendedOrderQty
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-[#3478F6] hover:bg-[#2563EB] text-white transition-colors whitespace-nowrap"
                          >
                            <ShoppingCart className="w-3 h-3" />
                            <span>Issue PO</span>
                          </button>
                        ) : (
                          <StatusLabel tone="success" label="Covered" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>

          {/* Stock Discrepancy & Adjustment Monitor */}
          <SurfaceCard className="p-4 space-y-3">
            <SectionHeader
              title="Cycle Count Adjustments & Discrepancy Monitor"
              subtitle="Audited stock adjustments recorded outside standard inbound/outbound flows"
            />
            {adjustmentTxs.length === 0 ? (
              <p className="text-xs text-[#14233B]/60 dark:text-slate-400 py-4">
                No manual cycle-count discrepancies recorded in the current ledger.
              </p>
            ) : (
              <div className="divide-y divide-[#14233B]/8 dark:divide-white/8 text-xs">
                {adjustmentTxs.map((adj) => (
                  <div key={adj.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div>
                      <span className="font-semibold text-[#14233B] dark:text-white">
                        {adj.productName} ({adj.sku})
                      </span>
                      <div className="text-[11px] text-[#14233B]/60 dark:text-slate-400">
                        {adj.reason} · Adjusted by {adj.userName}
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-right">
                      <span className="font-semibold text-[#B77514] dark:text-amber-400">
                        {adj.previousBalance} → {adj.newBalance}
                      </span>
                      <div className="text-[11px] text-[#14233B]/50 dark:text-slate-400">
                        {formatRelativeTime(adj.timestamp)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
      )}

      {/* TAB 4: HEATMAP & ANALYTICS */}
      {tab === 'analytics' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Warehouse x Category Valuation Heatmap */}
          <SurfaceCard className="xl:col-span-7 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#3478F6]" />
              <h2 className="text-base font-semibold text-[#14233B] dark:text-white">
                Warehouse × Category Inventory Heatmap
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#14233B]/10 dark:border-white/10 text-[#14233B]/65 dark:text-slate-400">
                    <th className="py-2 pr-3 text-left font-medium">Facility</th>
                    {categories.map((cat) => (
                      <th key={cat} className="py-2 px-2 text-right font-medium">
                        {cat}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#14233B]/8 dark:divide-white/8">
                  {workspace.warehouses.map((wh) => (
                    <tr key={wh.id}>
                      <td className="py-2.5 pr-3 font-medium text-[#14233B] dark:text-slate-100 whitespace-nowrap">
                        {wh.name}
                      </td>
                      {categories.map((cat) => {
                        const val = heatmapMatrix.get(`${wh.id}::${cat}`) ?? 0;
                        const intensity =
                          val > 35000
                            ? 'bg-[#3478F6]/25 text-[#14233B] dark:text-white font-semibold'
                            : val > 10000
                            ? 'bg-[#3478F6]/12 text-[#14233B] dark:text-slate-200'
                            : val > 0
                            ? 'bg-[#18B6C9]/10 text-[#14233B]/80 dark:text-slate-300'
                            : 'text-[#14233B]/35 dark:text-slate-600';
                        return (
                          <td
                            key={cat}
                            className={`py-2.5 px-2 text-right font-mono tabular-nums rounded ${intensity}`}
                          >
                            {val > 0 ? formatCurrency(val) : '—'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>

          {/* Category Valuation & Warehouse Comparison */}
          <SurfaceCard className="xl:col-span-5 p-5 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#14233B] dark:text-white">
                Category Capital Allocation
              </h2>
              <div className="mt-3 space-y-3">
                {categoryTotals.map(([cat, stats]) => {
                  const pct =
                    inventoryStats.totalCost > 0
                      ? Math.round((stats.value / inventoryStats.totalCost) * 100)
                      : 0;
                  return (
                    <div key={cat}>
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#14233B] dark:text-slate-200">
                          {cat}
                        </span>
                        <span className="font-mono tabular-nums text-[#14233B]/75 dark:text-slate-300">
                          {formatCurrency(stats.value)} ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded-full bg-[#14233B]/8 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#3478F6] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[#14233B]/10 dark:border-white/10">
              <h3 className="text-xs font-semibold text-[#14233B] dark:text-white mb-2.5">
                Facility Unit Load vs Capacity
              </h3>
              <div className="space-y-2.5">
                {workspace.warehouses.map((wh) => {
                  const units = warehouseTotals.get(wh.id)?.units ?? 0;
                  const utilPct = Math.min(100, Math.round((units / wh.capacityUnits) * 100));
                  return (
                    <div key={wh.id} className="flex items-center justify-between text-xs">
                      <span className="text-[#14233B]/80 dark:text-slate-300">{wh.name}</span>
                      <span className="font-mono tabular-nums text-[#14233B] dark:text-white">
                        {units.toLocaleString()} / {wh.capacityUnits.toLocaleString()} ({utilPct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* MODAL: RECORD ATOMIC STOCK TRANSACTION */}
      <ModalDialog
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        title="Execute Stock Transaction"
        subtitle="Atomic, idempotent inventory mutation recorded to immutable ledger"
      >
        <form onSubmit={submitStockTransaction} className="space-y-3.5 text-xs">
          {txError && (
            <div className="p-3 rounded border border-[#DC4C4C]/40 bg-[#DC4C4C]/8 text-[#DC4C4C] dark:text-rose-300">
              {txError}
            </div>
          )}

          <div>
            <label className="block font-medium mb-1">Product SKU</label>
            <select
              value={txProductId}
              onChange={(e) => setTxProductId(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
            >
              {workspace.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.name} ({p.availableStock} avail / {p.reservedStock} res)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Transaction Type</label>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as StockTransactionType)}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              >
                <option value="stock_in">Stock-In (Receiving)</option>
                <option value="stock_out">Stock-Out (Issue)</option>
                <option value="adjustment">Adjustment (Set Balance)</option>
                <option value="transfer">Warehouse Transfer</option>
                <option value="reservation">Reserve Stock</option>
                <option value="release">Release Reservation</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">
                {txType === 'adjustment' ? 'New Balance' : 'Quantity'}
              </label>
              <input
                type="number"
                min={1}
                required
                value={txQty}
                onChange={(e) => setTxQty(e.target.value)}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono tabular-nums"
              />
            </div>
          </div>

          {txType === 'transfer' && (
            <div>
              <label className="block font-medium mb-1">Destination Warehouse</label>
              <select
                value={txTargetWh}
                onChange={(e) => setTxTargetWh(e.target.value)}
                required
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              >
                <option value="">Select warehouse...</option>
                {workspace.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.location})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Reference Number</label>
              <input
                type="text"
                value={txRef}
                onChange={(e) => setTxRef(e.target.value)}
                placeholder="e.g. PO-88430 or WO-102"
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Reason</label>
              <input
                type="text"
                required
                value={txReason}
                onChange={(e) => setTxReason(e.target.value)}
                placeholder="Cycle count / Assembly pull"
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#14233B]/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setTxModalOpen(false)}
              className="px-4 py-2 rounded border border-[#14233B]/15 dark:border-white/15"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={txBusy}
              className="px-4 py-2 rounded bg-[#3478F6] hover:bg-[#2563EB] disabled:opacity-50 text-white font-medium"
            >
              {txBusy ? 'Committing...' : 'Commit Transaction'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* MODAL: REGISTER NEW SKU */}
      <ModalDialog
        open={newProdOpen}
        onClose={() => setNewProdOpen(false)}
        title="Register New Inventory SKU"
        subtitle="Generates tracking SKU & barcode if omitted"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={submitNewProduct} className="space-y-3 text-xs">
          {prodError && (
            <div className="p-3 rounded border border-[#DC4C4C]/40 bg-[#DC4C4C]/8 text-[#DC4C4C]">
              {prodError}
            </div>
          )}

          <div>
            <label className="block font-medium mb-1">Product Name</label>
            <input
              type="text"
              required
              value={prodForm.name}
              onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
              placeholder="e.g. Variable Frequency Drive 7.5kW"
              className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">SKU (auto if blank)</label>
              <input
                type="text"
                value={prodForm.sku}
                onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                placeholder="NX-VFD-7500"
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Barcode (auto if blank)</label>
              <input
                type="text"
                value={prodForm.barcode}
                onChange={(e) => setProdForm({ ...prodForm, barcode: e.target.value })}
                placeholder="8904120..."
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Category</label>
              <input
                type="text"
                required
                value={prodForm.category}
                onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Warehouse</label>
              <select
                value={prodForm.warehouseId}
                onChange={(e) => setProdForm({ ...prodForm, warehouseId: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              >
                {workspace.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Supplier</label>
              <select
                value={prodForm.supplierId}
                onChange={(e) => setProdForm({ ...prodForm, supplierId: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              >
                {workspace.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Cost Price ($)</label>
              <input
                type="number"
                min={1}
                required
                value={prodForm.costPrice}
                onChange={(e) => setProdForm({ ...prodForm, costPrice: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Selling Price ($)</label>
              <input
                type="number"
                min={1}
                required
                value={prodForm.sellingPrice}
                onChange={(e) => setProdForm({ ...prodForm, sellingPrice: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Unit</label>
              <input
                type="text"
                required
                value={prodForm.unit}
                onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Opening Stock</label>
              <input
                type="number"
                min={0}
                required
                value={prodForm.initialStock}
                onChange={(e) => setProdForm({ ...prodForm, initialStock: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Reorder Floor</label>
              <input
                type="number"
                min={1}
                required
                value={prodForm.reorderThreshold}
                onChange={(e) =>
                  setProdForm({ ...prodForm, reorderThreshold: e.target.value })
                }
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Max Stock Level</label>
              <input
                type="number"
                min={5}
                required
                value={prodForm.maxStockLevel}
                onChange={(e) => setProdForm({ ...prodForm, maxStockLevel: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#14233B]/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setNewProdOpen(false)}
              className="px-4 py-2 rounded border border-[#14233B]/15 dark:border-white/15"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={prodBusy}
              className="px-4 py-2 rounded bg-[#3478F6] hover:bg-[#2563EB] disabled:opacity-50 text-white font-medium"
            >
              {prodBusy ? 'Saving...' : 'Register Product'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* MODAL: QR / BARCODE SCANNER WITH MANUAL FALLBACK */}
      <ModalDialog
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        title="Barcode & QR Quick Lookup"
        subtitle="Enter scanned barcode or SKU value for immediate stock intake or issue"
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block font-medium mb-1">Barcode / SKU Input</label>
            <input
              type="text"
              autoFocus
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder="Scan or type barcode (e.g. 8904120080041) or SKU..."
              className="w-full px-3 py-2 rounded border border-[#14233B]/15 dark:border-white/15 bg-[#F4F7FB] dark:bg-[#0B1320] font-mono"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <span className="text-[11px] text-[#14233B]/55 dark:text-slate-400 mr-1">
              Sample scans:
            </span>
            {workspace.products.slice(0, 3).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setScanInput(p.barcode)}
                className="px-2 py-1 rounded bg-[#F4F7FB] dark:bg-[#0B1320] border border-[#14233B]/10 dark:border-white/10 font-mono text-[11px] hover:border-[#3478F6]"
              >
                {p.barcode}
              </button>
            ))}
          </div>

          {scannedProduct ? (
            <div className="p-4 rounded-md border border-[#16A36A]/35 bg-[#16A36A]/6 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm text-[#14233B] dark:text-white">
                    {scannedProduct.name}
                  </div>
                  <div className="font-mono text-[11px] text-[#14233B]/65 dark:text-slate-400">
                    {scannedProduct.sku} · {warehouseMap.get(scannedProduct.warehouseId)}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-base font-bold text-[#14233B] dark:text-white">
                    {scannedProduct.availableStock} {scannedProduct.unit}
                  </div>
                  <div className="text-[11px] text-[#14233B]/55 dark:text-slate-400">
                    Reserved: {scannedProduct.reservedStock}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setScannerOpen(false);
                    openTxForProduct(scannedProduct, 'stock_in');
                  }}
                  className="flex-1 py-2 rounded bg-[#16A36A] hover:bg-[#15803D] text-white font-medium"
                >
                  Quick Stock-In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScannerOpen(false);
                    openTxForProduct(scannedProduct, 'stock_out');
                  }}
                  className="flex-1 py-2 rounded bg-[#14233B] hover:bg-[#1C3557] text-white font-medium"
                >
                  Quick Stock-Out
                </button>
              </div>
            </div>
          ) : (
            scanInput.trim() && (
              <div className="p-3 rounded border border-[#14233B]/10 dark:border-white/10 text-[#14233B]/65 dark:text-slate-400">
                No SKU matched "{scanInput}". Verify barcode digits or register a new SKU.
              </div>
            )
          )}
        </div>
      </ModalDialog>
    </div>
  );
};
