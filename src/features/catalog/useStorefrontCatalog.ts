import { useEffect, useState } from 'react';
import type { AppView } from '../../app/useStorefrontNavigation';
import { loadProducts, loadProduct, loadReviews, loadVariants } from '../../data/catalogApi';
import type { Product, ProductVariant, Review } from '../../types';

export function useStorefrontCatalog(view: AppView) {
  const browsing = view === 'home' || view === 'catalog' || view === 'wishlist' || view === 'detail';
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ product: Product; variants: ProductVariant[]; reviews: Review[] } | null>(null);
  const [detailError, setDetailError] = useState('');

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


  function selectProduct(product: Product) {
    setSelectedId(product.id);
    setDetail(null);
    setDetailError('');
  }

  const retryCatalog = () => setCatalogAttempt(attempt => attempt + 1);
  return { products, catalogStatus, detail, detailError, selectedId, selectProduct, retryCatalog };
}
