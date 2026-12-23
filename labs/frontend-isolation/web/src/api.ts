import { bug, config } from './config';

export interface ProductSummary {
  id: string;
  name: string;
  category: string;
  price: number;
  image: string;
  rating: number;
  featured: boolean;
  stock: number;
}
export interface Product extends ProductSummary {
  description: string;
  reviews: { author: string; rating: number; text: string }[];
}
export interface Page<T> {
  items: T[];
  page: number;
  total: number;
  totalPages: number;
}
export interface Quote {
  lines: { productId: string; name: string; price: number; qty: number }[];
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
}
export interface Order {
  id: string;
  placedAt: string;
  total: number;
  status: string;
  items: { productId: string; name: string; qty: number; price: number }[];
}
export interface User {
  id: string;
  name: string;
  email: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// x-client-version is a custom header, so every cross-origin call starts with
// a CORS preflight, as it does for most real single-page apps.
export async function api<T>(path: string, init: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { 'x-client-version': 'web-1.4.0' };
  if (init.body !== undefined) headers['content-type'] = 'application/json';
  if (init.token) headers.authorization = `Bearer ${init.token}`;
  const res = await fetch(`${config.apiBase}${path}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export const money = (n: number) => `$${n.toFixed(2)}`;

/** A quote's total. total-off-by-a-cent shows one cent less than the API's. */
export const quoteTotal = (q: Quote) => money(bug('total-off-by-a-cent') ? q.total - 0.01 : q.total);
