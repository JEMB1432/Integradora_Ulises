import React, { useState, useMemo, useEffect } from 'react';
import { ArrowRight, Info, PackageOpen, Search, SlidersHorizontal } from 'lucide-react';
import { Product } from '../../types';
import { loadCategories, type CatalogCategory } from '../../data/catalogApi';
import { SupportedCurrency } from '../../utils/pricing';
import { ProductCard, type ProductCardActions } from './ProductCard';
import { Modal, ModalCloseButton } from '../../ui/Modal';

function attributeValue(product: Product, key: string) {
  const value = key === 'composition' ? product.composition : product.attributes?.[key];
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
}

interface CatalogScreenProps {
  products: Product[];
  currentCurrency: SupportedCurrency;
  onSelectProduct: (product: Product) => void;
  onChooseVariant: ProductCardActions['onChooseVariant'];
  catalogStatus: 'loading' | 'ready' | 'error';
  onRetryCatalog: () => void;
  onToggleWishlist: (productId: string) => void;
  wishlist: string[];
  initialCategory?: string;
  onTrackOrderClick: () => void;
  onOpenDapInfo: () => void;
}

export const CatalogScreen: React.FC<CatalogScreenProps> = ({
  products,
  currentCurrency,
  onSelectProduct,
  onChooseVariant,
  catalogStatus,
  onRetryCatalog,
  onToggleWishlist,
  wishlist,
  initialCategory = 'all',
  onTrackOrderClick,
  onOpenDapInfo,
}) => {
  const [schemas, setSchemas] = useState<CatalogCategory[]>([]);
  const [attributes, setAttributes] = useState<Record<string, string>>({});
  useEffect(() => {
    const controller = new AbortController();
    loadCategories(controller.signal).then(setSchemas).catch(() => {});
    return () => controller.abort();
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const categories = new Map(products.map(product => [product.category, product.categoryLabel]));
  const categoryProducts = products.filter(product => product.active && (category === 'all' || product.category === category));
  const filters = category === 'all' ? { composition: 'Composición' }
    : schemas.find(schema => schema.id === category)?.filters ?? {};
  const sizes = new Set(products
    .filter(product => category === 'all' || product.category === category)
    .flatMap(product => product.sizes.filter(size => size.stock > 0).map(size => size.size)));
  const [selectedSizeFilter, setSelectedSizeFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'price-asc' | 'price-desc'>('recent');
  const activeFilterCount = Object.values(attributes).filter(Boolean).length + Number(selectedSizeFilter !== 'all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const closeFilters = () => setFiltersOpen(false);

  // Filter products based on search, category, sizes, and materials
  const filteredProducts = useMemo(() => {
    return products.filter((item) => {
      if (!item.active || (category !== 'all' && item.category !== category)) return false;

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const matchesName = item.name.toLowerCase().includes(query);
        const matchesCat = item.categoryLabel.toLowerCase().includes(query);
        const matchesDesc = item.description.toLowerCase().includes(query);
        const matchesComp = item.composition.toLowerCase().includes(query);
        const matchesAttribute = Object.values(item.attributes ?? {}).some((value) =>
          (typeof value === 'string' || typeof value === 'number') && String(value).toLowerCase().includes(query));
        if (!matchesName && !matchesCat && !matchesDesc && !matchesComp && !matchesAttribute) return false;
      }

      // Size filter
      if (selectedSizeFilter !== 'all') {
        const hasSize = item.sizes.some((s) => s.size === selectedSizeFilter && s.stock > 0);
        if (!hasSize) return false;
      }

      return Object.entries(attributes).every(([key, expected]) =>
        !expected || attributeValue(item, key) === expected);
    }).sort((a, b) => {
      if (sortBy === 'price-asc') return a.priceMxn - b.priceMxn;
      if (sortBy === 'price-desc') return b.priceMxn - a.priceMxn;
      return 0; // recent/default
    });
  }, [products, category, searchQuery, selectedSizeFilter, attributes, sortBy]);

  const resetFilters = () => {
    setAttributes({});
    setSelectedSizeFilter('all');
    setSortBy('recent');
    setSearchQuery('');
    closeFilters();
  };

  return (
    <div className="flex w-full flex-col">
      <section aria-labelledby="catalog-title" className="store-container flex flex-col gap-4 pt-7 sm:pt-10">
        <div className="store-section-heading !mb-0">
          <h1 id="catalog-title" className="min-w-0 break-words">
            {categories.get(category) ?? 'Catálogo'}
          </h1>
          <p className="text-sm tabular-nums text-on-surface-variant" role="status">
            {filteredProducts.length === 1 ? '1 prenda' : `${filteredProducts.length} prendas`}
          </p>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,11rem)_minmax(0,10rem)_auto]">
          <div className="relative col-span-3 min-w-0 md:col-span-1">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-on-surface-variant" />
            <input
              id="catalog-search"
              aria-label="Buscar productos"
              value={searchQuery}
              onChange={event => setSearchQuery(event.target.value)}
              className="min-h-11 w-full rounded-lg border border-outline bg-surface-container-lowest py-2 pl-10 pr-3 text-base text-on-surface placeholder:text-on-surface-variant focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]"
              placeholder="Buscar prendas"
              type="search"
            />
          </div>
          {categories.size > 0 && (
            <select
              aria-label="Categoría"
              value={category}
              onChange={event => {
                setCategory(event.target.value);
                setAttributes({});
                setSelectedSizeFilter('all');
              }}
              className="store-select min-h-11 w-full min-w-0 rounded-lg border border-outline bg-surface-container-lowest px-2 text-xs text-on-surface focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] sm:px-3 sm:text-sm"
            >
              <option value="all">Categorías</option>
              {Array.from(categories, ([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          )}
          <select
            aria-label="Ordenar productos"
            value={sortBy}
            onChange={event => setSortBy(event.target.value as typeof sortBy)}
            className="store-select min-h-11 w-full min-w-0 rounded-lg border border-outline bg-surface-container-lowest px-2 text-xs text-on-surface focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] sm:px-3 sm:text-sm"
          >
            <option value="recent">Recientes</option>
            <option value="price-asc">Menor precio</option>
            <option value="price-desc">Mayor precio</option>
          </select>
          <button type="button" aria-haspopup="dialog" onClick={() => setFiltersOpen(true)}
            className="flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-outline bg-surface-container-lowest px-2 text-xs font-semibold text-on-surface hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] sm:px-3 sm:text-sm">
            <SlidersHorizontal className="size-4 shrink-0" aria-hidden="true" />
            Filtrar
            {activeFilterCount > 0 && <span className="tabular-nums text-on-surface-variant">({activeFilterCount})</span>}
          </button>
        </div>
      </section>

      <section aria-label="Prendas" className="store-container pt-5">
        {catalogStatus === 'error' ? (
          <div className="store-empty"><p role="alert">No pudimos cargar el catálogo.</p>
            <button type="button" className="store-text-button" onClick={onRetryCatalog}>Reintentar</button>
          </div>
        ) : catalogStatus === 'loading' && products.length === 0 ? (
          <p className="store-empty" role="status">Cargando catálogo…</p>
        ) : filteredProducts.length === 0 ? (
          <div className="grid justify-items-center gap-2 rounded-[1rem] border border-outline-variant bg-surface-container-low px-4 py-10 text-center sm:py-14">
            <PackageOpen aria-hidden="true" className="size-8 text-primary" />
            <h2 className="font-headline-sm text-on-surface">No encontramos piezas con este filtro</h2>
            <p className="text-sm text-on-surface-variant">Prueba limpiando tu búsqueda o cambiando de categoría.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]"
            >
              Restablecer filtros
            </button>
          </div>
        ) : (
          <ul className="product-grid">
            {filteredProducts.map(product => <li key={product.id}>
              <ProductCard product={product} currentCurrency={currentCurrency} wishlist={wishlist}
                onSelectProduct={onSelectProduct} onToggleWishlist={onToggleWishlist} onChooseVariant={onChooseVariant} />
            </li>)}
          </ul>
        )}
      </section>

      {filtersOpen && <Modal labelledBy="catalog-filter-title" onClose={closeFilters}
        className="store-filter-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-xl bg-surface-container-lowest text-on-surface shadow-lifted">
          <div className="flex flex-col gap-space-md p-4 sm:p-5">
            <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
              <div className="flex flex-col">
                <h2 id="catalog-filter-title" className="font-headline-sm text-base text-on-surface font-semibold">Filtrar catálogo</h2>
              </div>
              <ModalCloseButton label="Cerrar filtros" />
            </div>

            {/* Filter: Tallas */}
            <div className="flex flex-col gap-2">
              <span className="font-label-md text-xs text-on-surface uppercase tracking-wider font-semibold">
                Tallas Disponibles
              </span>
              <div className="grid grid-cols-4 gap-2 min-[400px]:grid-cols-5">
                {['all', ...sizes].map((sz) => {
                  const isSelected = selectedSizeFilter === sz;
                  return (
                    <button
                      key={sz}
                      onClick={() => setSelectedSizeFilter(sz)}
                      aria-pressed={isSelected}
                      className={`min-h-11 min-w-0 break-words rounded-lg px-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] ${
                        isSelected
                          ? 'bg-primary-container text-on-primary-container ring-1 ring-primary'
                          : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                      }`}
                      type="button"
                    >
                      {sz === 'all' ? 'Todas' : sz}
                    </button>
                  );
                })}
              </div>
            </div>

            {Object.entries(filters).sort((left, right) => left[1].localeCompare(right[1])).map(([key, label]) => {
              const values = Array.from(new Set(categoryProducts.map(product => attributeValue(product, key)).filter(Boolean))).sort();
              if (!values.length) return null;
              return <label key={key} className="grid min-w-0 gap-1 text-xs font-semibold">{label}
                <select className="store-select w-full min-w-0 rounded-lg bg-surface-container p-2 text-base" value={attributes[key] ?? ''}
                  onChange={event => setAttributes({ ...attributes, [key]: event.target.value })}>
                  <option value="">Todos</option>
                  {values.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>;
            })}
            <div className="grid gap-2">
              <p className="text-xs font-semibold">Búsquedas sugeridas</p>
              <div className="flex flex-wrap gap-2">
                {['Boxy Cut', 'Algodón Pima', 'Teñido Mineral', 'Lino'].map(trend => (
                  <button key={trend} type="button" className="min-h-11 rounded-lg bg-surface-container px-3 text-xs font-semibold text-on-surface focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]"
                    onClick={() => { setSearchQuery(trend); closeFilters(); }}>
                    {trend}
                  </button>
                ))}
              </div>
            </div>
            {/* Bottom Sheet CTA Bar */}
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={resetFilters}
                className="store-button"
                type="button"
              >
                Limpiar
              </button>
              <button
                onClick={closeFilters}
                className="store-button store-button-primary flex-1"
                type="button"
              >
                Ver {filteredProducts.length} Resultados
              </button>
            </div>
          </div>
      </Modal>}

{/* Footer */}
      <footer className="mt-8 border-t border-outline-variant bg-surface-container-low text-on-surface-variant sm:mt-12">
        <div className="store-container grid gap-5 py-6 sm:grid-cols-2">
          <div className="grid content-start gap-1">
            <h2 className="font-headline-sm font-bold text-on-surface">Diseño Exclusivo Latinoamericano</h2>
            <p className="max-w-prose text-sm">
              Prendas de autor concebidas en talleres independientes y producidas éticamente con trazabilidad justa.
            </p>
          </div>
          <div className="flex flex-col gap-space-xs font-label-md text-xs">
            <button
              onClick={onTrackOrderClick}
              className="flex items-center justify-between min-h-11 hover:text-primary transition-colors text-left"
            >
              <span>Rastrear un pedido por número</span>
              <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </button>
            <button
              onClick={onOpenDapInfo}
              className="flex items-center justify-between min-h-11 hover:text-primary transition-colors text-left"
            >
              <span>Impuestos y aranceles (Modelo DAP)</span>
              <Info aria-hidden="true" className="size-4 shrink-0" />
            </button>
          </div>
          <p className="text-xs text-on-surface-variant sm:col-span-2">
            © 2026 AURA LATAM. Todos los derechos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
};



