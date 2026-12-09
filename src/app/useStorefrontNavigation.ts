import { useEffect, useRef, useState } from 'react';
import type { NavTab } from './BottomNav';

const tabViews = {
  descubrir: 'home', catalogo: 'catalog', deseos: 'wishlist', rastreo: 'tracking', compras: 'purchases', cuenta: 'account',
} as const;
export type AppView = typeof tabViews[NavTab] | 'detail' | 'checkout' | 'confirmation';

export function useStorefrontNavigation(initialView: () => AppView) {
  const [view, setView] = useState(initialView);
  const [catalogCategory, setCatalogCategory] = useState('all');
  const [catalogVisit, setCatalogVisit] = useState(0);
  const detailOrigin = useRef<AppView>('home');
  const checkoutOrigin = useRef<AppView>('catalog');
  const main = useRef<HTMLElement>(null);
  const returnPoint = useRef<{ scroll: number; control: HTMLElement | null }>(null);
  const pendingRestore = useRef(false);
  const focusSearch = useRef(false);
  const activeTab = (Object.keys(tabViews) as NavTab[]).find(tab => tabViews[tab] === view);

  useEffect(() => {
    if (focusSearch.current && view === 'catalog') {
      focusSearch.current = false;
      document.getElementById('catalog-search')?.focus();
    } else if (pendingRestore.current) {
      pendingRestore.current = false;
      window.scrollTo({ top: returnPoint.current?.scroll ?? 0 });
      const control = returnPoint.current?.control;
      if (control?.isConnected) control.focus({ preventScroll: true });
      else main.current?.focus({ preventScroll: true });
    } else {
      window.scrollTo({ top: 0 });
      if (view !== 'home' || returnPoint.current) main.current?.focus({ preventScroll: true });
    }
  }, [view, catalogVisit]);

  function showCatalog(category = 'all') {
    setCatalogCategory(category);
    setCatalogVisit(visit => visit + 1);
    setView('catalog');
  }

  function showTab(tab: NavTab) {
    if (tab === 'catalogo') showCatalog();
    else setView(tabViews[tab]);
  }

  function searchCatalog() {
    if (view === 'catalog') {
      window.scrollTo({ top: 0 });
      document.getElementById('catalog-search')?.focus({ preventScroll: true });
    } else {
      focusSearch.current = true;
      showCatalog();
    }
  }

  function showDetail() {
    detailOrigin.current = view;
    returnPoint.current = { scroll: window.scrollY, control: document.activeElement instanceof HTMLElement ? document.activeElement : null };
    setView('detail');
  }

  function leaveDetail() {
    pendingRestore.current = true;
    setView(detailOrigin.current);
  }

  return { view, setView, activeTab, showTab, showCatalog, searchCatalog, catalogCategory, catalogVisit,
    main, detailOrigin, checkoutOrigin, showDetail, leaveDetail };
}

