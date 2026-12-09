import type { ApiError, CartItem, Order } from '../types';
import type { TrackingOrder } from './orderApi';

export interface BuyerAccount {
  id: number;
  email: string;
  name: string;
  emailVerified: boolean;
}

export interface Purchase {
  tracking: TrackingOrder;
  createdAt?: string;
  totalMxn: number;
  items: { name: string; quantity: number }[];
}

export class BuyerError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

async function read<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, { cache: 'no-store', credentials: 'same-origin', ...options });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as ApiError | null;
    const fields = Object.values(body?.fields ?? {});
    throw new BuyerError(response.status, fields.join(' ') || body?.message || 'No se pudo completar la solicitud.');
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

export async function buyerCsrfHeaders() {
  const csrf = await read<{ headerName: string; token: string }>('/api/account/csrf');
  return { [csrf.headerName]: csrf.token };
}

async function write<T>(path: string, body?: object, method = 'POST') {
  return read<T>('/api/account' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...await buyerCsrfHeaders() },
    body: body ? JSON.stringify(body) : undefined,
  });
}

export const loadBuyer = (signal?: AbortSignal) => read<BuyerAccount>('/api/account/session', { signal });
export const registerBuyer = (name: string, email: string, password: string) =>
  write<BuyerAccount>('/register', { name, email, password });
export const loginBuyer = (email: string, password: string) => write<BuyerAccount>('/login', { email, password });
export const logoutBuyer = () => write<void>('/logout');
export const updateBuyerProfile = (name: string) => write<BuyerAccount>('/profile', { name }, 'PUT');
export const loadBuyerCart = (signal?: AbortSignal) => read<CartItem[]>('/api/account/cart', { signal });
export const addBuyerCartItem = (sku: string) => write<CartItem[]>('/cart', { sku });
export const updateBuyerCartItem = (sku: string, quantity: number) => write<CartItem[]>('/cart', { sku, quantity }, 'PUT');
export const loadPurchases = (page: number, signal: AbortSignal) =>
  read<Purchase[]>(`/api/account/orders?page=${page}`, { signal });
export const loadOrderForPayment = (number: string) =>
  read<Order>(`/api/account/orders/${encodeURIComponent(number)}/payment`);
export const sendBuyerVerification = () => write<void>('/verification');
export const verifyBuyerEmail = (code: string) => write<BuyerAccount>('/verification/confirm', { code });
