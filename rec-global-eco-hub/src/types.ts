export type UserRole = 'admin' | 'client';
export type UserStatus = 'active' | 'suspended';

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  companyName?: string;
  nip?: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FleetStatus = 'active' | 'transit' | 'charging' | 'standby' | 'maintenance';
export type FleetVisibility = 'public' | 'client' | 'internal';

export interface FleetUnit {
  id: string;
  code: string;
  name: string;
  vehicleModel: string;
  trailerSpec: string;
  status: FleetStatus;
  visibility: FleetVisibility;
  assignedClientId: string;
  city: string;
  region: string;
  siteName: string;
  lat: number;
  lng: number;
  shiftMode: string;
  shiftProgress: number;
  workStage: string;
  operatorName: string;
  batteryEvPct: number;
  batteryLifepo4Pct: number;
  batteryLifepo4Kwh: number;
  solarOutputKw: number;
  galLoadKw: number;
  emsNetKw: number;
  processedKgShift: number;
  producedUnitsShift: number;
  targetUnitsShift: number;
  currentMaterial: string;
  galleryUrls: string[];
  lastTelemetryIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WorkReportType = 'progress' | 'verification' | 'issue' | 'approval';
export type WorkReportStatus = 'pending' | 'approved' | 'rejected';

export interface WorkReport {
  id: string;
  unitId: string;
  unitCode: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  reportType: WorkReportType;
  title: string;
  notes: string;
  reportedProgress: number;
  processedKg: number;
  status: WorkReportStatus;
  reviewedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtIso?: string;
}

export type ProductCategory =
  | 'plyty-budowlane'
  | 'plyty-wykonczeniowe'
  | 'plyty-konstrukcyjne'
  | 'kostka'
  | 'prefabrykaty'
  | 'akcesoria';

export type ProductUnit = 'szt.' | 'm²' | 'paleta' | 'kpl.' | 'm³';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  equivalentOf: string;
  summary: string;
  priceNetPln: number;
  unit: ProductUnit;
  unitsPerPallet: number;
  areaPerUnitM2: number;
  weightKg: number;
  stockQty: number;
  minOrderB2B: number;
  b2bDiscountPct: number;
  dimensions: string;
  fireClass: string;
  recycledContentPct: number;
  co2SavedKgPerUnit: number;
  dppCode: string;
  dppBatch: string;
  dppCert: string;
  dppOriginUnit: string;
  imageUrl: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  qty: number;
}

export interface OrderLineItem {
  productId: string;
  sku: string;
  name: string;
  qty: number;
  unit: ProductUnit;
  unitPriceNet: number;
  lineNetPln: number;
}

export type CustomerType = 'b2b' | 'client';
export type OrderStatus =
  | 'new'
  | 'confirmed'
  | 'in_production'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerType: CustomerType;
  customerName: string;
  customerEmail: string;
  companyName: string;
  nip: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryPostal: string;
  notes: string;
  itemsCount: number;
  subtotalNetPln: number;
  discountPln: number;
  vatPln: number;
  totalGrossPln: number;
  totalWeightKg: number;
  totalCo2SavedKg: number;
  status: OrderStatus;
  assignedUnitCode: string;
  items: OrderLineItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtIso?: string;
}

export type ConnectorSourceType = 'telemetry' | 'schedule' | 'work_status' | 'erp';
export type ConnectorAuthType = 'none' | 'bearer_proxy' | 'api_key_proxy';
export type ConnectorMode = 'demo' | 'live';
export type ConnectorSyncStatus = 'ok' | 'demo' | 'error';

export interface ApiConnector {
  id: string;
  name: string;
  sourceType: ConnectorSourceType;
  endpointUrl: string;
  authType: ConnectorAuthType;
  authHeaderName: string;
  mode: ConnectorMode;
  pollIntervalSec: number;
  isEnabled: boolean;
  lastSyncIso: string;
  lastSyncStatus: ConnectorSyncStatus;
  lastSyncMessage: string;
  mappingNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type LogCategory = 'fleet' | 'marketplace' | 'order' | 'user' | 'api' | 'verification';

export interface OperationalLog {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: UserRole;
  category: LogCategory;
  action: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
  createdAtIso?: string;
}

export type AppRoute = 'map' | 'marketplace' | 'client' | 'admin';

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  'plyty-budowlane': 'Płyty budowlane',
  'plyty-wykonczeniowe': 'Płyty wykończeniowe',
  'plyty-konstrukcyjne': 'Płyty konstrukcyjne',
  kostka: 'Kostka i nawierzchnie',
  prefabrykaty: 'Prefabrykaty modułowe',
  akcesoria: 'Akcesoria montażowe',
};

export const FLEET_STATUS_LABELS: Record<FleetStatus, string> = {
  active: 'Praca w terenie',
  transit: 'W trasie',
  charging: 'Ładowanie OZE',
  standby: 'Gotowość',
  maintenance: 'Serwis',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'Nowe',
  confirmed: 'Potwierdzone',
  in_production: 'W prefabrykacji',
  shipped: 'W dostawie',
  delivered: 'Dostarczone',
  cancelled: 'Anulowane',
};

export const REPORT_STATUS_LABELS: Record<WorkReportStatus, string> = {
  pending: 'Oczekuje na weryfikację',
  approved: 'Zatwierdzone',
  rejected: 'Odrzucone',
};

export const REPORT_TYPE_LABELS: Record<WorkReportType, string> = {
  progress: 'Raport postępu',
  verification: 'Weryfikacja jakości',
  issue: 'Zgłoszenie uwagi',
  approval: 'Odbiór etapu',
};

export const CONNECTOR_TYPE_LABELS: Record<ConnectorSourceType, string> = {
  telemetry: 'Telemetria floty / EMS',
  schedule: 'Harmonogram zmian',
  work_status: 'Statusy prac terenowych',
  erp: 'ERP / Stany magazynowe',
};
