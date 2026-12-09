import { useEffect, useRef, useState } from 'react';
import type { AppView } from '../../app/useStorefrontNavigation';
import type { Order } from '../../types';
import { CheckoutError, clearAttempt, clearPayment, clearPaymentReturn, hasPaymentReturn, openPayment,
  paymentStatus, readPaymentReturn, reconcilePayment, savedPayment, savePayment } from '../../data/checkoutApi';

export function initialStorefrontView(): AppView {
  return savedPayment() || hasPaymentReturn(new URL(window.location.href)) ? 'confirmation' : 'home';
}

export function useStorefrontPayment({ view, setView, afterPaid, showToast, clearDraft }: {
  view: AppView;
  setView: (view: AppView) => void;
  afterPaid: () => void;
  showToast: (message: string) => void;
  clearDraft: () => void;
}) {
  const [lastCompletedOrder, setLastCompletedOrder] = useState<Order | null>(null);
  const [paymentMessage, setPaymentMessage] = useState('');
  const [paymentUnderReview, setPaymentUnderReview] = useState(false);
  const [paymentOpenError, setPaymentOpenError] = useState('');
  const [paymentRevision, setPaymentRevision] = useState(0);
  const [openingPayment, setOpeningPayment] = useState(false);
  const returnedToCart = useRef<string | null>(null);


  useEffect(() => {
    if (view !== 'confirmation' && view !== 'checkout') return;
    const returned = readPaymentReturn();
    const access = savedPayment();
    if (!access) {
      if (returned) setPaymentMessage('El enlace de retorno no está disponible. Puedes consultar tu pedido en Rastreo.');
      return;
    }
    const controller = new AbortController();
    const candidate = returned?.providerId;
    let retries = candidate ? 5 : 0;
    let notice = returned?.interrupted ? 'El pago se canceló en la pasarela. Tu carrito sigue disponible.' : '';
    let interrupted = returned?.interrupted ?? false;
    let timer: number | undefined;

    const poll = async () => {
      let result: Awaited<ReturnType<typeof paymentStatus>> | undefined;
      try {
        if (retries > 0 && candidate && navigator.onLine) {
          retries--;
          result = await reconcilePayment(access, candidate, controller.signal);
          if (result.order.status !== 'Pendiente de pago'
              || ['REJECTED', 'CANCELLED', 'REVERSED', 'PARTIALLY_REVERSED'].includes(result.paymentStatus ?? '')) {
            retries = 0;
            clearPaymentReturn();
          }
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        notice = error instanceof Error ? error.message : 'No pudimos verificar el retorno.';
        if (error instanceof CheckoutError && ['PAYMENT_DECLINED', 'PAYMENT_MISMATCH', 'ORDER_NOT_FOUND'].includes(error.details.code)) {
          interrupted = true;
          retries = 0;
          clearPaymentReturn();
        }
      }

      try {
        result ??= await paymentStatus(access, controller.signal);
        if (controller.signal.aborted) return;
        const order = result.order;
        setLastCompletedOrder(order);
        const reversed = ['REVERSED', 'PARTIALLY_REVERSED'].includes(result.paymentStatus ?? '');
        if (result.paymentUnderReview || reversed) {
          clearPayment();
          clearAttempt();
          setPaymentOpenError('');
          setPaymentUnderReview(true);
          setPaymentMessage(reversed
            ? 'La pasarela informó una reversión. Contacta con atención al cliente con tu número de pedido.'
            : 'El pago está en revisión. Contacta con atención al cliente con tu número de pedido.');
          setView('confirmation');
          return;
        }
        if (result.paymentStatus === 'RETIRED') {
          clearPayment();
          clearAttempt();
          setLastCompletedOrder(null);
          setPaymentOpenError('');
          setView('checkout');
          showToast('La pasarela anterior fue retirada. Puedes cotizar de nuevo con PayPal.');
          return;
        }
        const paid = !!order.paymentId && ['Pagado', 'En preparación', 'Enviado', 'Entregado'].includes(order.status);
        if (paid || order.status === 'Cancelado') {
          clearPayment();
          clearAttempt();
          setPaymentMessage('');
          setPaymentOpenError('');
          if (paid) {
            setView('confirmation');
            afterPaid();
          }
          return;
        }
        const rejected = result.paymentStatus === 'REJECTED';
        const cancelled = result.paymentStatus === 'CANCELLED';
        const message = rejected ? 'La pasarela rechazó el pago. Puedes intentarlo de nuevo.'
          : cancelled ? 'El pago se canceló. Puedes volver a la pasarela.' : notice;
        if (message) setPaymentMessage(message);
        if (view === 'confirmation' && returnedToCart.current !== order.orderNumber && (interrupted || rejected || cancelled)) {
          returnedToCart.current = order.orderNumber;
          clearPaymentReturn();
          setView('checkout');
          return;
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof CheckoutError && error.details.code === 'ORDER_NOT_FOUND') {
          clearPayment();
          setPaymentMessage('El enlace de retorno venció. Puedes consultar tu pedido en Rastreo.');
          return;
        }
        setPaymentMessage('No pudimos consultar el pedido. Volveremos a intentarlo.');
      }
      if (!controller.signal.aborted) timer = window.setTimeout(poll, retries > 0 ? 6000 : 4000);
    };

    void poll();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [view, paymentRevision]);

  const continuePayment = async () => {
    const access = savedPayment();
    if (!access || openingPayment) return;
    setOpeningPayment(true);
    setPaymentOpenError('');
    try {
      await openPayment(access);
    } catch (error) {
      setPaymentOpenError(error instanceof Error ? error.message : 'No pudimos abrir la pasarela.');
    } finally {
      setOpeningPayment(false);
    }
  };

  const handleOrderComplete = async (newOrder: Order) => {
    clearDraft();
    returnedToCart.current = null;
    setPaymentMessage('');
    setPaymentUnderReview(false);
    savePayment({ orderNumber: newOrder.orderNumber, idempotencyKey: newOrder.idempotencyKey });
    setLastCompletedOrder(newOrder);
    setView('confirmation');
    setPaymentRevision(revision => revision + 1);
    if (newOrder.status === 'Pendiente de pago') await continuePayment();
  };


  function resetPayment() {
    clearPayment();
    clearAttempt();
    setLastCompletedOrder(null);
    setPaymentMessage('');
    setPaymentUnderReview(false);
    setPaymentOpenError('');
  }

  function retryStatus() {
    setPaymentOpenError('');
    setPaymentRevision(revision => revision + 1);
  }

  return { lastCompletedOrder, paymentMessage: paymentOpenError || paymentMessage, paymentUnderReview,
    openingPayment, continuePayment, handleOrderComplete, resetPayment, retryStatus };
}
