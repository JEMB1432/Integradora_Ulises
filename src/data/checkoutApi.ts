import type { ApiError, CartItem, Order } from '../types';
import type { SupportedCurrency } from '../utils/pricing';
import { buyerCsrfHeaders } from './buyerApi';

export interface CheckoutRequest {
  customerEmail: string;
  customerName: string;
  shippingAddress: Order['shippingAddress'];
  paymentMethod: 'paypal';
  items: Pick<CartItem, 'productId' | 'size' | 'color' | 'quantity'>[];
}

export interface CheckoutCountry {
  code: string;
  name: string;
  currency: SupportedCurrency;
  shippingMxn: number;
  exchangeRate: number;
  exchangeRateMargin: number;
  dapRate: number;
  lastVerifiedDate?: string;
  verificationSource?: string;
  requireRegion: boolean;
  requirePhone: boolean;
}

export interface CheckoutConfig {
  freeShippingThresholdMxn: number;
  countries: CheckoutCountry[];
  paymentMethods: 'paypal'[];
  supportEmail?: string;
}

export interface Quote {
  quoteToken: string;
  items: CartItem[];
  subtotalMxn: number;
  shippingMxn: number;
  dapEstimatedMxn: number;
  totalMxn: number;
  currencyUsed: SupportedCurrency;
  exchangeRateUsed: number;
  exchangeRateMargin: number;
}

export class CheckoutError extends Error {
  constructor(public readonly details: ApiError & { quote?: Quote }) {
    super(details.message);
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, options);
  if (!response.ok) {
    const error = await response.json().catch(() => null) as CheckoutError['details'] | null;
    throw new CheckoutError(error ?? { code: 'CHECKOUT_ERROR', message: 'No pudimos completar la solicitud.', fields: {} });
  }
  return response.json() as Promise<T>;
}

const post = <T>(path: string, data: unknown, headers?: Record<string, string>) => request<T>(path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(data),
});

export const loadCheckoutConfig = (signal: AbortSignal) => request<CheckoutConfig>('/api/config/checkout', { signal });
export const quoteCheckout = async (checkout: CheckoutRequest) =>
  post<Quote>('/api/checkout/quote', checkout, await buyerCsrfHeaders());
export const reserveCheckout = async (checkout: CheckoutRequest, idempotencyKey: string, quoteToken: string) =>
  post<Order>('/api/orders', { checkout, idempotencyKey, quoteToken }, await buyerCsrfHeaders());

const ATTEMPT_KEY = 'quickui.checkout-attempt';

interface CheckoutAttempt {
  fingerprint: string;
  idempotencyKey: string;
  quoteToken: string;
}

export async function checkoutFingerprint(checkout: CheckoutRequest) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(checkout)));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function readAttempt(fingerprint: string): CheckoutAttempt | null {
  const stored = sessionStorage.getItem(ATTEMPT_KEY);
  if (!stored) return null;
  try {
    const attempt = JSON.parse(stored) as CheckoutAttempt;
    return attempt?.fingerprint === fingerprint ? attempt : null;
  } catch {
    return null;
  }
}

export function saveAttempt(fingerprint: string, quoteToken: string): CheckoutAttempt {
  const attempt = { fingerprint, idempotencyKey: crypto.randomUUID(), quoteToken };
  sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify(attempt));
  return attempt;
}

export function clearAttempt() {
  sessionStorage.removeItem(ATTEMPT_KEY);
}

export type PaymentAccess =
  | Pick<Order, 'orderNumber' | 'idempotencyKey'>
  | { returnToken: string };
type PaymentReturn = { providerId?: string; interrupted: boolean };
type PaymentStatus = { order: Order; paymentStatus: string | null; paymentUnderReview: boolean };
const PAYMENT_KEY = 'quickui.payment';
const PAYMENT_RETURN_KEY = 'quickui.payment-return';

export function hasPaymentReturn(url: URL) {
  return url.searchParams.has('payment');
}

export function readPaymentReturn(): PaymentReturn | null {
  const url = new URL(window.location.href);
  if (hasPaymentReturn(url)) {
    const returnToken = url.searchParams.get('resume');
    if (returnToken && /^[a-f0-9]{64}$/.test(returnToken)) savePayment({ returnToken });
    const interrupted = url.searchParams.get('payment') === 'interrupted';
    const candidate = url.searchParams.get('token');
    const providerId = !interrupted && candidate && /^[A-Za-z0-9_-]{1,191}$/.test(candidate) ? candidate : undefined;
    const result = { interrupted, providerId };
    sessionStorage.setItem(PAYMENT_RETURN_KEY, JSON.stringify(result));
    window.history.replaceState(null, '', url.pathname + url.hash);
  }
  try {
    return JSON.parse(sessionStorage.getItem(PAYMENT_RETURN_KEY) ?? 'null') as PaymentReturn | null;
  } catch {
    return null;
  }
}

export function clearPaymentReturn() {
  sessionStorage.removeItem(PAYMENT_RETURN_KEY);
}

export function savedPayment(): PaymentAccess | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(PAYMENT_KEY) ?? 'null');
    if (typeof data?.returnToken === 'string' && /^[a-f0-9]{64}$/.test(data.returnToken)) return data;
    return typeof data?.orderNumber === 'string' && typeof data?.idempotencyKey === 'string' ? data : null;
  } catch {
    return null;
  }
}

export function savePayment(access: PaymentAccess) {
  sessionStorage.setItem(PAYMENT_KEY, JSON.stringify(access));
}

export function clearPayment() {
  sessionStorage.removeItem(PAYMENT_KEY);
  clearPaymentReturn();
}

export async function openPayment(access: PaymentAccess) {
  const { approvalUrl, returnToken } = await post<{ approvalUrl: string; returnToken?: string }>('/api/payments/start', access);
  if (returnToken) savePayment({ returnToken });
  clearPaymentReturn();
  window.location.assign(approvalUrl);
}

export const paymentStatus = (access: PaymentAccess, signal: AbortSignal) =>
  request<PaymentStatus>('/api/payments/status', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(access),
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  });

export const reconcilePayment = (access: PaymentAccess, providerId: string, signal: AbortSignal) =>
  request<PaymentStatus>('/api/payments/return', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...access, providerId }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
  });
