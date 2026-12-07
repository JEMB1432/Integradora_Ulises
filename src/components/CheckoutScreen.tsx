import React, { useState, useEffect } from 'react';
import { CartItem, Order } from '../types';
import { SupportedCurrency, formatCurrencyDisplay, DEFAULT_EXCHANGE_RATES } from '../utils/pricing';
import {
  CheckoutConfig, CheckoutError, CheckoutRequest, Quote, checkoutFingerprint, clearAttempt,
  loadCheckoutConfig, quoteCheckout, readAttempt, reserveCheckout, saveAttempt,
} from '../data/checkoutApi';

interface CheckoutScreenProps {
  cart: CartItem[];
  currentCurrency: SupportedCurrency;
  onCurrencyChange: (cur: SupportedCurrency) => void;
  onUpdateQuantity: (itemId: string, newQty: number) => void;
  onRemoveItem: (itemId: string) => void;
  onBack: () => void;
  onOrderComplete: (order: Order) => Promise<void>;
  onOpenDapInfo: () => void;
  pendingPayment?: { message: string; onResume: () => void };
}

export const CheckoutScreen: React.FC<CheckoutScreenProps> = ({
  cart,
  currentCurrency,
  onCurrencyChange,
  onUpdateQuantity,
  onRemoveItem,
  onBack,
  onOrderComplete,
  onOpenDapInfo,
  pendingPayment,
}) => {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<SupportedCurrency>(currentCurrency);
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [region, setRegion] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedPayment, setPaymentMethod] = useState<Order['paymentMethod']>('mercadopago');
  const [config, setConfig] = useState<CheckoutConfig | null>(null);
  const [configError, setConfigError] = useState(false);
  const [configAttempt, setConfigAttempt] = useState(0);
  const [message, setMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [quoted, setQuoted] = useState<{ draft: string; quote: Quote } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setConfigError(false);
    loadCheckoutConfig(controller.signal).then((data) => {
      if (!controller.signal.aborted) setConfig(data);
    }).catch(() => {
      if (!controller.signal.aborted) setConfigError(true);
    });
    return () => controller.abort();
  }, [configAttempt]);

  const country = config?.countries.find(candidate => candidate.currency === currency) ?? config?.countries[0];
  const countryCode = country?.currency ?? currency;
  const methods = config?.paymentMethods ?? [];
  const paymentMethod = methods.includes(selectedPayment) ? selectedPayment : methods[0];
  const checkout: CheckoutRequest = {
    customerEmail: email.trim().toLowerCase(),
    customerName: name.trim(),
    shippingAddress: { country: country?.code ?? '', street: street.trim(), city: city.trim(),
      postalCode: postalCode.trim(), region: region.trim() || undefined, phone: phone.trim() || undefined },
    paymentMethod: paymentMethod ?? selectedPayment,
    items: [...cart].sort((left, right) => left.id.localeCompare(right.id))
      .map(({ productId, size, color, quantity }) => ({ productId, size, color, quantity })),
  };
  const draft = JSON.stringify(checkout);
  const quote = quoted?.draft === draft ? quoted.quote : null;
  const estimatedSubtotal = cart.reduce((sum, item) => sum + item.priceMxn * item.quantity, 0);
  const subtotalMxn = quote?.subtotalMxn ?? estimatedSubtotal;
  const threshold = config?.freeShippingThresholdMxn ?? 1000;
  const isFreeShipping = subtotalMxn >= threshold;
  const shippingMxn = quote?.shippingMxn ?? (isFreeShipping ? 0 : country?.shippingMxn ?? 0);
  const dapEstimatedMxn = quote?.dapEstimatedMxn ?? Math.round(subtotalMxn * (country?.dapRate ?? 0));
  const totalMxn = quote?.totalMxn ?? subtotalMxn + shippingMxn;
  const missingForFreeShipping = Math.max(0, threshold - subtotalMxn);
  const progressPercent = Math.min(100, Math.round((subtotalMxn / threshold) * 100));

  const formatPrice = (value: number) => formatCurrencyDisplay(value, countryCode, {
    ...DEFAULT_EXCHANGE_RATES,
    [countryCode]: {
      ...DEFAULT_EXCHANGE_RATES[countryCode],
      rate: quote?.exchangeRateUsed ?? country?.exchangeRate ?? 1,
      marginPercent: (quote?.exchangeRateMargin ?? country?.exchangeRateMargin ?? 0) * 100,
    },
  });

  const handleCountryChange = (code: SupportedCurrency) => {
    setCurrency(code);
    onCurrencyChange(code);
  };

  const handleReserve = async () => {
    if (!country || !paymentMethod || cart.length === 0 || isProcessing) return;
    const { shippingAddress } = checkout;
    if (!checkout.customerEmail || !checkout.customerName || !shippingAddress.street
        || !shippingAddress.city || !shippingAddress.postalCode
        || (country.requireRegion && !shippingAddress.region) || (country.requirePhone && !shippingAddress.phone)) {
      setMessage('Completa tu correo, nombre y dirección para continuar.');
      return;
    }

    setMessage('');
    setIsProcessing(true);
    try {
      const fingerprint = await checkoutFingerprint(checkout);
      let attempt = readAttempt(fingerprint);
      if (!attempt && !quote) {
        setQuoted({ draft, quote: await quoteCheckout(checkout) });
        setMessage('Revisa el importe de la cotización antes de reservar.');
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
      if (error instanceof CheckoutError && error.details.quote) {
        clearAttempt();
        setQuoted({ draft, quote: error.details.quote });
      }
      const fields = error instanceof CheckoutError ? Object.values(error.details.fields ?? {}) : [];
      setMessage(fields.length ? fields.join(' ') : error instanceof Error ? error.message : 'Intenta de nuevo.');
    } finally {
      setIsProcessing(false);
    }
  };
  return (
    <div className="flex flex-col relative w-full overflow-x-clip pt-16 bg-surface min-h-screen pb-safe">
      {/* Top Navbar */}
      <div className="fixed top-0 w-full z-40 pt-safe bg-surface/85 backdrop-blur-xl shadow-xs border-b border-outline-variant/20">
        <div className="h-16 px-gutter-mobile flex items-center justify-between gap-space-sm max-w-2xl mx-auto">
          <div className="flex items-center gap-space-xs">
            <button
              aria-label="Volver"
              onClick={onBack}
              className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:text-primary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            </button>
            <img
              alt="Aura Latam Logo"
              className="h-7 w-auto object-contain"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuDPcpvLYOBuwXH6AEtWj-wvGKh7IhFMdGBBu2ysDTjl1CdKwdmjWGPAj_txtMN32QlzLdCm9czgj_vQmZ_Ax8Pp0aLiFRwDOm-u4dOzkxVkJeK9VYNu6VSSPIwPx0PoJVG15M30qqRBTj4t3YIcki4pA0u_9e3ywCV9kBJlwm-Oavcv6ntrX5kkkupAsvVid_Q3DPpo0-dXzQYv8josMi7E_rbvPbXbOxdtWzncaA"
            />
            <h1 className="font-headline-sm text-base text-on-surface font-semibold tracking-tight truncate max-w-[160px]">
              Bolsa Y Checkout
            </h1>
          </div>

          <div className="flex items-center gap-space-xs shrink-0">
            <button
              aria-label="Guardar"
              className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:text-primary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">bookmark_border</span>
            </button>
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-on-primary">
              <span className="material-symbols-outlined text-[18px]">person</span>
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Ambient Background Blobs */}
      <div className="absolute -top-12 -left-20 w-72 h-72 rounded-full bg-primary-container/25 blur-3xl pointer-events-none -z-10" />
      <div className="absolute top-96 -right-24 w-80 h-80 rounded-full bg-tertiary-container/30 blur-3xl pointer-events-none -z-10" />
      <div className="absolute bottom-40 left-10 w-64 h-64 rounded-full bg-secondary-container/20 blur-3xl pointer-events-none -z-10" />

      <div className="px-gutter-mobile flex flex-col gap-space-md pt-space-sm max-w-2xl mx-auto w-full pb-16">
        {/* Free Shipping Progress Ribbon */}
        <div className="flex flex-col gap-space-xs p-space-md rounded-lg bg-surface-container-lowest/80 backdrop-blur-2xl shadow-sm border border-white/60">
          <div className="flex items-center justify-between text-on-surface">
            <div className="flex items-center gap-space-xs">
              <span
                className="material-symbols-outlined text-[20px] text-primary"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                local_shipping
              </span>
              <span className="font-label-md text-sm font-semibold text-on-surface">Envío Continental</span>
            </div>
            {isFreeShipping ? (
              <span className="font-label-sm text-[11px] text-primary font-bold px-2 py-0.5 rounded-full bg-primary-fixed">
                ¡Gratis Activado!
              </span>
            ) : (
              <span className="font-label-sm text-[11px] text-on-surface-variant px-2 py-0.5 rounded-full bg-surface-container">
                Faltan ${missingForFreeShipping.toLocaleString('es-MX')} MXN
              </span>
            )}
          </div>

          <div className="w-full h-2 rounded-full bg-surface-variant overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary-container to-primary rounded-full transition-all duration-700"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <p className="font-body-sm text-xs text-on-surface-variant">
            {isFreeShipping ? (
              <>
                Alcanzaste el mínimo de {formatCurrencyDisplay(threshold, 'MXN')}.{' '}
                <span className="font-semibold text-on-surface">Envío gratis para tu destino</span>.
              </>
            ) : (
              <>
                Agrega piezas por{' '}
                <span className="font-semibold text-primary">
                  ${missingForFreeShipping.toLocaleString('es-MX')} MXN
                </span>{' '}
                para desbloquear envío gratis sin costo adicional.
              </>
            )}
          </p>
        </div>

        {/* Cart Summary Panel */}
        <div className="flex flex-col rounded-lg bg-surface-container-lowest/75 backdrop-blur-2xl p-space-md shadow-sm gap-space-sm border border-white/60">
          <div className="flex items-center justify-between">
            <span className="font-label-lg text-sm text-on-surface font-semibold">Resumen de tu Pieza</span>
            <span className="font-label-sm text-xs text-on-surface-variant">
              {cart.reduce((s, i) => s + i.quantity, 0)} {cart.length === 1 ? 'ítem' : 'ítems'}
            </span>
          </div>

          {cart.length === 0 ? (
            <div className="text-center py-8">
              <span className="material-symbols-outlined text-4xl text-outline mb-1">shopping_bag</span>
              <p className="font-body-md text-sm text-on-surface">Tu bolsa está vacía.</p>
              <button
                onClick={onBack}
                className="mt-3 px-4 py-2 rounded-full bg-primary text-on-primary text-xs font-semibold"
              >
                Explorar Catálogo
              </button>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-outline-variant/20">
              {(quote?.items ?? cart).map((item) => (
                <div key={item.id} className="flex items-center gap-space-md py-space-xs">
                  <div className="relative w-20 h-24 rounded-DEFAULT overflow-hidden shrink-0 shadow-xs bg-surface-container-high border border-outline-variant/20">
                    <img className="w-full h-full object-cover" alt={item.productName} src={item.image} />
                    <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-full bg-surface-container-lowest/90 backdrop-blur-md font-label-sm text-[10px] text-on-surface font-bold">
                      x{item.quantity}
                    </div>
                  </div>

                  <div className="flex flex-col flex-1 min-w-0 justify-between py-0.5">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm text-[10px]">
                          {item.collection.split(' ')[0] || 'Drop 04'}
                        </span>
                        <span className="font-label-sm text-[10px] text-on-surface-variant truncate">
                          {item.collection}
                        </span>
                      </div>
                      <h2 className="font-headline-sm text-sm text-on-surface font-medium truncate">
                        {item.productName}
                      </h2>
                      <p className="font-body-sm text-[11px] text-on-surface-variant mt-0.5">
                        Talla: <span className="font-semibold text-on-surface">{item.size}</span> · {item.color}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-2">
                      <span className="font-label-lg text-sm text-on-surface font-bold tracking-tight">
                        {formatPrice(item.priceMxn * item.quantity)}
                      </span>

                      {/* Quantity Stepper */}
                      <div className="flex items-center gap-1.5 bg-surface-container px-2 py-1 rounded-full border border-outline-variant/30">
                        <button
                          onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                          className="w-5 h-5 rounded-full bg-surface-container-highest flex items-center justify-center text-xs font-bold hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
                          aria-label="Disminuir cantidad"
                        >
                          -
                        </button>
                        <span className="font-label-md text-xs px-1 font-semibold">{item.quantity}</span>
                        <button
                          onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                          className="w-5 h-5 rounded-full bg-surface-container-highest flex items-center justify-center text-xs font-bold hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
                          aria-label="Aumentar cantidad"
                        >
                          +
                        </button>
                        <button
                          onClick={() => onRemoveItem(item.id)}
                          className="ml-1 text-on-surface-variant hover:text-error transition-colors cursor-pointer"
                          aria-label="Eliminar prenda"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Guest Express Checkout Module */}
        <div className="flex flex-col rounded-lg bg-surface-container-lowest/75 backdrop-blur-2xl p-space-md shadow-sm gap-space-md border border-white/60">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-space-xs">
              <div className="w-7 h-7 rounded-full bg-primary-fixed flex items-center justify-center text-on-primary-fixed">
                <span className="material-symbols-outlined text-[16px]">flash_on</span>
              </div>
              <h3 className="font-headline-sm text-sm text-on-surface font-semibold">Checkout Rápido</h3>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant font-label-sm text-[11px]">
              Modo Invitado
            </span>
          </div>

          {/* Contact Step */}
          <div className="flex flex-col gap-space-xs">
            <label className="font-label-md text-xs text-on-surface-variant" htmlFor="guest-email">
              Correo electrónico para guía y confirmación
            </label>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-4 text-on-surface-variant text-[20px] pointer-events-none">
                mail
              </span>
              <input
                className="w-full pl-11 pr-4 py-3 rounded-full bg-surface-container-low text-on-surface placeholder:text-outline font-body-md text-xs focus:outline-none focus:bg-surface-container-lowest transition-all border border-outline-variant/30"
                id="guest-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aura.studio@ejemplo.lat"
                required
              />
            </div>
            <p className="font-label-sm text-[11px] text-on-surface-variant px-2">
              Te enviaremos el número de rastreo satelital tan pronto despachemos tu paquete.
            </p>
          </div>

          {/* Shipping Destination Address */}
          <div className="flex flex-col gap-space-sm pt-2">
            <span className="font-label-lg text-xs text-on-surface font-semibold">Dirección de Entrega</span>

            {/* Country Selector strictly restricted to LATAM corridors */}
            <div className="flex flex-col gap-space-xs">
              <label className="font-label-sm text-[11px] text-on-surface-variant" htmlFor="country-selector">
                País de destino (Corredores Habilitados)
              </label>
              <div className="relative">
                <select
                  id="country-selector"
                  value={country ? countryCode : ''}
                  onChange={(e) => handleCountryChange(e.target.value as SupportedCurrency)}
                  className="w-full appearance-none pl-4 pr-10 py-3 rounded-full bg-surface-container-low text-on-surface font-body-md text-xs focus:outline-none focus:bg-surface-container-lowest transition-all cursor-pointer font-medium border border-outline-variant/30"
                >
                  {!country && <option value="">Sin países disponibles</option>}
                  {config?.countries.map((option) => (
                    <option key={option.code} value={option.currency}>
                      {option.name}
                    </option>
                  ))}
                </select>
                <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-on-surface pointer-events-none text-[20px]">
                  expand_more
                </span>
              </div>
            </div>

            {/* Full Name */}
            <div className="flex flex-col gap-space-xs">
              <label className="font-label-sm text-[11px] text-on-surface-variant" htmlFor="guest-name">
                Nombre del destinatario
              </label>
              <input
                className="w-full px-4 py-3 rounded-full bg-surface-container-low text-on-surface placeholder:text-outline font-body-md text-xs focus:outline-none focus:bg-surface-container-lowest transition-all border border-outline-variant/30"
                id="guest-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nombre y Apellidos"
                required
              />
            </div>

            {/* Street & Number */}
            <div className="flex flex-col gap-space-xs">
              <label className="font-label-sm text-[11px] text-on-surface-variant" htmlFor="guest-street">
                Calle, número exterior e interior
              </label>
              <input
                className="w-full px-4 py-3 rounded-full bg-surface-container-low text-on-surface placeholder:text-outline font-body-md text-xs focus:outline-none focus:bg-surface-container-lowest transition-all border border-outline-variant/30"
                id="guest-street"
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="Ej. Álvaro Obregón 154, Int 3B"
                required
              />
            </div>

            {/* City & Postal Code */}
            <div className="grid grid-cols-2 gap-space-xs">
              <div className="flex flex-col gap-space-xs">
                <label className="font-label-sm text-[11px] text-on-surface-variant" htmlFor="guest-city">
                  Ciudad
                </label>
                <input
                  className="w-full px-4 py-3 rounded-full bg-surface-container-low text-on-surface placeholder:text-outline font-body-md text-xs focus:outline-none focus:bg-surface-container-lowest transition-all border border-outline-variant/30"
                  id="guest-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="CDMX"
                  required
                />
              </div>
              <div className="flex flex-col gap-space-xs">
                <label className="font-label-sm text-[11px] text-on-surface-variant" htmlFor="guest-zip">
                  Código Postal
                </label>
                <input
                  className="w-full px-4 py-3 rounded-full bg-surface-container-low text-on-surface placeholder:text-outline font-body-md text-xs focus:outline-none focus:bg-surface-container-lowest transition-all font-mono border border-outline-variant/30"
                  id="guest-zip"
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="06700"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-space-xs">
              <label className="text-xs">Estado, región o provincia
                <input className="mt-1 w-full rounded-full bg-surface-container-low px-4 py-3"
                  autoComplete="address-level1" value={region} onChange={event => setRegion(event.target.value)}
                  maxLength={120} required={country?.requireRegion} />
              </label>
              <label className="text-xs">Teléfono para la entrega
                <input className="mt-1 w-full rounded-full bg-surface-container-low px-4 py-3"
                  type="tel" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)}
                  maxLength={24} required={country?.requirePhone} />
              </label>
            </div>
          </div>
        </div>

        {/* Payment preference */}
        <div className="flex flex-col rounded-lg bg-surface-container-lowest/75 backdrop-blur-2xl p-space-md shadow-sm gap-space-md border border-white/60">
          <div className="flex items-center justify-between">
            <span className="font-label-lg text-sm text-on-surface font-semibold">Método de pago previsto</span>
            <div className="flex items-center gap-1 text-on-tertiary-fixed-variant bg-tertiary-fixed px-2 py-0.5 rounded-full border border-tertiary-fixed/40">
              <span className="material-symbols-outlined text-[14px]">science</span>
              <span className="font-label-sm text-[10px] font-bold">Pago pendiente</span>
            </div>
          </div>

          <div className="flex flex-col gap-space-xs">
            {methods.length === 0 && config && <p role="status">Los métodos de pago no están disponibles en este momento.</p>}
            {methods.includes('mercadopago') && (
            <label
              onClick={() => setPaymentMethod('mercadopago')}
              className={`relative flex items-center justify-between p-space-md rounded-lg cursor-pointer transition-all border ${
                paymentMethod === 'mercadopago'
                  ? 'bg-surface-container-low/90 border-primary shadow-xs'
                  : 'bg-surface-container-low/50 border-outline-variant/30 hover:bg-surface-container-low'
              }`}
            >
              <div className="flex items-center gap-space-md">
                <div className="relative flex items-center justify-center">
                  <input
                    checked={paymentMethod === 'mercadopago'}
                    onChange={() => setPaymentMethod('mercadopago')}
                    type="radio"
                    name="payment"
                    className="sr-only"
                  />
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                      paymentMethod === 'mercadopago' ? 'bg-primary' : 'bg-surface-variant'
                    }`}
                  >
                    <div className="w-2 h-2 rounded-full bg-on-primary" />
                  </div>
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="font-headline-sm text-sm text-on-surface font-semibold">Mercado Pago</span>
                    <span className="font-label-sm text-[10px] px-1.5 py-0.5 rounded bg-primary-fixed text-on-primary-fixed font-bold">
                      LATAM
                    </span>
                  </div>
                </div>
              </div>
              <div className="w-9 h-9 rounded-full bg-surface-container-highest flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  account_balance_wallet
                </span>
              </div>
            </label>)}

            {methods.includes('paypal') && (
            <label
              onClick={() => setPaymentMethod('paypal')}
              className={`relative flex items-center justify-between p-space-md rounded-lg cursor-pointer transition-all border ${
                paymentMethod === 'paypal'
                  ? 'bg-surface-container-low/90 border-primary shadow-xs'
                  : 'bg-surface-container-low/50 border-outline-variant/30 hover:bg-surface-container-low'
              }`}
            >
              <div className="flex items-center gap-space-md">
                <div className="relative flex items-center justify-center">
                  <input
                    checked={paymentMethod === 'paypal'}
                    onChange={() => setPaymentMethod('paypal')}
                    type="radio"
                    name="payment"
                    className="sr-only"
                  />
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                      paymentMethod === 'paypal' ? 'bg-primary' : 'bg-surface-variant'
                    }`}
                  >
                    <div className="w-2 h-2 rounded-full bg-on-primary" />
                  </div>
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="font-headline-sm text-sm text-on-surface font-semibold">PayPal</span>
                    <span className="font-label-sm text-[10px] px-1.5 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed font-bold">
                      Global
                    </span>
                  </div>
                </div>
              </div>
              <div className="w-9 h-9 rounded-full bg-surface-container-highest flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-tertiary text-[20px]">credit_card</span>
              </div>
            </label>)}
          </div>

          <div className="flex items-start gap-space-xs p-space-sm rounded-DEFAULT bg-surface-container-high/60 border border-outline-variant/30">
            <span
              className="material-symbols-outlined text-primary text-[18px] shrink-0 mt-0.5"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              schedule
            </span>
            <p className="font-body-sm text-[11px] text-on-surface-variant leading-snug">
              La reserva empieza al aceptar la cotización y dura 15 minutos. El botón de reserva no realiza un cobro.
            </p>
          </div>
        </div>

        {/* Financial Transparency Breakdown */}
        <div className="flex flex-col rounded-lg bg-surface-container-lowest/80 backdrop-blur-2xl p-space-md shadow-sm gap-space-xs border border-white/60">
          <div className="flex items-center justify-between pb-space-xs">
            <span className="font-label-lg text-sm text-on-surface font-semibold">Transparencia Financiera</span>
            <span className="font-label-sm text-[11px] text-primary uppercase font-bold tracking-wider">
              Cero Costos Ocultos
            </span>
          </div>

          <div className="flex items-center justify-between font-body-sm text-xs text-on-surface-variant py-1">
            <span>Subtotal ({cart.reduce((s, i) => s + i.quantity, 0)} prendas)</span>
            <span className="text-on-surface font-medium">{formatPrice(subtotalMxn)}</span>
          </div>

          <div className="flex items-center justify-between font-body-sm text-xs text-on-surface-variant py-1">
            <span className="flex items-center gap-1">
              Costo de envío internacional
              <span className="material-symbols-outlined text-[14px] text-primary" title="Promoción activa continental">
                info
              </span>
            </span>
            <span className="text-primary font-bold">
              {!country ? 'Selecciona un destino' : shippingMxn === 0 ? '$0 MXN (Gratis)' : formatPrice(shippingMxn)}
            </span>
          </div>

          {/* DAP Model Regulatory Disclaimer */}
          <div className="flex flex-col gap-1 p-2.5 rounded-DEFAULT bg-surface-container-high/50 my-1 border border-outline-variant/30">
            <div className="flex items-center justify-between font-body-sm text-xs text-on-surface-variant">
              <button
                onClick={onOpenDapInfo}
                className="flex items-center gap-1 hover:text-primary transition-colors text-left"
              >
                <span>Estimación orientativa de aduana (DAP)</span>
                <span className="material-symbols-outlined text-[14px]">help</span>
              </button>
              <span className="font-mono text-on-surface font-semibold">
                ≈ ${dapEstimatedMxn} MXN
              </span>
            </div>
            <p className="font-label-sm text-[10px] text-on-surface-variant">
              La paquetería puede cobrar impuestos y aranceles al recibir el pedido, según la normativa del destino.
            </p>
          </div>

          <div className="pt-space-xs mt-1 flex items-baseline justify-between border-t border-outline-variant/20">
            <div className="flex flex-col">
              <span className="font-headline-sm text-base text-on-surface font-bold">{quote ? 'Total cotizado' : 'Total estimado'}</span>
              <span className="font-label-sm text-[11px] text-on-surface-variant">Cobro en MXN</span>
            </div>
            <div className="text-right flex flex-col">
              <span className="font-headline-md text-xl text-primary font-bold tracking-tight">
                {formatPrice(totalMxn)}
              </span>
              {countryCode !== 'MXN' && (
                <span className="font-label-sm text-[10px] text-on-surface-variant">
                  (Base: ${totalMxn.toLocaleString('es-MX')} MXN)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex flex-col gap-space-xs pt-space-xs">
          {pendingPayment && (
            <div role="status" className="rounded-lg bg-surface-container p-3 text-sm">
              <p>{pendingPayment.message || 'Tienes un pedido reservado pendiente de pago.'}</p>
              <button type="button" onClick={pendingPayment.onResume} className="mt-2 font-semibold text-primary underline">
                Ver reserva y continuar al pago
              </button>
            </div>
          )}
          {configError && (
            <p role="alert" className="text-sm text-error">
              No pudimos cargar los destinos.{' '}
              <button type="button" className="underline" onClick={() => setConfigAttempt(value => value + 1)}>
                Reintentar
              </button>
            </p>
          )}
          {message && <p role="status" className="text-sm">{message}</p>}
          <button
            disabled={isProcessing || !country || !paymentMethod || cart.length === 0 || !!pendingPayment}
            onClick={handleReserve}
            className="w-full py-4 px-space-lg rounded-full bg-primary hover:bg-primary/95 text-on-primary font-label-lg text-sm font-bold shadow-lg hover:shadow-xl active:scale-[0.99] transition-all flex items-center justify-center gap-space-xs relative overflow-hidden cursor-pointer disabled:opacity-50"
            type="button"
          >
            {/* Shimmer light layer */}
            <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] animate-shimmer pointer-events-none" />
            <span className="material-symbols-outlined text-[20px]">lock</span>
            <span>
              {isProcessing ? 'Procesando…' : quote ? 'Aceptar y continuar al pago' : 'Cotizar pedido'}
            </span>
          </button>

          <div className="flex items-center justify-center gap-4 py-2 text-on-surface-variant opacity-80 text-xs">
            <div className="flex items-center gap-1 font-label-sm text-[11px]">
              <span className="material-symbols-outlined text-[16px]">autorenew</span>
              <button type="button" className="underline" onClick={onOpenDapInfo}>Consultar devoluciones</button>
            </div>
            <span className="text-outline-variant">•</span>
            <div className="flex items-center gap-1 font-label-sm text-[11px]">
              <span className="material-symbols-outlined text-[16px]">verified_user</span>
              <span>Protección Antifraude</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
