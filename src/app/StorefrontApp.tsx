/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import type { Product } from '../types';
import { submitReview, type ReviewSubmission } from '../data/catalogApi';
import { SupportedCurrency } from '../utils/pricing';
import { Header } from './Header';
import { BottomNav } from './BottomNav';
import { useColorTheme } from './useColorTheme';
import { useStorefrontNavigation } from './useStorefrontNavigation';
import { WishlistScreen } from '../features/wishlist/WishlistScreen';
import { CatalogVariantPicker } from '../features/catalog/CatalogVariantPicker';
import { HomeScreen } from '../features/storefront/HomeScreen';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import { ProductDetailScreen } from '../features/product/ProductDetailScreen';
import { CheckoutScreen, type CheckoutDraft } from '../features/checkout/CheckoutScreen';
import { OrderConfirmationScreen } from '../features/payment/OrderConfirmationScreen';
import { OrderTrackingScreen } from '../features/tracking/OrderTrackingScreen';
import { AdminPanel } from '../features/admin/AdminPanel';
import { DapModal } from '../features/checkout/DapModal';
import { BuyerSignIn } from '../features/buyer/BuyerSignIn';
import { AccountScreen } from '../features/buyer/AccountScreen';
import { PurchasesScreen } from '../features/buyer/PurchasesScreen';
import { logoutBuyer } from '../data/buyerApi';
import { adminSession } from '../data/orderApi';
import { useBuyerCart } from '../features/cart/useBuyerCart';
import { initialStorefrontView, useStorefrontPayment } from '../features/payment/useStorefrontPayment';
import { useStorefrontCatalog } from '../features/catalog/useStorefrontCatalog';

const adminPath = '/administracion';

export default function StorefrontApp() {
  const { isDark, toggleTheme } = useColorTheme();
  const { view, setView, activeTab, showTab: handleTabChange, showCatalog, searchCatalog,
    catalogCategory, catalogVisit, main, detailOrigin, checkoutOrigin, showDetail, leaveDetail } =
    useStorefrontNavigation(initialStorefrontView);
  const [currentCurrency, setCurrentCurrency] = useState<SupportedCurrency>('MXN');

  // Wishlist State
  const [wishlist, setWishlist] = useState<string[]>(['hoodie-niebla-bogotana']);

  // Modals
  const [isAdminOpen, setIsAdminOpen] = useState(() => window.location.pathname.replace(/\/$/, '') === adminPath);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [checkingAdminSession, setCheckingAdminSession] = useState(true);
  const [isDapOpen, setIsDapOpen] = useState(false);
  const [productToAdd, setProductToAdd] = useState<{ product: Product; initialSize?: string } | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  useEffect(() => {
    const controller = new AbortController();
    adminSession(controller.signal).then(({ email }) => {
      if (!controller.signal.aborted) setAdminEmail(email);
    }).catch(() => {
      if (!controller.signal.aborted) setAdminEmail(null);
    }).finally(() => {
      if (!controller.signal.aborted) setCheckingAdminSession(false);
    });
    return () => controller.abort();
  }, []);

  const [checkoutDraft, setCheckoutDraft] = useState<CheckoutDraft>({});
  const clearDraft = () => setCheckoutDraft({});
  const { products, catalogStatus, detail, detailError, selectedId, selectProduct, retryCatalog } = useStorefrontCatalog(view);
  const { account, accountStatus, retryAccount, saveProfile, applyAccount, requestBuyerSignIn, showBuyerSignIn, closeSignIn, completeSignIn,
    cart, cartStatus, cartUpdating, refreshCurrentCart, addToCart, handleUpdateCartQty } =
    useBuyerCart({ view, resetDraft: clearDraft, showToast, retryCatalog });
  const { lastCompletedOrder, paymentMessage, paymentUnderReview, openingPayment, continuePayment,
    handleOrderComplete, resetPayment, retryStatus } = useStorefrontPayment({
    view, setView, afterPaid: refreshCurrentCart, showToast, clearDraft,
  });

  const openCheckout = () => {
    if (view !== 'checkout' && view !== 'confirmation') checkoutOrigin.current = view;
    clearTimeout(toastTimer.current);
    setToastMessage(null);
    setView('checkout');
  };

  function handleAddToCart(product: Product, size: string, color: string, goToCheckout = false) {
    addToCart(product, size, color, () => { if (goToCheckout) openCheckout(); });
  }

  const openCart = () => {
    if (account) openCheckout();
    else requestBuyerSignIn(openCheckout);
  };

  async function signOut() {
    await logoutBuyer();
    resetPayment();
    applyAccount(null);
    if (view === 'account' && !adminEmail) handleTabChange('descubrir');
    showToast('Sesión cerrada.');
  }

  function openAccount() {
    const showAccount = () => handleTabChange('cuenta');
    if (account || adminEmail) showAccount();
    else requestBuyerSignIn(showAccount);
  }

  function closeAdmin() {
    setIsAdminOpen(false);
    if (window.location.pathname.replace(/\/$/, '') === adminPath) {
      const url = new URL(window.location.href);
      url.pathname = '/';
      window.history.replaceState(window.history.state, '', url);
    }
    retryCatalog();
  }

  useEffect(() => {
    if (view === 'account') main.current?.focus({ preventScroll: true });
  }, [view, account?.id, main]);
  function handleToggleWishlist(productId: string) {
    const saved = wishlist.includes(productId);
    setWishlist(saved ? wishlist.filter(id => id !== productId) : [...wishlist, productId]);
    showToast(saved ? 'Eliminado de tus favoritos' : 'Guardado en tus favoritos');
  }
  const handleProductSelect = (product: Product) => {
    selectProduct(product);
    showDetail();
  };

  const handleAddReview = async (review: ReviewSubmission) => {
    if (selectedId) await submitReview(selectedId, review);
  };
  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const hasNavigation = view !== 'detail' && view !== 'checkout' && view !== 'confirmation';
  const keepOrigin = view === 'detail' || (view === 'checkout' && checkoutOrigin.current === 'detail');
  const cardActions = {
    currentCurrency, wishlist, onSelectProduct: handleProductSelect,
    onToggleWishlist: handleToggleWishlist,
    onChooseVariant: (product: Product, initialSize?: string) => setProductToAdd({ product, initialSize }),
  };

  return (
    <div className={`min-h-screen bg-surface text-on-surface flex flex-col ${hasNavigation ? 'storefront-has-nav' : ''}`}>
      <a href="#contenido" className="skip-link store-button store-button-primary">Saltar al contenido</a>
      {hasNavigation && (
        <Header editorial={view === 'home'} darkMode={isDark} onToggleTheme={toggleTheme}
          currentCurrency={currentCurrency} onCurrencyChange={setCurrentCurrency}
          cartCount={totalCartCount} onCartClick={openCart} onSearchClick={searchCatalog}
          onAccountClick={openAccount} accountSignedIn={!!(account || adminEmail)}
          accountLoading={!(account || adminEmail) && (accountStatus === 'loading' || checkingAdminSession)}
          activeTab={activeTab} onTabChange={handleTabChange} />
      )}

      <main id="contenido" ref={main} tabIndex={-1} className="flex-1 w-full min-w-0">
        {(view === 'home' || (keepOrigin && detailOrigin.current === 'home')) && (
          <div hidden={view !== 'home'}>
            <HomeScreen products={products} catalogStatus={catalogStatus} onRetryCatalog={retryCatalog}
              {...cardActions} onExploreCatalog={showCatalog} onOpenDapInfo={() => setIsDapOpen(true)}
              onTrackOrderClick={() => handleTabChange('rastreo')} />
          </div>
        )}

        {(view === 'catalog' || (keepOrigin && detailOrigin.current === 'catalog')) && (
          <div hidden={view !== 'catalog'}>
            <CatalogScreen key={catalogVisit} products={products} catalogStatus={catalogStatus}
              onRetryCatalog={retryCatalog} initialCategory={catalogCategory} {...cardActions}
              onTrackOrderClick={() => handleTabChange('rastreo')} onOpenDapInfo={() => setIsDapOpen(true)} />
          </div>
        )}
        {view === 'detail' && !detail && (
          <div className="store-container store-section text-center" role="status">
            <p>{detailError || 'Cargando producto…'}</p>
            {detailError && <button className="store-text-button mx-3" type="button" onClick={retryCatalog}>Reintentar</button>}
            <button className="text-primary underline" onClick={leaveDetail}>Volver a la tienda</button>
          </div>
        )}
        {view === 'detail' && detail && (
          <ProductDetailScreen
            key={detail.product.id}
            product={detail.product}
            variants={detail.variants}
            currentCurrency={currentCurrency}
            onBack={leaveDetail}
            onAddToCart={handleAddToCart}
            onInstantCheckout={(product, size, color) => handleAddToCart(product, size, color, true)}
            onToggleWishlist={handleToggleWishlist}
            isWishlisted={wishlist.includes(detail.product.id)}
            reviews={detail.reviews}
            onAddReview={handleAddReview}
          />
        )}

        {view === 'checkout' && account && (
          <CheckoutScreen
            key={account.id}
            account={account}
            cart={cart}
            cartStatus={cartStatus}
            cartUpdating={cartUpdating}
            checkoutDraft={checkoutDraft}
            setCheckoutDraft={setCheckoutDraft}
            currentCurrency={currentCurrency}
            onCurrencyChange={(c) => setCurrentCurrency(c)}
            onUpdateQuantity={handleUpdateCartQty}
            onRemoveItem={sku => handleUpdateCartQty(sku, 0)}
            onBack={() => setView(checkoutOrigin.current)}
            onBrowse={() => handleTabChange('catalogo')}
            onOrderComplete={handleOrderComplete}
            onOpenDapInfo={() => setIsDapOpen(true)}
            onCartChanged={refreshCurrentCart}
            onSignIn={() => {
              applyAccount(null);
              requestBuyerSignIn(() => setView('checkout'));
            }}
            onViewPurchases={() => handleTabChange('compras')}
            pendingPayment={lastCompletedOrder?.status === 'Pendiente de pago' && !paymentUnderReview ? {
              message: paymentMessage,
              onResume: () => setView('confirmation'),
            } : undefined}
          />
        )}
        {view === 'checkout' && !account && (
          <section className="mx-auto grid max-w-md gap-4 p-6">
            <h1 className="text-xl font-bold">Tu cesta</h1>
            <button className="font-semibold text-primary underline" onClick={openCart}>Iniciar sesión o crear cuenta</button>
            <button className="text-sm" onClick={() => handleTabChange('catalogo')}>Volver al catálogo</button>
          </section>
        )}

        {view === 'confirmation' && !lastCompletedOrder && (
          <div role="status" className="pt-24 px-gutter-mobile text-center">
            {paymentMessage || 'Consultando el estado del pago…'}
            <button className="block mx-auto mt-4 text-primary" onClick={openCart}>Volver al carrito</button>
          </div>
        )}

        {view === 'confirmation' && lastCompletedOrder && (
          <OrderConfirmationScreen
            order={lastCompletedOrder}
            paymentMessage={paymentMessage}
            paymentUnderReview={paymentUnderReview}
            openingPayment={openingPayment}
            onRetryPayment={continuePayment}
            onRefreshPayment={retryStatus}
            onReturnToCheckout={openCart}
            onTrackOrder={() => handleTabChange(account ? 'compras' : 'rastreo')}
            onContinueShopping={() => handleTabChange('descubrir')}
          />
        )}

        {view === 'tracking' && (
          <OrderTrackingScreen
            initialOrderNumber={lastCompletedOrder?.orderNumber}
            initialEmail={lastCompletedOrder?.customerEmail}
            onBack={() => handleTabChange('descubrir')}
          />
        )}
        {view === 'purchases' && (
          <PurchasesScreen key={account?.id ?? 'guest'} account={account}
            onSignIn={() => requestBuyerSignIn()}
            onSignOut={signOut}
            onAccountChange={applyAccount}
            onPayment={handleOrderComplete}
            onTrackLegacy={() => handleTabChange('rastreo')} />
        )}
        {view === 'account' && (
          <AccountScreen account={account} status={accountStatus} onRetry={retryAccount}
            onSave={saveProfile} onSignOut={signOut}
            administration={adminEmail ? { email: adminEmail, onOpen: () => setIsAdminOpen(true) } : undefined}
            onPurchases={() => handleTabChange('compras')} />
        )}

        {(view === 'wishlist' || (keepOrigin && detailOrigin.current === 'wishlist')) && (
          <div hidden={view !== 'wishlist'}>
            {catalogStatus === 'ready' || products.length > 0 ? (
              <WishlistScreen products={products} {...cardActions} onExplore={() => showCatalog()} />
            ) : (
              <div className="store-container store-section">
                {catalogStatus === 'loading' ? <p role="status">Cargando tus favoritos…</p> : <>
                  <p role="alert">No pudimos cargar tus favoritos.</p>
                  <button type="button" className="store-text-button" onClick={retryCatalog}>Reintentar</button>
                </>}
              </div>
            )}
          </div>
        )}
      </main>

      {hasNavigation && (
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange} />
      )}

      {productToAdd && (
        <CatalogVariantPicker {...productToAdd} onClose={() => setProductToAdd(null)} onAdd={handleAddToCart} />
      )}
      {/* Admin Panel Modal */}
      {showBuyerSignIn && (
        <BuyerSignIn onClose={closeSignIn} onSignedIn={completeSignIn} />
      )}
      {isAdminOpen && (
        <AdminPanel
          session={adminEmail} checkingSession={checkingAdminSession} onClose={closeAdmin}
          onSessionChange={(email, action) => {
            setAdminEmail(email);
            if (action !== 'expired') {
              resetPayment();
              applyAccount(null);
              retryAccount();
            }
          }}
        />
      )}

      {/* DAP Regulatory Modal */}
      {isDapOpen && <DapModal onClose={() => setIsDapOpen(false)} />}

      {/* Global Tactile Toast Notification */}
      <div
        role="status"
        className={`fixed bottom-20 inset-x-4 mx-auto w-fit max-w-sm bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-lg font-label-md text-xs shadow-lg flex items-center gap-2 transition-all duration-300 z-50 pointer-events-none ${
          toastMessage ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-4 scale-95'
        }`}
      >
        <ShoppingBag className="size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{toastMessage}</span>
      </div>
    </div>
  );
}




