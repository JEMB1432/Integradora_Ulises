import { SupportedCurrency } from '../utils/pricing';

export interface ProductVariantSize {
  size: string;
  label: string; // e.g. "Cofre 116cm"
  stock: number;
}

export interface ProductVariant {
  sku: string;
  productId: string;
  size: string;
  color: string;
  stock: number;
}

export interface ApiError {
  code: string;
  message: string;
  fields: Record<string, string>;
}

export interface ProductColor {
  name: string;
  hex: string;
  accentHex?: string;
  available: boolean;
}

export interface ProductMeasurement {
  size: string;
  chest: string;
  length: string;
  sleeve: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: string;
  categoryLabel: string;
  brandLine: string; // e.g. "AURA Studio", "Aura Atelier", "Cápsula Andina"
  collection: string; // e.g. "Colección Bogotá Tropics", "Drop 04 / 2025"
  badge?: string; // "Nuevo", "Resort '25", "Drop Limitado", "Artesanal", "Oversized", "Últimas piezas"
  badgeType?: 'primary' | 'secondary' | 'tertiary' | 'accent' | 'warning';
  priceMxn: number;
  description: string;
  composition: string;
  details: string[];
  careInstructions: string[];
  images: string[];
  colors: ProductColor[];
  sizes: ProductVariantSize[];
  measurements: ProductMeasurement[];
  rating: number;
  reviewCount: number;
  featuredInHome?: boolean;
  featuredInCatalog?: boolean;
  active: boolean;
  attributes?: Record<string, unknown>;
}

export interface Review {
  id: string;
  productId: string;
  author: string;
  verifiedOrder: boolean;
  rating: number;
  date: string;
  text: string;
  variantInfo: string;
  status: 'approved' | 'pending' | 'rejected';
}

export interface CartItem {
  id: string; // generated unique key for item + variant
  productId: string;
  productName: string;
  priceMxn: number;
  quantity: number;
  size: string;
  color: string;
  image: string;
  collection: string;
  composition?: string;
  maxStock: number;
}

export interface OrderTimelineEvent {
  status: string;
  timestamp: string;
  location?: string;
  note: string;
}

export interface Order {
  orderNumber: string;
  idempotencyKey: string;
  createdAt: string;
  customerEmail: string;
  customerName: string;
  shippingAddress: {
    country: string;
    street: string;
    city: string;
    postalCode: string;
    region?: string;
    phone?: string;
  };
  items: CartItem[];
  subtotalMxn: number;
  shippingMxn: number;
  dapEstimatedMxn: number;
  totalMxn: number;
  currencyUsed: SupportedCurrency;
  exchangeRateUsed: number;
  status: 'Pendiente de pago' | 'Pagado' | 'En preparación' | 'Enviado' | 'Entregado' | 'Cancelado';
  paymentMethod: 'mercadopago' | 'paypal';
  paymentId: string;
  courier?: string;
  trackingNumber?: string;
  timeline: OrderTimelineEvent[];
  returnNotes?: string;
  cancellationReason?: string;
  reservationExpiresAt?: string;
  exchangeRateMargin?: number;
}
