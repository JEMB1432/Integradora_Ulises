import { useEffect, useRef, useState } from 'react';
import type { AppView } from '../../app/useStorefrontNavigation';
import { addBuyerCartItem, BuyerError, loadBuyer, loadBuyerCart, updateBuyerCartItem, updateBuyerProfile,
  type BuyerAccount } from '../../data/buyerApi';
import { loadVariants } from '../../data/catalogApi';
import type { CartItem, Product } from '../../types';

export function useBuyerCart({ view, resetDraft, showToast, retryCatalog }: {
  view: AppView;
  resetDraft: () => void;
  showToast: (message: string) => void;
  retryCatalog: () => void;
}) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartStatus, setCartStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [cartUpdating, setCartUpdating] = useState(false);
  const [account, setAccount] = useState<BuyerAccount | null>(null);
  const [accountStatus, setAccountStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [accountAttempt, setAccountAttempt] = useState(0);
  const accountId = useRef<number | null>(null);
  const [showBuyerSignIn, setShowBuyerSignIn] = useState(false);
  const afterSignIn = useRef<((account: BuyerAccount) => void) | undefined>(undefined);
  const cartRevision = useRef(0);
  const cartBusy = useRef(false);
  const accountEpoch = useRef(0);
  const savingProfileFor = useRef<number | null>(null);

  const applyAccount = (buyer: BuyerAccount | null) => {
    if (accountId.current !== (buyer?.id ?? null)) {
      cartRevision.current++;
      setCart([]);
      setCartStatus('loading');
      accountEpoch.current++;
      cartBusy.current = false;
      setCartUpdating(false);
      resetDraft();
    }
    accountId.current = buyer?.id ?? null;
    setAccount(buyer);
    setAccountStatus('ready');
  };

  const requestBuyerSignIn = (resume?: (buyer: BuyerAccount) => void) => {
    afterSignIn.current = resume;
    setShowBuyerSignIn(true);
  };

  const refreshCart = async (buyer: number) => {
    const revision = ++cartRevision.current;
    setCartStatus('loading');
    try {
      const items = await loadBuyerCart();
      if (accountId.current !== buyer || revision !== cartRevision.current) return;
      setCart(items);
      setCartStatus('ready');
    } catch (failure) {
      if (accountId.current !== buyer || revision !== cartRevision.current) return;
      if (failure instanceof BuyerError && failure.status === 401) applyAccount(null);
      else setCartStatus('error');
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const epoch = accountEpoch.current;
    setAccountStatus('loading');
    loadBuyer(controller.signal).then(buyer => {
      if (!controller.signal.aborted && epoch === accountEpoch.current) applyAccount(buyer);
    }).catch(failure => {
      if (controller.signal.aborted || epoch !== accountEpoch.current) return;
      if (failure instanceof BuyerError && failure.status === 401) applyAccount(null);
      else setAccountStatus('error');
    });
    return () => controller.abort();
  }, [accountAttempt]);

  useEffect(() => {
    if (account && !cartBusy.current) void refreshCart(account.id);
  }, [account?.id, view]);


  const writeCart = async (buyer: BuyerAccount, write: () => Promise<CartItem[] | null>, success?: string) => {
    if (cartBusy.current || accountId.current !== buyer.id) return false;
    const epoch = accountEpoch.current;
    cartBusy.current = true;
    setCartUpdating(true);
    cartRevision.current++;
    try {
      const items = await write();
      if (!items || epoch !== accountEpoch.current) return false;
      cartRevision.current++;
      setCart(items);
      setCartStatus('ready');
      if (success) showToast(success);
      return true;
    } catch (failure) {
      if (epoch === accountEpoch.current) {
        if (failure instanceof BuyerError && failure.status === 401) {
          applyAccount(null);
          requestBuyerSignIn();
        } else void refreshCart(buyer.id);
        showToast(failure instanceof Error ? failure.message : 'No se pudo actualizar tu cesta.');
      }
      return false;
    } finally {
      if (epoch === accountEpoch.current) {
        cartBusy.current = false;
        setCartUpdating(false);
      }
    }
  };


  const handleAddToCart = (product: Product, size: string, color: string, onAdded: () => void) => {
    async function add(buyer: BuyerAccount) {
      const added = await writeCart(buyer, async () => {
        const epoch = accountEpoch.current;
        const variants = await loadVariants(product.id);
        if (epoch !== accountEpoch.current) return null;
        const variant = variants.find(candidate =>
          candidate.stock > 0 && (!size || candidate.size === size) && (!color || candidate.color === color));
        if (!variant) {
          retryCatalog();
          throw new Error('La talla y el color seleccionados están agotados.');
        }
        return addBuyerCartItem(variant.sku);
      }, size && color ? `${product.name} · ${size} · ${color} se añadió a tu cesta.` : `${product.name} se añadió a tu cesta.`);
      if (added) onAdded();
    }
    if (account) void add(account);
    else requestBuyerSignIn(buyer => void add(buyer));
  };

  const handleUpdateCartQty = (sku: string, quantity: number) => {
    if (account) void writeCart(account, () => updateBuyerCartItem(sku, Math.max(0, quantity)));
  };


  function closeSignIn() {
    afterSignIn.current = undefined;
    setShowBuyerSignIn(false);
  }

  function completeSignIn(buyer: BuyerAccount) {
    applyAccount(buyer);
    const resume = afterSignIn.current;
    closeSignIn();
    resume?.(buyer);
  }

  function refreshCurrentCart() {
    if (accountId.current !== null && !cartBusy.current) void refreshCart(accountId.current);
  }

  async function saveProfile(name: string) {
    const epoch = accountEpoch.current;
    if (savingProfileFor.current === epoch) throw new Error('Espera a que termine el guardado anterior.');
    savingProfileFor.current = epoch;
    try {
      const profile = await updateBuyerProfile(name);
      if (epoch !== accountEpoch.current || profile.id !== accountId.current) return;
      setAccount(current => current?.id === profile.id ? { ...current, name: profile.name } : current);
      return profile;
    } catch (failure) {
      if (epoch === accountEpoch.current && failure instanceof BuyerError && failure.status === 401) {
        applyAccount(null);
        showToast('Tu sesión venció. Inicia sesión para continuar.');
      }
      throw failure;
    } finally {
      if (savingProfileFor.current === epoch) savingProfileFor.current = null;
    }
  }

  const retryAccount = () => setAccountAttempt(attempt => attempt + 1);
  return { account, accountStatus, retryAccount, saveProfile, applyAccount, requestBuyerSignIn, showBuyerSignIn, closeSignIn, completeSignIn,
    cart, cartStatus, cartUpdating, refreshCurrentCart, addToCart: handleAddToCart, handleUpdateCartQty };
}
