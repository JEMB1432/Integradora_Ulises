import type { ApiError, Product, ProductVariant, Review } from '../types';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/catalog${path}`, options);
  if (!response.ok) {
    const error = await response.json().catch(() => null) as ApiError | null;
    const fields = Object.values(error?.fields ?? {});
    throw new Error(fields.length ? fields.join(' ') : error?.message || 'No fue posible consultar el catálogo.');
  }
  return response.json() as Promise<T>;
}

const productPath = (id: string) => `/products/${encodeURIComponent(id)}`;

export type CatalogCategory = { id: string; name: string; filters: Record<string, string> };
export const loadCategories = (signal: AbortSignal) => request<CatalogCategory[]>('/categories', { signal });
export const loadProducts = (signal: AbortSignal) => request<Product[]>('/products', { signal });
export const loadProduct = (id: string, signal: AbortSignal) =>
  request<Product>(productPath(id), { signal });
export const loadVariants = (id: string, signal?: AbortSignal) =>
  request<ProductVariant[]>(`${productPath(id)}/variants`, { signal });
export const loadReviews = (id: string, signal: AbortSignal) =>
  request<Review[]>(`${productPath(id)}/reviews`, { signal });

export type ReviewSubmission = Pick<Review, 'author' | 'rating' | 'text'> & { email: string; orderNumber: string };

export function submitReview(id: string, review: ReviewSubmission) {
  return request<Review>(`${productPath(id)}/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(review),
  });
}
