import React, { useState, useMemo, useEffect } from 'react';
import { Product } from '../types';
import { loadCategories, type CatalogCategory } from '../data/catalogApi';
import { SupportedCurrency, formatCurrencyDisplay, convertMxnToLocal } from '../utils/pricing';

function attributeValue(product: Product, key: string) {
  const value = key === 'composition' ? product.composition : product.attributes?.[key];
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
}

interface CatalogScreenProps {
  products: Product[];
  currentCurrency: SupportedCurrency;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size?: string, color?: string) => void;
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
  onAddToCart,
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
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);

  // Filter products based on search, category, sizes, and materials
  const filteredProducts = useMemo(() => {
    return products.filter((item) => {
      if (!item.active || (category !== 'all' && item.category !== category)) return false;

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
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
    setIsFilterSheetOpen(false);
  };

  return (
    <div className="flex flex-col w-full relative pb-16">
      {/* Ambient Prismatic Light Blobs */}
      <div className="absolute -top-12 left-1/4 w-72 h-72 bg-primary-container/20 rounded-full blur-[100px] pointer-events-none -z-10" />
      <div className="absolute top-80 -right-20 w-80 h-80 bg-tertiary-container/30 rounded-full blur-[120px] pointer-events-none -z-10" />

      {/* Editorial Top Hook & Active Collection */}
      <section className="px-gutter-mobile pt-space-xs pb-space-sm flex flex-col gap-1 max-w-2xl mx-auto w-full">
        <div className="flex items-center justify-between">
          <span className="font-label-sm uppercase tracking-widest text-primary flex items-center gap-1.5 font-bold">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            Colección SS25 • Drop 04
          </span>
          <span className="font-label-sm text-on-surface-variant bg-surface-container px-2.5 py-0.5 rounded-full">
            {filteredProducts.length} Siluetas
          </span>
        </div>
        <h1 className="font-headline-xl-mobile text-2xl font-bold text-on-surface tracking-tight">
          {categories.get(category) ?? 'Catálogo'}
        </h1>
        <p className="font-body-sm text-xs text-on-surface-variant line-clamp-1">
          Texturas fluidas, algodón pima y siluetas volumétricas inspiradas en el cono sur.
        </p>
      </section>

      {/* Translucent Dynamic Search Pill & Smart Chips */}
      <section className="px-gutter-mobile pb-space-sm flex flex-col gap-2 max-w-2xl mx-auto w-full">
        {categories.size > 0 && (
          <select
            aria-label="Categoría"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setAttributes({});
              setSelectedSizeFilter('all');
            }}
            className="self-start rounded-full bg-surface-container-lowest px-3 py-2 text-xs border border-outline-variant/30"
          >
            <option value="all">Todas las categorías</option>
            {Array.from(categories, ([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        )}
        <div className="relative w-full">
          <span className="material-symbols-outlined text-[20px] absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant">
            search
          </span>
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-11 pl-10 pr-10 bg-surface-container-lowest/85 backdrop-blur-xl rounded-full text-on-surface font-body-sm text-xs shadow-sm border border-outline-variant/30 focus:outline-none focus:border-primary/60 transition-all placeholder:text-outline"
            placeholder="Buscar corte, material o estampado..."
            type="search"
          />
          <button
            aria-label="Abrir filtros avanzados"
            onClick={() => setIsFilterSheetOpen(true)}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shadow-sm active:scale-95 transition-transform cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-[16px]">tune</span>
          </button>
        </div>

        {/* Micro Suggestion Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <span className="font-label-sm text-[11px] text-on-surface-variant shrink-0">Tendencias:</span>
          {['Boxy Cut', 'Algodón Pima', 'Teñido Mineral', 'Lino'].map((trend) => (
            <button
              key={trend}
              onClick={() => setSearchQuery(trend)}
              className="shrink-0 bg-surface-container-high/60 backdrop-blur-md px-2.5 py-1 rounded-full font-label-sm text-[11px] text-on-surface active:bg-primary-fixed border border-outline-variant/30 cursor-pointer"
              type="button"
            >
              {trend}
            </button>
          ))}
        </div>
      </section>

      {/* Sticky Liquid Glass Filter Rail */}
      <section className="sticky top-24 z-20 px-gutter-mobile py-2 bg-surface/85 backdrop-blur-2xl shadow-sm border-b border-outline-variant/20 max-w-2xl mx-auto w-full">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {/* Filter: Size Modal Trigger */}
          <button
            onClick={() => setIsFilterSheetOpen(true)}
            className="shrink-0 flex items-center gap-1 bg-surface-container-lowest/90 text-on-surface px-3 py-1.5 rounded-full font-label-md text-xs shadow-sm backdrop-blur-md border border-outline-variant/30 cursor-pointer"
            type="button"
          >
            <span>Talla</span>
            <span className="font-label-sm text-[10px] bg-primary-fixed text-on-primary-fixed px-1.5 py-0.2 rounded-full font-bold">
              {selectedSizeFilter === 'all' ? 'Todas' : selectedSizeFilter}
            </span>
            <span className="material-symbols-outlined text-[16px]">expand_more</span>
          </button>

          {/* Sort dropdown button */}
          <button
            onClick={() => setSortBy((prev) => (prev === 'recent' ? 'price-asc' : prev === 'price-asc' ? 'price-desc' : 'recent'))}
            className="shrink-0 flex items-center gap-1 bg-surface-container-lowest/90 text-on-surface px-3 py-1.5 rounded-full font-label-md text-xs shadow-sm backdrop-blur-md ml-auto border border-outline-variant/30 cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-[16px] text-primary">swap_vert</span>
            <span>
              {sortBy === 'recent' ? 'Recientes' : sortBy === 'price-asc' ? '$ Menor' : '$ Mayor'}
            </span>
          </button>
        </div>
      </section>

      {/* Floating Artisanal Statement Card */}
      <section className="px-gutter-mobile pt-space-sm pb-space-xs max-w-2xl mx-auto w-full">
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-primary-fixed/40 via-surface-container-lowest/80 to-tertiary-fixed/30 backdrop-blur-xl p-space-sm shadow-sm border border-white/60">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 shadow-sm">
              <span className="material-symbols-outlined text-[18px]">verified</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-headline-sm text-xs font-semibold text-on-surface">
                Diseño Exclusivo Latinoamericano
              </span>
              <p className="font-body-sm text-[11px] text-on-surface-variant leading-tight">
                Prendas de autor concebidas en talleres independientes y producidas éticamente con trazabilidad justa.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2-Column Product Bento Grid */}
      <section className="px-gutter-mobile pt-space-xs pb-space-lg max-w-2xl mx-auto w-full">
        {filteredProducts.length === 0 ? (
          <div className="text-center py-16 bg-surface-container-low/70 rounded-xl p-8 border border-outline-variant/30">
            <span className="material-symbols-outlined text-4xl text-outline mb-2">inventory_2</span>
            <p className="font-headline-sm text-base text-on-surface font-semibold">No encontramos piezas con este filtro</p>
            <p className="font-body-sm text-xs text-on-surface-variant mt-1">Prueba limpiando tu búsqueda o cambiando de categoría.</p>
            <button
              onClick={resetFilters}
              className="mt-4 px-4 py-2 rounded-full bg-primary text-on-primary font-label-md text-xs cursor-pointer"
            >
              Restablecer filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredProducts.map((product) => {
              const isLiked = wishlist.includes(product.id);
              const copVal = convertMxnToLocal(product.priceMxn, 'COP');

              // Visual tag for inventory
              let inventoryNote = 'Stock disponible';
              if (product.id === 'solaris-valparaiso') inventoryNote = 'Solo 2 en M';
              else if (product.id === 'hoodie-niebla-bogotana') inventoryNote = 'Stock en L, XL';
              else if (product.id === 'cargo-oaxaca-dune') inventoryNote = 'Corte Relaxed 30-34';
              else if (product.id === 'boxy-copacabana-wave') inventoryNote = 'Solo 1 en Talla S';

              return (
                <article
                  key={product.id}
                  onClick={() => onSelectProduct(product)}
                  className="flex flex-col rounded-lg bg-surface-container-lowest/90 backdrop-blur-2xl shadow-md overflow-hidden group border border-white/60 cursor-pointer hover:shadow-lg transition-all"
                >
                  <div className="relative w-full aspect-[4/5] bg-surface-container overflow-hidden">
                    <img
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      alt={product.name}
                      src={product.images[0]}
                    />

                    {/* Quick badges */}
                    {product.badge && (
                      <div className="absolute top-2 left-2 flex flex-col gap-1">
                        <span
                          className={`backdrop-blur-md font-label-sm text-[10px] px-2 py-0.5 rounded-full font-bold shadow-sm ${
                            product.badge === 'Envío Gratis'
                              ? 'bg-primary text-on-primary'
                              : product.badge === 'Últimas piezas'
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-surface-container-lowest/90 text-on-surface'
                          }`}
                        >
                          {product.badge}
                        </span>
                      </div>
                    )}

                    <button
                      aria-label="Guardar en favoritos"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWishlist(product.id);
                      }}
                      className={`absolute top-2 right-2 w-8 h-8 rounded-full bg-surface-container-lowest/80 backdrop-blur-md flex items-center justify-center shadow-sm active:scale-90 transition-transform ${
                        isLiked ? 'text-secondary' : 'text-on-surface'
                      }`}
                      type="button"
                    >
                      <span
                        className="material-symbols-outlined text-[18px]"
                        style={{ fontVariationSettings: isLiked ? "'FILL' 1" : "'FILL' 0" }}
                      >
                        {isLiked ? 'favorite' : 'favorite_border'}
                      </span>
                    </button>

                    {/* Stock Variant Indicator */}
                    <div className="absolute bottom-2 inset-x-2 bg-on-surface/85 backdrop-blur-md text-surface-container-lowest rounded-full px-2 py-1 flex items-center justify-between text-[10px] font-medium leading-none">
                      <span className="flex items-center gap-1 font-label-sm text-[10px]">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            product.id === 'boxy-copacabana-wave'
                              ? 'bg-error animate-ping'
                              : product.id === 'solaris-valparaiso'
                              ? 'bg-secondary-container'
                              : 'bg-emerald-400'
                          }`}
                        />
                        {inventoryNote}
                      </span>
                      <span className="font-label-sm text-[10px] opacity-75">
                        {product.sizes[0]?.size}-{product.sizes[product.sizes.length - 1]?.size}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 flex flex-col gap-1.5">
                    <div className="flex flex-col">
                      <span className="font-label-sm text-[11px] text-primary font-bold uppercase tracking-wider">
                        {product.brandLine}
                      </span>
                      <h2 className="font-headline-sm text-sm leading-tight font-semibold text-on-surface truncate">
                        {product.name}
                      </h2>
                      <span className="font-body-sm text-[11px] text-on-surface-variant truncate">
                        {product.composition}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className="font-headline-sm text-sm font-bold text-on-surface">
                        {formatCurrencyDisplay(product.priceMxn, currentCurrency)}
                      </span>
                      <span className="font-label-sm text-[10px] text-outline truncate">
                        ~{Math.round(copVal / 1000)}k COP
                      </span>
                    </div>

                    {/* Quick Add Dock */}
                    <div className="pt-1 flex items-center gap-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddToCart(product);
                        }}
                        className="w-full h-8 rounded-full bg-primary-container hover:bg-primary-container/90 text-on-primary-container font-label-md text-xs font-semibold flex items-center justify-center gap-1 shadow-sm active:scale-95 transition-all cursor-pointer"
                        type="button"
                      >
                        <span className="material-symbols-outlined text-[16px]">add_shopping_cart</span>
                        <span>Añadir</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Interactive Slide-Up Liquid Filter Drawer (Modal Sheet) */}
      {isFilterSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/40 backdrop-blur-sm flex items-end justify-center transition-opacity"
          onClick={() => setIsFilterSheetOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[85vh] bg-surface-container-lowest/95 backdrop-blur-3xl rounded-t-xl p-gutter-mobile flex flex-col gap-space-md shadow-2xl overflow-y-auto border-t border-white/80"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
              <div className="flex flex-col">
                <span className="font-headline-sm text-base text-on-surface font-semibold">Refinar Catálogo</span>
                <span className="font-body-sm text-xs text-on-surface-variant">Filtros técnicos de confección</span>
              </div>
              <button
                aria-label="Cerrar filtros"
                onClick={() => setIsFilterSheetOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
                type="button"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Filter: Tallas */}
            <div className="flex flex-col gap-2">
              <span className="font-label-md text-xs text-on-surface uppercase tracking-wider font-semibold">
                Tallas Disponibles
              </span>
              <div className="grid grid-cols-5 gap-2">
                {['all', ...sizes].map((sz) => {
                  const isSelected = selectedSizeFilter === sz;
                  return (
                    <button
                      key={sz}
                      onClick={() => setSelectedSizeFilter(sz)}
                      className={`h-10 rounded-lg font-label-lg text-xs transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-primary-container text-on-primary-container font-bold shadow-sm'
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
              return <label key={key} className="grid gap-1 text-xs font-semibold">{label}
                <select className="rounded-lg bg-surface-container p-2" value={attributes[key] ?? ''}
                  onChange={event => setAttributes({ ...attributes, [key]: event.target.value })}>
                  <option value="">Todos</option>
                  {values.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>;
            })}
            {/* Bottom Sheet CTA Bar */}
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={resetFilters}
                className="w-1/3 h-11 rounded-full bg-surface-container text-on-surface font-label-lg text-xs font-semibold active:scale-95 hover:bg-surface-container-high transition-colors cursor-pointer"
                type="button"
              >
                Limpiar
              </button>
              <button
                onClick={() => setIsFilterSheetOpen(false)}
                className="w-2/3 h-11 rounded-full bg-primary-container text-on-primary-container font-label-lg text-xs font-bold shadow-md active:scale-95 transition-all cursor-pointer"
                type="button"
              >
                Ver {filteredProducts.length} Resultados
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-space-xl bg-surface-container-low px-gutter-mobile py-space-lg text-on-surface-variant shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-t border-outline-variant/30">
        <div className="flex flex-col gap-space-md max-w-2xl mx-auto">
          <div className="flex flex-col gap-space-xs">
            <span className="font-headline-sm text-lg text-on-surface font-bold">AURA LATAM</span>
            <p className="font-body-sm text-xs text-on-surface-variant">
              Streetwear, siluetas resort y artesanía de vanguardia latinoamericana.
            </p>
          </div>
          <div className="flex flex-col gap-space-xs font-label-md text-xs">
            <button
              onClick={onTrackOrderClick}
              className="flex items-center justify-between py-space-xs hover:text-primary transition-colors text-left"
            >
              <span>Rastrear pedido como invitado</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </button>
            <button
              onClick={onOpenDapInfo}
              className="flex items-center justify-between py-space-xs hover:text-primary transition-colors text-left"
            >
              <span>Impuestos y aranceles (Modelo DAP)</span>
              <span className="material-symbols-outlined text-[18px]">info</span>
            </button>
          </div>
          <p className="font-label-sm text-[11px] text-outline-variant pt-space-xs text-center">
            © 2026 AURA LATAM. Todos los derechos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
};
