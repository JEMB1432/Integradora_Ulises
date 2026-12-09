import { useEffect, useState } from 'react';
import { CircleAlert, CircleCheck, Clock3, PackageSearch } from 'lucide-react';
import type { Order } from '../../types';
import { DEFAULT_EXCHANGE_RATES, formatCurrencyDisplay } from '../../utils/pricing';
import { ProductImage } from '../../ui/ProductImage';

interface OrderConfirmationScreenProps {
  order: Order;
  paymentMessage: string;
  paymentUnderReview: boolean;
  openingPayment: boolean;
  onRetryPayment: () => void;
  onRefreshPayment: () => void;
  onReturnToCheckout: () => void;
  onTrackOrder: (orderNumber: string, email: string) => void;
  onContinueShopping: () => void;
}

export function OrderConfirmationScreen({ order, paymentMessage, paymentUnderReview, openingPayment,
  onRetryPayment, onRefreshPayment, onReturnToCheckout, onTrackOrder, onContinueShopping }: OrderConfirmationScreenProps) {
  const pending = !paymentUnderReview && order.status === 'Pendiente de pago';
  const expiration = Date.parse(order.reservationExpiresAt ?? '');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!pending || !expiration) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [pending, expiration]);

  const remaining = Math.max(0, Math.ceil((expiration - now) / 1000));
  const countdown = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  const expired = (pending && remaining === 0) || order.cancellationReason === 'FAILED_EXPIRED';
  const cancelled = order.status === 'Cancelado';
  const paid = !paymentUnderReview && !!order.paymentId && !pending && !cancelled;
  const status = paymentUnderReview ? 'Pago en revisión' : paid ? 'Pago confirmado'
    : expired ? 'Reserva vencida' : cancelled ? 'Pedido cancelado' : 'Pendiente de pago';
  const statusStyle = paid ? 'text-secondary' : expired || cancelled ? 'text-error' : 'text-[var(--aura-warning)]';
  const Icon = paid ? CircleCheck : pending && !expired ? Clock3 : CircleAlert;
  const currency = order.currencyUsed;
  const destination = order.shippingAddress.country;
  const countryName = /^[A-Z]{2}$/.test(destination)
    ? new Intl.DisplayNames('es-MX', { type: 'region' }).of(destination)
    : destination;
  const rates = {
    ...DEFAULT_EXCHANGE_RATES,
    [currency]: { ...DEFAULT_EXCHANGE_RATES[currency], rate: order.exchangeRateUsed,
      marginPercent: (order.exchangeRateMargin ?? 0) * 100 },
  };

  return <section className="store-container store-section">
    <div className="grid max-w-6xl items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="grid gap-4">
        <Icon className={statusStyle} size={36} aria-hidden="true" />
        <div>
          <h1 className="font-display text-4xl font-semibold">{status}</h1>
          <p className="mt-2 break-words text-on-surface-variant">Pedido {order.orderNumber}</p>
        </div>
        {paid && <p>Gracias por tu compra, {order.customerName.split(' ')[0]}.</p>}
        {!paymentUnderReview && (expired || cancelled) && <p>Puedes volver a la bolsa y solicitar otra cotización.</p>}
        {paymentMessage && <p role="status" className="rounded-lg bg-surface-container-lowest p-3">{paymentMessage}</p>}
        {pending && expiration > 0 && !expired && <p className="font-semibold tabular-nums">
          Tiempo de reserva restante · {countdown}
        </p>}
        <div className="grid justify-items-start gap-2">
          {pending && !expired && <>
            <button type="button" className="store-button store-button-primary" disabled={openingPayment} onClick={onRetryPayment}>
              {openingPayment ? 'Abriendo PayPal…' : 'Continuar a PayPal'}
            </button>
            <button type="button" className="store-text-button" onClick={onRefreshPayment}>Actualizar estado del pago</button>
          </>}
          {!paymentUnderReview && (expired || cancelled) && <button type="button" className="store-button store-button-primary"
            onClick={onReturnToCheckout}>Volver a la bolsa</button>}
          {(paid || paymentUnderReview) && <button type="button" className="store-button store-button-primary"
            onClick={() => onTrackOrder(order.orderNumber, order.customerEmail)}>
            <PackageSearch size={19} aria-hidden="true" /> Consultar pedido
          </button>}
          <button type="button" className="store-text-button" onClick={onContinueShopping}>Volver a la tienda</button>
        </div>
      </div>

      <section className="min-w-0 rounded-xl bg-surface-container-lowest p-4 sm:p-6" aria-labelledby="confirmed-order-items">
        <h2 id="confirmed-order-items" className="mb-3 text-2xl font-semibold">Resumen del pedido</h2>
        <ul className="divide-y divide-outline-variant">
          {order.items.map(item => <li key={item.id} className="flex gap-3 py-3">
            <ProductImage src={item.image} alt="" className="h-16 w-13 shrink-0 rounded-lg bg-surface object-contain" />
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold">{item.productName}</p>
              <p className="break-words text-sm text-on-surface-variant">Talla {item.size} · {item.color} · {item.quantity} ud.</p>
              <p className="text-sm font-semibold tabular-nums">{formatCurrencyDisplay(item.priceMxn * item.quantity, 'MXN')}</p>
            </div>
          </li>)}
        </ul>
        <div className="my-3 rounded-lg bg-surface p-3 text-sm">
          <h3 className="font-semibold">Entrega en {countryName}</h3>
          <p>{[order.shippingAddress.street, order.shippingAddress.city, order.shippingAddress.region,
            order.shippingAddress.postalCode].filter(Boolean).join(', ')}</p>
          {order.courier && <p className="break-words">{order.courier}{order.trackingNumber && ` · Guía ${order.trackingNumber}`}</p>}
        </div>
        <dl className="grid gap-2 border-t border-outline-variant pt-3">
          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 font-semibold">
            <dt>{paid ? 'Total abonado' : 'Total del pedido'}</dt>
            <dd className="tabular-nums">{formatCurrencyDisplay(order.totalMxn, 'MXN')}</dd>
          </div>
          {currency !== 'MXN' && <div className="flex flex-wrap justify-between gap-2 text-sm text-on-surface-variant">
            <dt>Equivalente aproximado</dt><dd>{formatCurrencyDisplay(order.totalMxn, currency, rates)}</dd>
          </div>}
          {order.dapEstimatedMxn > 0 && <div className="flex flex-wrap justify-between gap-2 text-sm text-on-surface-variant">
            <dt>Posibles gastos de aduana al recibir</dt><dd>Aprox. {formatCurrencyDisplay(order.dapEstimatedMxn, 'MXN')}</dd>
          </div>}
        </dl>
      </section>
    </div>
  </section>;
}

