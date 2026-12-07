import type { ApiError, Order, OrderTimelineEvent, Product, ProductVariant, Review } from '../types';
import type { CatalogCategory } from './catalogApi';

export interface TrackingOrder {
  orderNumber: string;
  status: Order['status'];
  courier?: string;
  trackingNumber?: string;
  reservationExpiresAt?: string;
  cancellationReason?: string;
  timeline: OrderTimelineEvent[];
}

export type FulfillmentStatus = 'PREPARING' | 'SHIPPED' | 'DELIVERED';

export interface AdminOrder {
  orderNumber: string;
  status: Order['status'];
  createdAt?: string;
  customerEmail: string;
  customerName?: string;
  shippingAddress?: Order['shippingAddress'];
  destinationCountry: string;
  totalMxn: number;
  shippingMxn: number;
  paymentMethod?: string;
  paymentVerified: boolean;
  courier?: string;
  trackingNumber?: string;
  allowedStatuses: FulfillmentStatus[];
  currencyUsed?: string;
  exchangeRateUsed?: number;
  exchangeRateMargin?: number;
  returnNotes?: string;
  costs?: {
    gatewayFeeMxn: number | null;
    conversionCostMxn: number;
    shippingCostMxn: number;
    merchandiseCostMxn: number | null;
    netMarginMxn: number | null;
  };
}

export class OrderApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, { ...options, credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as ApiError | null;
    const fields = Object.values(body?.fields ?? {});
    throw new OrderApiError(response.status, fields.length ? fields.join(' ') : body?.message ?? 'No se pudo completar la solicitud.');
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

function json(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

async function adminWrite<T>(path: string, options: RequestInit, signal?: AbortSignal): Promise<T> {
  const csrf = await request<{ headerName: string; token: string }>('/api/admin/csrf', { signal });
  const headers = new Headers(options.headers);
  headers.set(csrf.headerName, csrf.token);
  return request<T>(path, { ...options, headers, signal });
}

export const lookupOrder = (email: string, orderNumber: string) =>
  request<TrackingOrder>('/api/orders/lookup', json('POST', { email, orderNumber }));

export const adminSession = (signal?: AbortSignal) => request<{ email: string }>('/api/admin/session', { signal });

export const adminLogin = (email: string, password: string) =>
  adminWrite<void>('/api/admin/login', { method: 'POST', body: new URLSearchParams({ email, password }) });

export const adminLogout = () => adminWrite<void>('/api/admin/logout', { method: 'POST' });

export const loadAdminOrders = (page: number, email: string, signal: AbortSignal) => email
  ? adminWrite<AdminOrder[]>(`/api/admin/orders/search?page=${page}`, json('POST', { email }), signal)
  : request<AdminOrder[]>(`/api/admin/orders?page=${page}`, { signal });

export const updateAdminOrder = (number: string, status: FulfillmentStatus, courier: string, trackingNumber: string) =>
  adminWrite<AdminOrder>(`/api/admin/orders/${encodeURIComponent(number)}/status`,
    json('PUT', { status, courier, trackingNumber }));

export const updateReturnNotes = (number: string, notes: string) =>
  adminWrite<AdminOrder>(`/api/admin/orders/${encodeURIComponent(number)}/return-notes`, json('PUT', { notes }));

export const loadPendingReviews = (signal: AbortSignal) => request<Review[]>('/api/admin/reviews/pending', { signal });

export const moderateReview = (id: string, status: 'approved' | 'rejected') =>
  adminWrite<Review>(`/api/admin/reviews/${encodeURIComponent(id)}/moderate?status=${status}`, { method: 'PUT' });

export interface AdminProduct {
  product: Product;
  variants: ProductVariant[];
  unitCostMxn: number | null;
}

export interface AdminCountry {
  code: string;
  name: string;
  currency: string;
  shippingMxn: number | null;
  indirectTaxPercent: number | null;
  tariffPercent: number | null;
  franchiseUsd: number | null;
  exchangeRate: number | null;
  exchangeRateMargin: number | null;
  active: boolean;
  lastVerifiedDate: string | null;
  verificationSource: string | null;
  requireRegion: boolean;
  requirePhone: boolean;
}

const productsPath = '/api/admin/products';
const adminProductPath = (id: string) => `${productsPath}/${encodeURIComponent(id)}`;
const variantPath = (id: string, sku: string) => `${adminProductPath(id)}/variants/${encodeURIComponent(sku)}`;
export const loadAdminProducts = (signal: AbortSignal) => request<AdminProduct[]>(productsPath, { signal });
export const saveAdminProduct = (product: Product, create: boolean) => create
  ? adminWrite<Product>(productsPath, json('POST', product))
  : adminWrite<Product>(adminProductPath(product.id), json('PUT', product));
export const registerAdminVariant = (id: string, sku: string, data: Pick<ProductVariant, 'size' | 'color' | 'stock'>) =>
  adminWrite<ProductVariant>(variantPath(id, sku), json('PUT', data));
export const saveAdminStock = (id: string, variant: ProductVariant, stock: number) =>
  adminWrite<ProductVariant>(`${variantPath(id, variant.sku)}/stock`, json('PUT', { expected: variant.stock, stock }));

export const saveCategoryFilters = (id: string, filters: Record<string, string>) =>
  adminWrite<CatalogCategory>(`/api/admin/categories/${encodeURIComponent(id)}/filters`, json('PUT', { filters }));

export interface PaymentIncident {
  orderNumber: string;
  gateway: string;
  paymentId: string;
  reason: string;
  amountMxn: number;
  recordedAt: string;
  status: 'OPEN' | 'RESOLVED';
  assignedTo?: string;
  resolution?: string;
  refundReference?: string;
}

export const loadPaymentIncidents = (page: number, signal: AbortSignal) =>
  request<PaymentIncident[]>(`/api/admin/payment-incidents?page=${page}`, { signal });

export const updatePaymentIncident = (incident: PaymentIncident, resolution?: string, refundReference?: string) => {
  const { orderNumber, gateway, paymentId, reason } = incident;
  return adminWrite<void>('/api/admin/payment-incidents',
    json('PUT', { orderNumber, gateway, paymentId, reason, resolution, refundReference }));
};
export const saveAdminCost = (id: string, unitCostMxn: number | null) =>
  adminWrite<void>(`${adminProductPath(id)}/cost`, json('PUT', { unitCostMxn }));
export const loadAdminCountries = (signal: AbortSignal) => request<AdminCountry[]>('/api/admin/countries', { signal });
export const saveAdminCountry = (country: AdminCountry) =>
  adminWrite<AdminCountry>(`/api/admin/countries/${country.code}`, json('PUT', country));
