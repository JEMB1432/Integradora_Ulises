import React, { useEffect, useState } from 'react';
import { Order } from '../types';
import { DEFAULT_EXCHANGE_RATES, formatCurrencyDisplay } from '../utils/pricing';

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

export const OrderConfirmationScreen: React.FC<OrderConfirmationScreenProps> = ({
  order,
  paymentMessage,
  paymentUnderReview,
  openingPayment,
  onRetryPayment,
  onRefreshPayment,
  onReturnToCheckout,
  onTrackOrder,
  onContinueShopping,
}) => {
  const pending = !paymentUnderReview && order.status === 'Pendiente de pago';
  const expiration = order.reservationExpiresAt ? Date.parse(order.reservationExpiresAt) : 0;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!pending || !expiration) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pending, expiration]);
  const remaining = Math.max(0, Math.ceil((expiration - now) / 1000));
  const countdown = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  const expired = pending && expiration > 0 && remaining === 0;
  const cancelled = order.status === 'Cancelado';
  const paid = !paymentUnderReview && !!order.paymentId && !pending && !cancelled;
  const currency = order.currencyUsed;
  const rates = {
    ...DEFAULT_EXCHANGE_RATES,
    [currency]: {
      ...DEFAULT_EXCHANGE_RATES[currency],
      rate: order.exchangeRateUsed,
      marginPercent: (order.exchangeRateMargin ?? 0) * 100,
    },
  };
  return (
    <div className="flex flex-col relative w-full pt-20 px-gutter-mobile min-h-screen pb-24 max-w-xl mx-auto">
      {/* Success Badge */}
      <div className="flex flex-col items-center text-center gap-3 py-6">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-md animate-bounce">
          <span className="material-symbols-outlined text-[36px]" style={{ fontVariationSettings: "'FILL' 1" }}>
            {paymentUnderReview ? 'info' : paid ? 'check_circle' : cancelled ? 'cancel' : 'timer'}
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-label-sm text-xs text-primary font-bold uppercase tracking-widest">
            {paymentUnderReview ? 'Pago en revisión' : paid ? '¡Pago confirmado!' : expired || order.cancellationReason === 'FAILED_EXPIRED'
              ? 'Reserva vencida' : cancelled ? 'Pedido cancelado' : 'Pedido reservado'}
          </span>
          <h1 className="font-headline-lg text-2xl font-bold text-on-surface">
            {paid ? `Gracias por tu compra, ${order.customerName.split(' ')[0]}` : `Pedido de ${order.customerName.split(' ')[0]}`}
          </h1>
          {!paymentUnderReview && <p className="font-body-sm text-xs text-on-surface-variant max-w-sm">
            {paid ? 'El servidor confirmó tu pago.' : expired || cancelled
              ? 'Tu carrito está disponible para solicitar una nueva cotización.'
              : 'Tu pedido está pendiente de pago. El cargo se procesa en MXN.'}
          </p>}
          {paymentMessage && <p role="status" className="text-sm text-on-surface">{paymentMessage}</p>}
          {pending && expiration > 0 && !expired && (
            <p className="font-mono text-sm font-semibold">Tiempo de reserva restante · {countdown}</p>
          )}
        </div>
      </div>

      {/* Order Summary Card */}
      <div className="bg-surface-container-lowest/90 backdrop-blur-2xl rounded-xl p-5 shadow-md flex flex-col gap-4 border border-white/80">
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/30">
          <div>
            <span className="font-label-sm text-[11px] text-on-surface-variant block">Número de Pedido</span>
            <span className="font-headline-sm text-base font-bold text-primary font-mono">{order.orderNumber}</span>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 font-label-sm text-xs font-semibold">
            {expired ? 'Reserva vencida' : order.status}
          </span>
        </div>

        {/* Items summary */}
        <div className="flex flex-col divide-y divide-outline-variant/20">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 py-2.5">
              <img
                src={item.image}
                alt={item.productName}
                className="w-12 h-14 object-cover rounded-md bg-surface-container border border-outline-variant/20"
              />
              <div className="flex-1 min-w-0">
                <h4 className="font-headline-sm text-xs font-semibold text-on-surface truncate">
                  {item.productName}
                </h4>
                <p className="text-[11px] text-on-surface-variant">
                  Talla: {item.size} · Color: {item.color} · Cant: {item.quantity}
                </p>
              </div>
              <span className="font-label-md text-xs font-bold text-on-surface">
                ${(item.priceMxn * item.quantity).toLocaleString('es-MX')} MXN
              </span>
            </div>
          ))}
        </div>

        {/* Shipping details */}
        <div className="p-3 rounded-lg bg-surface-container-low text-xs flex flex-col gap-1.5">
          <div className="flex items-center justify-between font-semibold text-on-surface">
            <span>Destino: {order.shippingAddress.country}</span>
            <span className="text-primary font-bold">{order.courier}</span>
          </div>
          <p className="text-on-surface-variant text-[11px]">
            {[order.shippingAddress.street, order.shippingAddress.city, order.shippingAddress.region,
              `C.P. ${order.shippingAddress.postalCode}`].filter(Boolean).join(', ')}
          </p>
          {order.trackingNumber && <div className="flex items-center justify-between pt-1 text-[11px]">
            <span className="text-on-surface-variant">Guía Satelital Generada:</span>
            <span className="font-mono font-bold text-on-surface">{order.trackingNumber}</span>
          </div>}
        </div>

        {/* DAP Reminder */}
        {order.dapEstimatedMxn > 0 && (
          <div className="p-2.5 rounded-lg bg-primary-fixed/20 border border-primary-fixed text-xs text-on-surface-variant">
            <span className="font-bold text-primary block">Aviso Modelo DAP (Aduana):</span>
            Aranceles estimados de ≈ ${order.dapEstimatedMxn} MXN serán liquidados con el courier al arribo a{' '}
            {order.shippingAddress.country}.
          </div>
        )}

        {/* Financial total */}
        <div className="pt-2 border-t border-outline-variant/20 flex items-center justify-between">
          <span className="font-headline-sm text-sm font-bold text-on-surface">{paid ? 'Total abonado' : 'Total del pedido'}</span>
          <span className="font-headline-md text-base font-bold text-primary">
            {formatCurrencyDisplay(order.totalMxn, currency, rates)}
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-2.5 mt-6">
        {pending && !expired && (
          <>
            <button disabled={openingPayment} onClick={onRetryPayment}
              className="w-full py-3.5 rounded-full bg-primary text-on-primary text-sm font-bold disabled:opacity-50">
              {openingPayment ? 'Abriendo pasarela…' : 'Continuar al pago'}
            </button>
            <button onClick={onRefreshPayment} className="w-full py-2 text-sm text-primary">
              Actualizar estado del pago
            </button>
          </>
        )}
        {!paymentUnderReview && (expired || cancelled) && (
          <button onClick={onReturnToCheckout} className="w-full py-3.5 rounded-full bg-primary text-on-primary text-sm font-bold">
            Volver al carrito
          </button>
        )}
        {(paid || paymentUnderReview) && <button
          onClick={() => onTrackOrder(order.orderNumber, order.customerEmail)}
          className="w-full py-3.5 rounded-full bg-primary text-on-primary font-label-md text-xs font-bold flex items-center justify-center gap-2 shadow-md hover:bg-primary/95 transition-all cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">satellite_alt</span>
          <span>Rastrear Envío Satelital</span>
        </button>}

        <button
          onClick={onContinueShopping}
          className="w-full py-3 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface font-label-md text-xs font-semibold transition-all cursor-pointer border border-outline-variant/30"
        >
          Volver a la Tienda
        </button>
      </div>
    </div>
  );
};
