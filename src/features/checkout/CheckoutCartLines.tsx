import { Minus, Plus, Trash2 } from 'lucide-react';
import type { CartItem } from '../../types';
import { ProductImage } from '../../ui/ProductImage';

interface CheckoutCartLinesProps {
  items: CartItem[];
  itemCount: number;
  shippingNotice: string;
  disabled: boolean;
  formatPrice: (amount: number) => string;
  onUpdateQuantity: (sku: string, quantity: number) => void;
  onRemoveItem: (sku: string) => void;
}

export function CheckoutCartLines({ items, itemCount, shippingNotice, disabled,
  formatPrice, onUpdateQuantity, onRemoveItem }: CheckoutCartLinesProps) {
  return (
    <section aria-labelledby="checkout-items-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="checkout-items-title" className="font-semibold text-on-surface">Prendas en tu bolsa</h2>
        <span className="text-sm text-on-surface-variant">{itemCount === 1 ? '1 prenda' : `${itemCount} prendas`}</span>
      </div>
      <ul className="divide-y divide-[var(--color-outline-variant)]">
        {items.map(item => (
          <li key={item.id} className="flex min-w-0 gap-3 py-3">
            <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-container">
              <ProductImage className="h-full w-full object-contain" alt="" src={item.image} />
            </div>
            <div className="grid min-w-0 flex-1 gap-1">
              <h3 className="break-words text-sm font-semibold text-on-surface">{item.productName}</h3>
              <p className="break-words text-xs text-on-surface-variant">Talla {item.size} · {item.color}</p>
              {item.quantity > item.maxStock && (
                <p className="text-sm text-[var(--color-error)]">
                  {item.maxStock === 0 ? 'Esta variante está agotada.' : `Unidades disponibles: ${item.maxStock}.`}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span className="break-words text-sm font-semibold tabular-nums">{formatPrice(item.priceMxn * item.quantity)}</span>
                <div className="flex flex-wrap items-center gap-0.5">
                  <button type="button" onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                    disabled={disabled || item.quantity <= 1}
                    className="flex size-11 items-center justify-center rounded-full bg-surface-container hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-50"
                    aria-label="Disminuir cantidad">
                    <Minus aria-hidden="true" className="size-4" />
                  </button>
                  <span className="min-w-5 text-center text-sm font-semibold tabular-nums">{item.quantity}</span>
                  <button type="button" onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                    disabled={disabled || item.quantity >= item.maxStock || item.quantity >= 99}
                    className="flex size-11 items-center justify-center rounded-full bg-surface-container hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-50"
                    aria-label="Aumentar cantidad">
                    <Plus aria-hidden="true" className="size-4" />
                  </button>
                  <button type="button" onClick={() => onRemoveItem(item.id)} disabled={disabled}
                    className="flex size-11 items-center justify-center rounded-full hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-50"
                    aria-label="Eliminar prenda">
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {shippingNotice && (
        <p className="border-t border-outline-variant pt-3 text-sm text-on-surface-variant">
          {shippingNotice}
        </p>
      )}
    </section>
  );
}


