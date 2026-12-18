export type NavModule =
  | 'dashboard'
  | 'inventory'
  | 'workforce'
  | 'orders'
  | 'suppliers'
  | 'customers'
  | 'alerts'
  | 'intelligence';

export interface Organization {
  id: string;
  name: string;
  code: string;
  industry: string;
  region: string;
  currency: string;
}

export interface Warehouse {
  id: string;
  orgId: string;
  code: string;
  name: string;
  location: string;
  capacityUnits: number;
}

export interface Supplier {
  id: string;
  orgId: string;
  code: string;
  name: string;
  category: string;
  contactEmail: string;
  leadTimeDays: number;
  onTimeRatePct: number;
  delayedDeliveriesCount: number;
  activePoCount: number;
  status: 'preferred' | 'active' | 'watch';
}

export interface Product {
  id: string;
  orgId: string;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  warehouseId: string;
  supplierId: string;
  costPrice: number;
  sellingPrice: number;
  unit: string;
  availableStock: number;
  reservedStock: number;
  reorderThreshold: number;
  maxStockLevel: number;
  imageUrl?: string;
  lastMovedAt: string;
  createdAt: string;
}

export type StockTransactionType =
  | 'stock_in'
  | 'stock_out'
  | 'adjustment'
  | 'transfer'
  | 'reservation'
  | 'release';

export interface InventoryTransaction {
  id: string;
  orgId: string;
  productId: string;
  productName: string;
  sku: string;
  warehouseId: string;
  targetWarehouseId?: string;
  type: StockTransactionType;
  quantity: number;
  previousBalance: number;
  newBalance: number;
  reason: string;
  referenceNumber: string;
  userName: string;
  idempotencyKey: string;
  timestamp: string;
}

export interface Employee {
  id: string;
  orgId: string;
  employeeCode: string;
  name: string;
  department: string;
  designation: string;
  joiningDate: string;
  status: 'active' | 'on_leave' | 'probation' | 'inactive';
  email: string;
  phone: string;
  avatarUrl?: string;
  managerName: string;
  shift: 'Day Shift' | 'Swing Shift' | 'Night Shift';
  todayCheckInStatus: 'checked_in' | 'late' | 'absent' | 'on_leave';
  checkInTime?: string;
}

export interface Customer {
  id: string;
  orgId: string;
  accountCode: string;
  name: string;
  industry: string;
  segment: 'Enterprise' | 'Mid-Market' | 'Industrial Partner';
  accountOwner: string;
  pipelineValue: number;
  lastContactDate: string;
  nextFollowUpDate: string;
  status: 'active' | 'at_risk' | 'onboarding';
}

export interface Order {
  id: string;
  orgId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  productId: string;
  productName: string;
  quantity: number;
  totalAmount: number;
  status: 'pending' | 'processing' | 'shipped' | 'delivered';
  shipmentStatus: 'preparing' | 'in_transit' | 'delayed' | 'delivered';
  carrier: string;
  trackingCode: string;
  originWarehouseId: string;
  createdAt: string;
  promisedDate: string;
}

export interface OperationalAlert {
  id: string;
  orgId: string;
  title: string;
  description: string;
  category: 'inventory' | 'logistics' | 'workforce' | 'supplier' | 'customer';
  severity: 'critical' | 'warning' | 'info';
  status: 'open' | 'acknowledged' | 'resolved';
  entityType: string;
  entityId: string;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionNote?: string;
}

export type ActivityType =
  | 'stock_movement'
  | 'employee_checkin'
  | 'new_customer'
  | 'order_status'
  | 'supplier_update'
  | 'alert_created'
  | 'alert_resolved';

export interface ActivityEvent {
  id: string;
  orgId: string;
  type: ActivityType;
  title: string;
  detail: string;
  userName: string;
  timestamp: string;
  targetModule: NavModule;
  targetId?: string;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  stockInUnits: number;
  stockOutUnits: number;
  attendancePct: number;
  ordersFulfilled: number;
  ordersPending: number;
  pipelineValue: number;
  supplierOnTimePct: number;
  alertsOpened: number;
}

export interface ReplenishmentRecommendation {
  productId: string;
  sku: string;
  productName: string;
  warehouseName: string;
  supplierName: string;
  supplierLeadTimeDays: number;
  availableStock: number;
  reorderThreshold: number;
  avgDailyConsumption: number;
  estimatedCoverageDays: number | null;
  recommendedOrderQty: number;
  urgency: 'critical' | 'soon' | 'healthy';
  assumptions: string;
}

export interface HealthComponent {
  key: string;
  label: string;
  score: number;
  weightPct: number;
  summary: string;
}

export interface OperationsHealthIndex {
  overallScore: number;
  statusLabel: 'Optimal' | 'Stable' | 'Attention Needed' | 'Elevated Risk';
  calculatedAt: string;
  methodology: string;
  disclaimer: string;
  components: HealthComponent[];
}

export interface KpiMetric {
  id: string;
  label: string;
  value: string;
  rawValue: number;
  comparisonText: string | null;
  comparisonPositive?: boolean;
  targetModule: NavModule;
  filterHint?: string;
  tone: 'neutral' | 'accent' | 'success' | 'warning' | 'critical';
}

export interface CriticalException {
  id: string;
  title: string;
  detail: string;
  category: 'inventory' | 'supplier' | 'alert' | 'customer' | 'logistics';
  severity: 'critical' | 'warning';
  targetModule: NavModule;
  entityId: string;
  timestamp: string;
}

export interface OperationsWorkspacePayload {
  organization: Organization;
  organizations: Organization[];
  warehouses: Warehouse[];
  suppliers: Supplier[];
  products: Product[];
  transactions: InventoryTransaction[];
  employees: Employee[];
  customers: Customer[];
  orders: Order[];
  alerts: OperationalAlert[];
  activities: ActivityEvent[];
  kpis: KpiMetric[];
  healthIndex: OperationsHealthIndex;
  criticalExceptions: CriticalException[];
  replenishment: ReplenishmentRecommendation[];
  trendSeries: DailyTrendPoint[];
}

export interface AiBriefingResult {
  generatedAt: string;
  model: string;
  executiveSummary: string;
  overallRiskLevel: 'Low' | 'Moderate' | 'Elevated' | 'Critical';
  priorityActions: {
    title: string;
    module: NavModule;
    impact: string;
    rationale: string;
  }[];
  riskDrivers: string[];
  efficiencyOpportunities: string[];
}
