/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Product, ProductVariant, CartItem, Order, Review } from './types';
import { loadProducts, loadProduct, loadReviews, loadVariants, submitReview, type ReviewSubmission } from './data/catalogApi';
import { CheckoutError, clearAttempt, clearPayment, clearPaymentReturn, hasPaymentReturn, openPayment, paymentStatus, readPaymentReturn, reconcilePayment, savedPayment, savePayment } from './data/checkoutApi';
import { SupportedCurrency } from './utils/pricing';
import { Header } from './components/Header';
import { BottomNav, NavTab } from './components/BottomNav';
import { HomeScreen } from './components/HomeScreen';
import { CatalogScreen } from './components/CatalogScreen';
import { ProductDetailScreen } from './components/ProductDetailScreen';
import { CheckoutScreen } from './components/CheckoutScreen';
import { OrderConfirmationScreen } from './components/OrderConfirmationScreen';
import { OrderTrackingScreen } from './components/OrderTrackingScreen';
import { AdminPanel } from './components/AdminPanel';
import { DapModal } from './components/DapModal';

type AppView = 'home' | 'catalog' | 'detail' | 'checkout' | 'confirmation' | 'tracking' | 'wishlist';
const CART_KEY = 'quickui.cart';

function loadCart(): CartItem[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CART_KEY) ?? '[]') as CartItem[];
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<AppView>(() =>
    savedPayment() || hasPaymentReturn(new URL(window.location.href)) ? 'confirmation' : 'home');
  const [activeTab, setActiveTab] = useState<NavTab>('descubrir');
  const [currentCurrency, setCurrentCurrency] = useState<SupportedCurrency>('MXN');

  const [products, setProducts] = useState<Product[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ product: Product; variants: ProductVariant[]; reviews: Review[] } | null>(null);
  const [detailError, setDetailError] = useState('');
  const [lastCompletedOrder, setLastCompletedOrder] = useState<Order | null>(null);
  const [paymentMessage, setPaymentMessage] = useState('');
  const [paymentUnderReview, setPaymentUnderReview] = useState(false);
  const [paymentOpenError, setPaymentOpenError] = useState('');
  const [paymentRevision, setPaymentRevision] = useState(0);
  const [openingPayment, setOpeningPayment] = useState(false);
  const returnedToCart = useRef<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>(loadCart);
  const pendingAdds = useRef(new Set<string>());
  // Wishlist State
  const [wishlist, setWishlist] = useState<string[]>(['hoodie-niebla-bogotana']);

  // Modals
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isDapOpen, setIsDapOpen] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  const browsing = view === 'home' || view === 'catalog' || view === 'wishlist';

  useEffect(() => {
    sessionStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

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
        const paid = !!order.paymentId && ['Pagado', 'En preparación', 'Enviado', 'Entregado'].includes(order.status);
        if (paid || order.status === 'Cancelado') {
          clearPayment();
          clearAttempt();
          setPaymentMessage('');
          setPaymentOpenError('');
          if (paid) {
            setView('confirmation');
            setCart(previous => previous.flatMap(item => {
              const purchased = order.items.find(line => line.id === item.id);
              const quantity = item.quantity - (purchased?.quantity ?? 0);
              return quantity > 0 ? [{ ...item, quantity }] : [];
            }));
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

  useEffect(() => {
    if (!browsing) return;
    const request = new AbortController();
    setCatalogStatus('loading');
    loadProducts(request.signal).then((result) => {
      if (request.signal.aborted) return;
      setProducts(result);
      setCatalogStatus('ready');
    }).catch(() => {
      if (request.signal.aborted) return;
      setProducts([]);
      setCatalogStatus('error');
    });
    return () => request.abort();
  }, [browsing, catalogAttempt]);

  useEffect(() => {
    if (view !== 'detail' || !selectedId) return;
    const request = new AbortController();
    setDetailError('');
    Promise.all([
      loadProduct(selectedId, request.signal),
      loadVariants(selectedId, request.signal),
      loadReviews(selectedId, request.signal),
    ]).then(([product, variants, reviews]) => {
      if (!request.signal.aborted) setDetail({ product, variants, reviews });
    }).catch((error: Error) => {
      if (!request.signal.aborted) {
        setDetail(null);
        setDetailError(error.message);
      }
    });
    return () => request.abort();
  }, [view, selectedId, catalogAttempt]);

  const handleAddToCart = async (product: Product, size?: string, color?: string) => {
    if (pendingAdds.current.has(product.id)) return false;
    pendingAdds.current.add(product.id);
    try {
      const variants = await loadVariants(product.id);
      const variant = variants.find((candidate) =>
        candidate.stock > 0 && (!size || candidate.size === size) && (!color || candidate.color === color));
      if (!variant) {
        showToast('La talla y el color seleccionados están agotados.');
        return false;
      }

      const currentQuantity = cart.find((item) => item.id === variant.sku)?.quantity ?? 0;
      if (currentQuantity >= variant.stock) {
        showToast('Ya tienes en tu bolsa todas las unidades disponibles.');
        return false;
      }

      setCart((previous) => {
        if (previous.some((item) => item.id === variant.sku)) {
          return previous.map((item) => item.id === variant.sku
            ? { ...item, quantity: Math.min(item.quantity + 1, variant.stock), maxStock: variant.stock }
            : item);
        }
        return [...previous, {
          id: variant.sku,
          productId: product.id,
          productName: product.name,
          priceMxn: product.priceMxn,
          quantity: 1,
          size: variant.size,
          color: variant.color,
          image: product.images[0],
          collection: product.collection,
          composition: product.composition,
          maxStock: variant.stock,
        }];
      });
      showToast(`${product.name} (${variant.size}) añadida a tu bolsa`);
      return true;
    } catch {
      showToast('No se pudo consultar la disponibilidad. Intenta de nuevo.');
      return false;
    } finally {
      pendingAdds.current.delete(product.id);
    }
  };
  const handleUpdateCartQty = (itemId: string, newQty: number) => {
    if (newQty <= 0) {
      handleRemoveCartItem(itemId);
      return;
    }
    setCart((prev) => prev.map((i) => (i.id === itemId ? { ...i, quantity: Math.min(newQty, i.maxStock) } : i)));
  };

  const handleRemoveCartItem = (itemId: string) => {
    setCart((prev) => prev.filter((i) => i.id !== itemId));
    showToast('Prenda retirada de la bolsa');
  };

  // Instant Guest Checkout
  const handleInstantCheckout = async (product: Product, size: string, color: string) => {
    if (await handleAddToCart(product, size, color)) setView('checkout');
  };
  // Wishlist Toggle
  const handleToggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      if (prev.includes(productId)) {
        showToast('Eliminado de tus favoritos');
        return prev.filter((id) => id !== productId);
      } else {
        showToast('Guardado en tus favoritos de AURA Studio');
        return [...prev, productId];
      }
    });
  };

  // View Navigation
  const handleProductSelect = (product: Product) => {
    setSelectedId(product.id);
    setDetail(null);
    setDetailError('');
    setView('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTabChange = (tab: NavTab) => {
    setActiveTab(tab);
    if (tab === 'descubrir') setView('home');
    else if (tab === 'catalogo') setView('catalog');
    else if (tab === 'deseos') setView('wishlist');
    else if (tab === 'rastreo') setView('tracking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Order workflow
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
    returnedToCart.current = null;
    setPaymentMessage('');
    setPaymentUnderReview(false);
    savePayment({ orderNumber: newOrder.orderNumber, idempotencyKey: newOrder.idempotencyKey });
    setLastCompletedOrder(newOrder);
    setView('confirmation');
    setPaymentRevision(revision => revision + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (newOrder.status === 'Pendiente de pago') await continuePayment();
  };

  const handleAddReview = async (review: ReviewSubmission) => {
    if (selectedId) await submitReview(selectedId, review);
  };
  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col selection:bg-primary-container selection:text-on-primary-container">
      {/* Global Header */}
      {view !== 'detail' && view !== 'checkout' && (
        <Header
          currentCurrency={currentCurrency}
          onCurrencyChange={(c) => setCurrentCurrency(c)}
          cartCount={totalCartCount}
          onCartClick={() => setView('checkout')}
          onSearchClick={() => {
            setActiveTab('catalogo');
            setView('catalog');
          }}
          onAdminClick={() => setIsAdminOpen(true)}
          isAdmin={isAdminOpen}
          onLogoClick={() => {
            setActiveTab('descubrir');
            setView('home');
          }}
        />
      )}

      {/* Main Content Views */}
      <main className="flex-1 w-full">
        {browsing && catalogStatus === 'loading' && products.length === 0 && (
          <p role="status" className="pt-28 px-gutter-mobile text-center">Cargando catálogo…</p>
        )}
        {browsing && catalogStatus === 'error' && (
          <div className="pt-28 px-gutter-mobile text-center" role="alert">
            <p>No pudimos cargar el catálogo.</p>
            <button className="text-primary underline" onClick={() => setCatalogAttempt(attempt => attempt + 1)}>
              Reintentar
            </button>
          </div>
        )}
        {view === 'home' && (catalogStatus === 'ready' || products.length > 0) && (
          <div className="pt-24">
            <HomeScreen
              products={products}
              currentCurrency={currentCurrency}
              onCurrencySelect={(c) => setCurrentCurrency(c)}
              onSelectProduct={handleProductSelect}
              onAddToCart={handleAddToCart}
              onToggleWishlist={handleToggleWishlist}
              wishlist={wishlist}
              onExploreCatalog={(cat) => {
                setActiveTab('catalogo');
                setView('catalog');
              }}
              onOpenDapInfo={() => setIsDapOpen(true)}
              onTrackOrderClick={() => {
                setActiveTab('rastreo');
                setView('tracking');
              }}
            />
          </div>
        )}

        {view === 'catalog' && (catalogStatus === 'ready' || products.length > 0) && (
          <div className="pt-24">
            <CatalogScreen
              products={products}
              currentCurrency={currentCurrency}
              onSelectProduct={handleProductSelect}
              onAddToCart={handleAddToCart}
              onToggleWishlist={handleToggleWishlist}
              wishlist={wishlist}
              onTrackOrderClick={() => {
                setActiveTab('rastreo');
                setView('tracking');
              }}
              onOpenDapInfo={() => setIsDapOpen(true)}
            />
          </div>
        )}

        {view === 'detail' && !detail && (
          <div className="pt-24 px-gutter-mobile text-center" role="status">
            <p>{detailError || 'Cargando producto…'}</p>
            <button className="text-primary underline" onClick={() => setView('catalog')}>Volver al catálogo</button>
          </div>
        )}
        {view === 'detail' && detail && (
          <ProductDetailScreen
            key={detail.product.id}
            product={detail.product}
            variants={detail.variants}
            currentCurrency={currentCurrency}
            onBack={() => setView('home')}
            onAddToCart={handleAddToCart}
            onInstantCheckout={handleInstantCheckout}
            onToggleWishlist={handleToggleWishlist}
            isWishlisted={wishlist.includes(detail.product.id)}
            reviews={detail.reviews}
            onAddReview={handleAddReview}
          />
        )}

        {view === 'checkout' && (
          <CheckoutScreen
            cart={cart}
            currentCurrency={currentCurrency}
            onCurrencyChange={(c) => setCurrentCurrency(c)}
            onUpdateQuantity={handleUpdateCartQty}
            onRemoveItem={handleRemoveCartItem}
            onBack={() => setView('home')}
            onOrderComplete={handleOrderComplete}
            onOpenDapInfo={() => setIsDapOpen(true)}
            pendingPayment={lastCompletedOrder?.status === 'Pendiente de pago' && !paymentUnderReview ? {
              message: paymentMessage,
              onResume: () => setView('confirmation'),
            } : undefined}
          />
        )}

        {view === 'confirmation' && !lastCompletedOrder && (
          <div role="status" className="pt-24 px-gutter-mobile text-center">
            {paymentMessage || 'Consultando el estado del pago…'}
            <button className="block mx-auto mt-4 text-primary" onClick={() => setView('checkout')}>Volver al carrito</button>
          </div>
        )}

        {view === 'confirmation' && lastCompletedOrder && (
          <OrderConfirmationScreen
            order={lastCompletedOrder}
            paymentMessage={paymentOpenError || paymentMessage}
            paymentUnderReview={paymentUnderReview}
            openingPayment={openingPayment}
            onRetryPayment={continuePayment}
            onRefreshPayment={() => {
              setPaymentOpenError('');
              setPaymentRevision(revision => revision + 1);
            }}
            onReturnToCheckout={() => setView('checkout')}
            onTrackOrder={(orderNum, email) => {
              setActiveTab('rastreo');
              setView('tracking');
            }}
            onContinueShopping={() => {
              setActiveTab('descubrir');
              setView('home');
            }}
          />
        )}

        {view === 'tracking' && (
          <OrderTrackingScreen
            initialOrderNumber={lastCompletedOrder?.orderNumber}
            initialEmail={lastCompletedOrder?.customerEmail}
            onBack={() => {
              setActiveTab('descubrir');
              setView('home');
            }}
          />
        )}

        {view === 'wishlist' && catalogStatus === 'ready' && (
          <div className="pt-24 px-gutter-mobile max-w-2xl mx-auto pb-24">
            <div className="flex items-center justify-between mb-4">
              <h1 className="font-headline-sm text-xl font-bold text-on-surface">Tus Deseos</h1>
              <span className="text-xs text-on-surface-variant font-medium">
                {wishlist.length} {wishlist.length === 1 ? 'prenda guardada' : 'prendas guardadas'}
              </span>
            </div>

            {wishlist.length === 0 ? (
              <div className="text-center py-16 bg-surface-container-low/70 rounded-xl p-8 border border-outline-variant/30">
                <span className="material-symbols-outlined text-4xl text-outline mb-2">favorite_border</span>
                <p className="font-headline-sm text-base text-on-surface font-semibold">No tienes prendas guardadas</p>
                <p className="font-body-sm text-xs text-on-surface-variant mt-1">
                  Guarda tus piezas favoritas tocando el ícono de corazón.
                </p>
                <button
                  onClick={() => {
                    setActiveTab('catalogo');
                    setView('catalog');
                  }}
                  className="mt-4 px-4 py-2 rounded-full bg-primary text-on-primary font-label-md text-xs cursor-pointer"
                >
                  Explorar Catálogo
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {products
                  .filter((p) => wishlist.includes(p.id))
                  .map((product) => (
                    <article
                      key={product.id}
                      onClick={() => handleProductSelect(product)}
                      className="flex flex-col rounded-lg bg-surface-container-lowest p-2.5 shadow-sm border border-outline-variant/30 cursor-pointer"
                    >
                      <div className="relative aspect-[4/5] rounded-DEFAULT overflow-hidden bg-surface-container mb-2">
                        <img src={product.images[0]} alt="" className="w-full h-full object-cover" />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleWishlist(product.id);
                          }}
                          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-surface-container-lowest/80 flex items-center justify-center text-secondary"
                        >
                          <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                            favorite
                          </span>
                        </button>
                      </div>
                      <h3 className="font-headline-sm text-xs font-semibold truncate">{product.name}</h3>
                      <span className="font-bold text-xs text-primary mt-0.5">
                        ${product.priceMxn.toLocaleString('es-MX')} MXN
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddToCart(product);
                        }}
                        className="mt-2 w-full py-1.5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-semibold"
                      >
                        Añadir a Bolsa
                      </button>
                    </article>
                  ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom Navigation Dock (Visible on primary tabs) */}
      {view !== 'detail' && view !== 'checkout' && view !== 'confirmation' && (
        <BottomNav
          activeTab={activeTab}
          onTabChange={handleTabChange}
          wishlistCount={wishlist.length}
        />
      )}

      {/* Admin Panel Modal */}
      {isAdminOpen && (
        <AdminPanel
          onClose={() => {
            setIsAdminOpen(false);
            setCatalogAttempt(attempt => attempt + 1);
          }}
        />
      )}

      {/* DAP Regulatory Modal */}
      <DapModal isOpen={isDapOpen} onClose={() => setIsDapOpen(false)} />

      {/* Global Tactile Toast Notification */}
      <div
        className={`fixed bottom-20 left-1/2 -translate-x-1/2 bg-inverse-surface/90 text-inverse-on-surface backdrop-blur-xl px-4 py-2.5 rounded-full font-label-md text-xs shadow-2xl flex items-center gap-2 transition-all duration-300 z-50 pointer-events-none ${
          toastMessage ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-4 scale-95'
        }`}
      >
        <span className="material-symbols-outlined text-[18px] text-primary-container">shopping_bag</span>
        <span>{toastMessage}</span>
      </div>
    </div>
  );
}
