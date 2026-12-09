import { CheckoutCartLines } from './CheckoutCartLines';
import { CheckoutDelivery } from './CheckoutDelivery';
import { CheckoutSummary } from './CheckoutSummary';
import React, { useState, useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { ArrowLeft, Clock, CreditCard, Lock, ShoppingBag } from 'lucide-react';
import { CartItem, Order } from '../../types';
import { BuyerError, type BuyerAccount } from '../../data/buyerApi';
import { SupportedCurrency, formatCurrencyDisplay, DEFAULT_EXCHANGE_RATES } from '../../utils/pricing';
import {
  CheckoutConfig, CheckoutError, CheckoutRequest, Quote, checkoutFingerprint, clearAttempt,
  loadCheckoutConfig, quoteCheckout, readAttempt, reserveCheckout, saveAttempt,
} from '../../data/checkoutApi';

const checkoutFields = {
  country: 'country-selector',
  name: 'guest-name',
  street: 'guest-street',
  city: 'guest-city',
  postalCode: 'guest-zip',
  region: 'guest-region',
  phone: 'guest-phone',
} as const;
export type CheckoutField = keyof typeof checkoutFields;
type FieldErrors = Partial<Record<CheckoutField, string>>;
export type CheckoutDraft = Partial<Record<Exclude<CheckoutField, 'country'>, string>> & {
  quoted?: { draft: string; quote: Quote } | null;
};

const checkoutErrorFields: Record<CheckoutField, string> = {
  country: 'shippingAddress.country',
  name: 'customerName',
  street: 'shippingAddress.street',
  city: 'shippingAddress.city',
  postalCode: 'shippingAddress.postalCode',
  region: 'shippingAddress.region',
  phone: 'shippingAddress.phone',
};

interface CheckoutScreenProps {
  account: BuyerAccount;
  cart: CartItem[];
  cartStatus: 'loading' | 'ready' | 'error';
  cartUpdating: boolean;
  checkoutDraft: CheckoutDraft;
  setCheckoutDraft: Dispatch<SetStateAction<CheckoutDraft>>;
  currentCurrency: SupportedCurrency;
  onCurrencyChange: (cur: SupportedCurrency) => void;
  onUpdateQuantity: (itemId: string, newQty: number) => void;
  onRemoveItem: (itemId: string) => void;
  onBack: () => void;
  onBrowse: () => void;
  onOrderComplete: (order: Order) => Promise<void>;
  onOpenDapInfo: () => void;
  onCartChanged: () => void;
  onSignIn: () => void;
  onViewPurchases: () => void;
  pendingPayment?: { message: string; onResume: () => void };
}

export const CheckoutScreen: React.FC<CheckoutScreenProps> = ({
  account,
  cart,
  cartStatus,
  cartUpdating,
  checkoutDraft,
  setCheckoutDraft,
  currentCurrency,
  onCurrencyChange,
  onUpdateQuantity,
  onRemoveItem,
  onBack,
  onBrowse,
  onOrderComplete,
  onOpenDapInfo,
  onCartChanged,
  onSignIn,
  onViewPurchases,
  pendingPayment,
}) => {
  const { name = account.name, street = '', city = '', postalCode = '', region = '', phone = '', quoted } = checkoutDraft;
  const [config, setConfig] = useState<CheckoutConfig | null>(null);
  const [configError, setConfigError] = useState(false);
  const [configAttempt, setConfigAttempt] = useState(0);
  const [message, setMessage] = useState('');
  const [hasActiveOrder, setHasActiveOrder] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const fieldToFocus = useRef<CheckoutField | null>(null);
  const submitting = useRef(false);
  const summaryHeading = useRef<HTMLHeadingElement>(null);
  const focusQuote = useRef(false);

  useEffect(() => {
    if (isProcessing || !fieldToFocus.current) return;
    const input = document.getElementById(checkoutFields[fieldToFocus.current]);
    fieldToFocus.current = null;
    input?.focus({ preventScroll: true });
    input?.scrollIntoView({ block: 'center' });
  }, [fieldErrors, isProcessing]);

  const hasItems = cart.length > 0;
  useEffect(() => {
    if (!hasItems) return;
    const controller = new AbortController();
    setConfigError(false);
    loadCheckoutConfig(controller.signal).then((data) => {
      if (!controller.signal.aborted) setConfig(data);
    }).catch(() => {
      if (!controller.signal.aborted) setConfigError(true);
    });
    return () => controller.abort();
  }, [configAttempt, hasItems]);

  const country = config?.countries.find(candidate => candidate.currency === currentCurrency) ?? config?.countries[0];
  const countryCode = country?.currency ?? currentCurrency;
  const paypalAvailable = config?.paymentMethods.includes('paypal') ?? false;
  const checkout: CheckoutRequest = {
    customerEmail: account.email,
    customerName: name.trim(),
    shippingAddress: { country: country?.code ?? '', street: street.trim(), city: city.trim(),
      postalCode: postalCode.trim(), region: region.trim() || undefined, phone: phone.trim() || undefined },
    paymentMethod: 'paypal',
    items: [...cart].sort((left, right) => left.id.localeCompare(right.id))
      .map(({ productId, size, color, quantity }) => ({ productId, size, color, quantity })),
  };
  const draft = JSON.stringify(checkout);
  const quote = quoted?.draft === draft ? quoted.quote : null;
  useEffect(() => {
    if (isProcessing || !quote || !focusQuote.current) return;
    focusQuote.current = false;
    summaryHeading.current?.focus({ preventScroll: true });
    summaryHeading.current?.scrollIntoView({ block: 'center' });
  }, [isProcessing, quote]);
  const estimatedSubtotal = cart.reduce((sum, item) => sum + item.priceMxn * item.quantity, 0);
  const subtotalMxn = quote?.subtotalMxn ?? estimatedSubtotal;
  const threshold = config?.freeShippingThresholdMxn ?? 1000;
  const isFreeShipping = subtotalMxn >= threshold;
  const shippingMxn = quote?.shippingMxn ?? (isFreeShipping ? 0 : country?.shippingMxn ?? 0);
  const dapEstimatedMxn = quote?.dapEstimatedMxn ?? Math.round(subtotalMxn * (country?.dapRate ?? 0));
  const totalMxn = quote?.totalMxn ?? subtotalMxn + shippingMxn;
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const isInternational = Boolean(country && country.code !== 'MX');
  const localCurrency = quote?.currencyUsed ?? countryCode;
  const missingForFreeShipping = Math.max(0, threshold - subtotalMxn);
  const unavailable = cart.some(item => item.quantity > item.maxStock);
  let shippingNotice = '';
  if (country && shippingMxn === 0) shippingNotice = `Tu pedido tiene envío gratis a ${country.name}.`;
  else if (country && !quote && missingForFreeShipping > 0) {
    shippingNotice = `Te faltan ${formatCurrencyDisplay(missingForFreeShipping, 'MXN')} para el envío gratis.`;
  }

  const formatPrice = (value: number) => formatCurrencyDisplay(value, localCurrency, {
    ...DEFAULT_EXCHANGE_RATES,
    [localCurrency]: {
      ...DEFAULT_EXCHANGE_RATES[localCurrency],
      rate: quote?.exchangeRateUsed ?? country?.exchangeRate ?? 1,
      marginPercent: (quote?.exchangeRateMargin ?? country?.exchangeRateMargin ?? 0) * 100,
    },
  });

  const handleCountryChange = (code: SupportedCurrency) => {
    onCurrencyChange(code);
    setFieldErrors(previous => ({ ...previous, country: undefined, region: undefined, phone: undefined }));
    setMessage('');
  };

  const updateField = (field: Exclude<CheckoutField, 'country'>, value: string) => {
    setCheckoutDraft(previous => ({ ...previous, [field]: value }));
    setFieldErrors(previous => ({ ...previous, [field]: undefined }));
  };

  const inputAttrs = (field: CheckoutField) => ({
    id: checkoutFields[field],
    'aria-invalid': fieldErrors[field] ? true : undefined,
    'aria-describedby': fieldErrors[field] ? `${checkoutFields[field]}-error` : undefined,
  });

  const fieldError = (field: CheckoutField) => fieldErrors[field] && (
    <p id={`${checkoutFields[field]}-error`} className="break-words text-sm text-[var(--color-error)]">{fieldErrors[field]}</p>
  );

  const showFieldErrors = (errors: FieldErrors) => {
    fieldToFocus.current = (Object.keys(checkoutFields) as CheckoutField[]).find(field => errors[field]) ?? null;
    setFieldErrors(errors);
  };

  const setQuoted = (value: CheckoutDraft['quoted']) => {
    setCheckoutDraft(previous => ({ ...previous, quoted: value }));
  };

  const handleReserve = async () => {
    if (!country || !paypalAvailable || !hasItems || cartStatus !== 'ready' || cartUpdating || pendingPayment || submitting.current || unavailable) return;
    const { shippingAddress } = checkout;
    const errors: FieldErrors = {};
    if (!checkout.customerName) errors.name = 'Escribe el nombre del destinatario.';
    if (!shippingAddress.street) errors.street = 'Escribe la calle y el número.';
    if (!shippingAddress.city) errors.city = 'Escribe la ciudad.';
    if (!shippingAddress.postalCode) errors.postalCode = 'Escribe el código postal.';
    if (country.requireRegion && !shippingAddress.region) errors.region = 'Indica el estado, la región o la provincia.';
    if (country.requirePhone && !shippingAddress.phone) errors.phone = 'Escribe un teléfono para la entrega.';
    if (shippingAddress.phone && !/^\+?[0-9 ()-]{7,24}$/.test(shippingAddress.phone)) {
      errors.phone = 'Usa entre 7 y 24 caracteres. Puedes incluir números, espacios, paréntesis, guiones y un + al inicio.';
    }
    if (Object.keys(errors).length) {
      setMessage('');
      showFieldErrors(errors);
      return;
    }

    setMessage('');
    setFieldErrors({});
    setHasActiveOrder(false);
    submitting.current = true;
    setIsProcessing(true);
    try {
      const fingerprint = await checkoutFingerprint(checkout);
      let attempt = readAttempt(fingerprint);
      if (!attempt && !quote) {
        const result = await quoteCheckout(checkout);
        focusQuote.current = true;
        setQuoted({ draft, quote: result });
        return;
      }
      if (!attempt && quote) attempt = saveAttempt(fingerprint, quote.quoteToken);
      if (!attempt) return;
      const order = await reserveCheckout(checkout, attempt.idempotencyKey, attempt.quoteToken);
      if (order.status === 'Cancelado') {
        clearAttempt();
        setQuoted(null);
        setMessage('La reserva anterior venció. Solicita una nueva cotización.');
      } else {
        await onOrderComplete(order);
      }
    } catch (error) {
      if ((error instanceof CheckoutError && error.details.code === 'AUTHENTICATION_REQUIRED')
          || (error instanceof BuyerError && error.status === 401)) {
        onSignIn();
        return;
      }
      if (error instanceof CheckoutError && ['CART_CHANGED', 'STOCK_CONFLICT'].includes(error.details.code)) {
        clearAttempt();
        setQuoted(null);
        onCartChanged();
      }
      if (error instanceof CheckoutError && error.details.code === 'ACTIVE_ORDER') setHasActiveOrder(true);
      if (error instanceof CheckoutError && error.details.quote) {
        clearAttempt();
        focusQuote.current = true;
        setQuoted({ draft, quote: error.details.quote });
      }
      if (error instanceof CheckoutError) {
        const serverFields = error.details.fields ?? {};
        for (const field of Object.keys(checkoutErrorFields) as CheckoutField[]) {
          const path = checkoutErrorFields[field];
          const fieldMessage = serverFields[path] || serverFields[`checkout.${path}`];
          if (fieldMessage) errors[field] = fieldMessage;
        }
        if (Object.keys(errors).length) {
          showFieldErrors(errors);
          return;
        }
        setMessage(error.message);
      } else {
        setMessage('No pudimos completar la solicitud. Revisa tu conexión y vuelve a intentarlo.');
      }
    } finally {
      submitting.current = false;
      setIsProcessing(false);
    }
  };
  return (
    <div className="min-h-screen bg-surface pb-[env(safe-area-inset-bottom)]">
      <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface pt-[env(safe-area-inset-top)]">
        <div className="store-container flex min-h-16 items-center gap-3">
          <button type="button" aria-label="Volver" onClick={onBack} disabled={isProcessing}
            className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-50">
            <ArrowLeft aria-hidden="true" className="size-5" />
          </button>
          <h1 className="font-display text-2xl font-semibold text-on-surface">Tu bolsa</h1>
        </div>
      </header>

      <div className="store-container py-6 sm:py-8">
        {pendingPayment && (
          <section className="mb-4 grid gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
            <p role="status" className="text-sm">{pendingPayment.message || 'Tienes un pedido reservado pendiente de pago.'}</p>
            <button type="button" onClick={pendingPayment.onResume}
              className="min-h-11 justify-self-start font-semibold text-primary underline underline-offset-2">
              Ver reserva y continuar al pago
            </button>
          </section>
        )}
        {cartStatus === 'loading' ? (
          <p role="status" className="py-8 text-center text-sm text-on-surface-variant">Cargando tu bolsa…</p>
        ) : cartStatus === 'error' ? (
          <div className="grid justify-items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-center">
            <p role="alert">No pudimos cargar tu bolsa.</p>
            <button type="button" onClick={onCartChanged}
              className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary">
              Reintentar
            </button>
          </div>
        ) : !hasItems ? (
          <div className="grid justify-items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-8 text-center">
            <ShoppingBag aria-hidden="true" className="size-8 text-primary" />
            <h2 className="font-headline-sm font-semibold">Tu bolsa está vacía</h2>
            <button type="button" onClick={onBrowse}
              className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary">
              Explorar catálogo
            </button>
          </div>
        ) : (
          <div className="checkout-layout">
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
              <CheckoutCartLines items={quote?.items ?? cart} itemCount={itemCount} shippingNotice={shippingNotice}
                disabled={isProcessing || cartUpdating} formatPrice={formatPrice} onUpdateQuantity={onUpdateQuantity}
                onRemoveItem={onRemoveItem} />

              <CheckoutDelivery email={account.email} fields={{ name, street, city, postalCode, region, phone }}
                config={config} country={country} countryCode={countryCode} disabled={isProcessing}
                inputAttrs={inputAttrs} fieldError={fieldError} onCountryChange={handleCountryChange}
                onFieldChange={updateField} />

            <section aria-labelledby="checkout-payment-title" className="grid gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-5">
              <h2 id="checkout-payment-title" className="font-semibold text-on-surface">Método de pago</h2>

              {paypalAvailable ? (
                <div className="flex items-center gap-3 rounded-lg bg-surface-container-low p-3">
                  <CreditCard className="size-5 text-tertiary" aria-hidden="true" />
                  <span className="text-sm font-semibold">PayPal</span>
                </div>
              ) : config ? <p role="status" className="text-sm">PayPal no está disponible en este momento.</p>
                : !configError && <p role="status" className="text-sm">Cargando opciones de pago…</p>}

              {paypalAvailable && (
                <p className="flex items-start gap-2 text-sm text-on-surface-variant">
                  <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                  Al aceptar la cotización, reservamos tus prendas durante 15 minutos. Confirmarás el pago en PayPal.
                </p>
              )}
            </section>

            </div>
            <aside className="checkout-summary" aria-label="Resumen y continuación al pago">
              <CheckoutSummary headingRef={summaryHeading} itemCount={itemCount} country={country} quoted={!!quote}
                subtotalMxn={subtotalMxn} shippingMxn={shippingMxn} dapEstimatedMxn={dapEstimatedMxn} totalMxn={totalMxn}
                isInternational={isInternational} localCurrency={localCurrency} formatPrice={formatPrice}
                onOpenDapInfo={onOpenDapInfo} />

            {/* Action Button */}
            <div className="flex flex-col gap-space-xs pt-space-xs">
              {configError && (
                <p role="alert" className="text-sm text-error">
                  No pudimos cargar los destinos.{' '}
                  <button type="button" className="underline" onClick={() => setConfigAttempt(value => value + 1)}>
                    Reintentar
                  </button>
                </p>
              )}
              <p role="status" className="empty:sr-only text-sm">
                {message || (quote ? 'Cotización lista. Revisa el total antes de continuar a PayPal.' : '')}
              </p>
              <button
                disabled={isProcessing || cartUpdating || !country || !paypalAvailable || !!pendingPayment || unavailable}
                onClick={handleReserve}
                className="flex store-button store-button-primary min-h-12 w-full items-center justify-center gap-2 px-4 py-3 text-sm font-bold hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-50"
                type="button"
              >
                <Lock className="size-4 shrink-0" aria-hidden="true" />
                <span>
                  {isProcessing ? 'Procesando…' : quote ? 'Aceptar y continuar a PayPal' : 'Cotizar pedido'}
                </span>
              </button>

              {hasActiveOrder && <button type="button" className="font-semibold text-primary underline" onClick={onViewPurchases}>Ir a Mis compras</button>}
              <button type="button" className="min-h-11 self-center px-3 text-sm text-on-surface-variant underline underline-offset-2" onClick={onOpenDapInfo}>
                Consultar devoluciones
              </button>
            </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};





