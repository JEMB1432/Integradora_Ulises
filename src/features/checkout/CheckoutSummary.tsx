import type { Ref } from 'react';
import type { CheckoutCountry } from '../../data/checkoutApi';
import { formatCurrencyDisplay, type SupportedCurrency } from '../../utils/pricing';

interface CheckoutSummaryProps {
  headingRef: Ref<HTMLHeadingElement>;
  itemCount: number;
  country?: CheckoutCountry;
  quoted: boolean;
  subtotalMxn: number;
  shippingMxn: number;
  dapEstimatedMxn: number;
  totalMxn: number;
  isInternational: boolean;
  localCurrency: SupportedCurrency;
  formatPrice: (amount: number) => string;
  onOpenDapInfo: () => void;
}

export function CheckoutSummary({ headingRef, itemCount, country, quoted, subtotalMxn, shippingMxn, dapEstimatedMxn, totalMxn,
  isInternational, localCurrency, formatPrice, onOpenDapInfo }: CheckoutSummaryProps) {
  return (
    <section aria-labelledby="checkout-summary-title" className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-5">
      <h2 id="checkout-summary-title" ref={headingRef} tabIndex={-1}
        className="rounded-sm font-semibold text-on-surface focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]">
        Resumen del pedido
      </h2>

      <dl className="space-y-2 font-body-sm text-sm text-on-surface-variant">
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
          <dt>{itemCount === 1 ? 'Subtotal (1 prenda)' : `Subtotal (${itemCount} prendas)`}</dt>
          <dd className="font-medium tabular-nums text-on-surface">{formatCurrencyDisplay(subtotalMxn, 'MXN')}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
          <dt>{country ? `Envío a ${country.name}` : 'Envío'}</dt>
          <dd className="font-medium tabular-nums text-on-surface">
            {!country ? 'Pendiente de calcular' : shippingMxn === 0 ? 'Gratis' : formatCurrencyDisplay(shippingMxn, 'MXN')}
          </dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-outline-variant pt-3 text-on-surface">
          <dt className="font-semibold">{quoted ? 'Pagarás con PayPal' : 'Pago estimado con PayPal'}</dt>
          <dd className="font-headline-md text-xl font-bold tabular-nums text-primary">
            {formatCurrencyDisplay(totalMxn, 'MXN')}
          </dd>
        </div>
        {country && localCurrency !== 'MXN' && (
          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
            <dt>Equivalente aproximado</dt>
            <dd className="tabular-nums">{formatPrice(totalMxn)}</dd>
          </div>
        )}
      </dl>

      {isInternational && (
        <div className="space-y-1 border-t border-outline-variant pt-3 font-body-sm text-sm text-on-surface-variant">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="font-semibold text-on-surface">Posibles cargos de aduana al recibir</h3>
            {dapEstimatedMxn > 0 && (
              <span className="tabular-nums">Aprox. {formatCurrencyDisplay(dapEstimatedMxn, 'MXN')}</span>
            )}
          </div>
          <p>El pago con PayPal cubre el pedido y el envío. Si corresponde, la paquetería cobra los impuestos y aranceles al entregar.</p>
          <button type="button" onClick={onOpenDapInfo} className="store-text-button">
            Más sobre los cargos de aduana
          </button>
        </div>
      )}
    </section>
  );
}
