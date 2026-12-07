import React, { useState } from 'react';
import { Product } from '../types';
import { SupportedCurrency, formatCurrencyDisplay, convertMxnToLocal, DEFAULT_EXCHANGE_RATES } from '../utils/pricing';

interface HomeScreenProps {
  products: Product[];
  currentCurrency: SupportedCurrency;
  onCurrencySelect: (cur: SupportedCurrency) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: string, color?: string) => void;
  onToggleWishlist: (productId: string) => void;
  wishlist: string[];
  onExploreCatalog: (category?: string) => void;
  onOpenDapInfo: () => void;
  onTrackOrderClick: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  products,
  currentCurrency,
  onCurrencySelect,
  onSelectProduct,
  onAddToCart,
  onToggleWishlist,
  wishlist,
  onExploreCatalog,
  onOpenDapInfo,
  onTrackOrderClick,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({
    'playera-boxy-neblina': 'M',
    'pantalon-parachute-barro': 'L',
    'sudadera-french-terry-bruma': 'XL',
    'mule-senderismo-solsticio': '27 MX',
  });

  const categoryLabels = new Map(products.map(product => [product.category, product.categoryLabel]));
  const categoryChips = [{ id: 'all', label: 'Todo el Drop' },
    ...Array.from(categoryLabels, ([id, label]) => ({ id, label }))];

  const featuredProducts = products.filter((p) => {
    if (!p.active) return false;
    if (selectedCategory === 'all') return p.featuredInHome || p.id === 'hoodie-niebla-bogotana';
    return p.category === selectedCategory;
  });

  const handleSizeClick = (e: React.MouseEvent, productId: string, size: string) => {
    e.stopPropagation();
    setSelectedSizes((prev) => ({ ...prev, [productId]: size }));
  };

  const handleAddClick = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    const chosenSize = selectedSizes[product.id] || product.sizes[0]?.size || 'M';
    onAddToCart(product, chosenSize);
  };

  return (
    <div className="flex flex-col w-full relative overflow-hidden pb-12">
      {/* Subtle Ambient Glow Canvas Behind Content */}
      <div className="absolute -top-12 -left-20 w-72 h-72 rounded-full bg-primary-container/20 blur-[100px] pointer-events-none -z-10" />
      <div className="absolute top-96 -right-24 w-80 h-80 rounded-full bg-tertiary-container/30 blur-[110px] pointer-events-none -z-10" />
      <div className="absolute top-[820px] left-1/4 w-72 h-72 rounded-full bg-secondary-container/15 blur-[95px] pointer-events-none -z-10" />

      {/* Announcement Liquid Pill Bar */}
      <div className="px-gutter-mobile pt-space-xs pb-space-sm w-full max-w-xl mx-auto">
        <div className="w-full bg-surface-container-lowest/85 backdrop-blur-xl shadow-sm rounded-full p-1.5 pr-4 flex items-center gap-space-sm justify-between border border-outline-variant/30">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary-container text-on-primary-container shrink-0">
              <span className="material-symbols-outlined text-[16px]">arrow_back_ios_new</span>
            </span>
            <p className="font-label-md text-on-surface truncate text-sm">
              Envío gratis desde{' '}
              <span className="font-semibold text-primary">el mínimo indicado en la cotización</span>
            </p>
          </div>
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0">arrow_forward</span>
        </div>
      </div>

      {/* Editorial Hero: Conexión Andes & Trópico */}
      <section className="px-gutter-mobile pb-space-lg pt-space-xs relative max-w-2xl mx-auto w-full">
        <div className="relative w-full h-[450px] rounded-lg overflow-hidden shadow-lg bg-surface-container border border-outline-variant/30">
          <img
            className="w-full h-full object-cover"
            alt="High-fashion contemporary lookbook portrait - Conexión Andes & Trópico"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuBL9qtEwuN1H93Vql0RtvpY90hpGuKt4zglXGCSfwfVlfsfNarXCbCNmOOmADzfMpdJ8jaA4l-iG30dtk8BMjuxWDtLPynT2S-eO5b-qE386aE8BcVyVf-9Kci8ObUVLWF0M7Ln1CqMP0fdmUGi6QGZkMXT4lUPajYg4EMnxF4xyfqQoxvHwwvxdUE7POcXJVGFfWh2aYHT1e0GWL1nlBlaImGxnBcq9-ewKUTwDQ"
          />
          {/* Gradient Scrim for Readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-inverse-surface/85 via-inverse-surface/20 to-transparent" />

          {/* Live Badge */}
          <div className="absolute top-4 left-4">
            <div className="bg-surface-container-lowest/90 backdrop-blur-md px-3 py-1 rounded-full flex items-center gap-1.5 shadow-sm border border-outline-variant/30">
              <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
              <span className="font-label-sm uppercase tracking-wider text-on-surface">Cápsula 04 / 2025</span>
            </div>
          </div>

          {/* Floating Prismatic Glass Card at Hero Bottom */}
          <div className="absolute bottom-4 left-3 right-3 bg-surface-container-lowest/90 backdrop-blur-2xl rounded-lg p-space-md shadow-xl flex flex-col gap-1.5 border border-white/60">
            <div className="flex items-center justify-between">
              <span className="font-label-sm tracking-widest uppercase text-primary font-bold">
                Lanzamiento Exclusivo
              </span>
              <div className="flex items-center gap-1 text-on-surface-variant font-label-sm">
                <span className="material-symbols-outlined text-[14px]">public</span>
                <span>Edición Limitada</span>
              </div>
            </div>

            <h1 className="font-headline-xl-mobile text-2xl font-bold text-on-surface tracking-tight leading-tight">
              Conexión Andes &amp; Trópico
            </h1>
            <p className="font-body-sm text-xs text-on-surface-variant line-clamp-2">
              Siluetas resort oversize fusionadas con textilería ancestral reinterpretada en corte streetwear de lujo táctil.
            </p>

            <div className="flex items-center justify-between pt-1 mt-1">
              <div className="flex items-center gap-2">
                <span className="font-headline-sm text-lg text-on-surface font-bold">
                  {formatCurrencyDisplay(1290, currentCurrency)}
                </span>
                <span className="font-label-sm text-[11px] px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-semibold">
                  Drop 01
                </span>
              </div>
              <button
                onClick={() => onExploreCatalog()}
                className="bg-primary hover:bg-primary/90 text-on-primary font-label-md px-4 py-2.5 rounded-full shadow-md active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
                type="button"
              >
                <span>Explorar Cápsula</span>
                <span className="material-symbols-outlined text-[16px]">north_east</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Category Chips Filter */}
      <section className="w-full pb-space-lg flex flex-col gap-space-xs max-w-2xl mx-auto">
        <div className="px-gutter-mobile flex items-center justify-between">
          <span className="font-label-sm uppercase tracking-wider text-on-surface-variant font-bold">
            Filtrar por Estilo
          </span>
          <span className="font-label-sm text-primary font-semibold">5 Categorías</span>
        </div>
        <div className="flex gap-2.5 overflow-x-auto px-gutter-mobile py-1 no-scrollbar items-center">
          {categoryChips.map((chip) => {
            const isActive = selectedCategory === chip.id;
            return (
              <button
                key={chip.id}
                onClick={() => setSelectedCategory(chip.id)}
                className={`category-chip shrink-0 px-4 py-2 rounded-full font-label-md text-sm transition-all shadow-sm active:scale-95 cursor-pointer ${
                  isActive
                    ? 'bg-primary text-on-primary font-semibold shadow-primary/20'
                    : 'bg-surface-container-lowest/90 text-on-surface font-medium backdrop-blur-md border border-outline-variant/30 hover:border-primary/40'
                }`}
                type="button"
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Curated Products Liquid Grid */}
      <section className="px-gutter-mobile flex flex-col gap-space-md max-w-2xl mx-auto w-full">
        <div className="flex items-end justify-between">
          <div>
            <span className="font-label-sm text-primary uppercase font-bold tracking-wider">Selección Viva</span>
            <h2 className="font-headline-md text-xl text-on-surface font-semibold">Novedades Destacadas</h2>
          </div>
          <button
            onClick={() => onExploreCatalog()}
            className="text-on-surface-variant font-label-md text-xs flex items-center gap-0.5 hover:text-primary transition-colors cursor-pointer"
            type="button"
          >
            <span>Ver todas ({products.length})</span>
            <span className="material-symbols-outlined text-[16px]">chevron_right</span>
          </button>
        </div>

        {/* Product Grid: 2 Column Asymmetric Rhythm */}
        <div className="grid grid-cols-2 gap-3 w-full">
          {featuredProducts.slice(0, 4).map((product) => {
            const isLiked = wishlist.includes(product.id);
            const currentSize = selectedSizes[product.id] || product.sizes[0]?.size || 'M';

            // Latam quick estimations for visual card info
            const copVal = convertMxnToLocal(product.priceMxn, 'COP');
            const clpVal = convertMxnToLocal(product.priceMxn, 'CLP');

            return (
              <article
                key={product.id}
                onClick={() => onSelectProduct(product)}
                className="flex flex-col bg-surface-container-lowest/85 backdrop-blur-xl rounded-lg p-2.5 shadow-md justify-between gap-2.5 border border-white/60 cursor-pointer hover:shadow-lg transition-all group"
              >
                <div className="relative w-full aspect-[4/5] rounded-DEFAULT overflow-hidden bg-surface-container-high">
                  <img
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    alt={product.name}
                    src={product.images[0]}
                  />

                  {/* Badge */}
                  {product.badge && (
                    <span className="absolute top-2 left-2 bg-primary-container/90 text-on-primary-container font-label-sm text-[10px] px-2 py-0.5 rounded-full font-semibold backdrop-blur-sm shadow-sm">
                      {product.badge}
                    </span>
                  )}

                  {/* Heart button */}
                  <button
                    aria-label={`Guardar ${product.name} en favoritos`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWishlist(product.id);
                    }}
                    className={`absolute top-2 right-2 w-8 h-8 rounded-full bg-surface-container-lowest/85 backdrop-blur-md flex items-center justify-center shadow-sm active:scale-90 transition-transform ${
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
                </div>

                <div className="flex flex-col gap-1 px-1">
                  <span className="font-label-sm text-[11px] text-outline uppercase font-semibold">
                    {product.categoryLabel}
                  </span>
                  <h3 className="font-label-lg text-sm text-on-surface font-semibold leading-tight line-clamp-1">
                    {product.name}
                  </h3>
                  <div className="flex flex-col pt-0.5">
                    <span className="font-headline-sm text-base text-on-surface font-bold leading-tight">
                      {formatCurrencyDisplay(product.priceMxn, currentCurrency)}
                    </span>
                    <span className="font-label-sm text-[10px] text-tertiary">
                      ≈ {copVal.toLocaleString('es-CO')} COP · {clpVal.toLocaleString('es-CL')} CLP
                    </span>
                  </div>

                  {/* Size selector chips */}
                  <div className="flex items-center gap-1 pt-1.5 flex-wrap">
                    {product.sizes.map((s) => {
                      const isSelected = currentSize === s.size;
                      return (
                        <button
                          key={s.size}
                          onClick={(e) => handleSizeClick(e, product.id, s.size)}
                          className={`w-6 h-6 rounded-full font-label-sm text-[10px] flex items-center justify-center transition-all ${
                            isSelected
                              ? 'bg-primary text-on-primary font-bold shadow-xs'
                              : 'bg-surface-container text-on-surface hover:bg-primary-container hover:text-on-primary-container'
                          }`}
                          type="button"
                        >
                          {s.size}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={(e) => handleAddClick(e, product)}
                  className="w-full mt-1 bg-surface-container-high/90 hover:bg-primary hover:text-on-primary text-on-surface font-label-md text-xs py-2 rounded-full transition-all flex items-center justify-center gap-1 active:scale-95 shadow-sm cursor-pointer"
                  type="button"
                >
                  <span className="material-symbols-outlined text-[16px]">add</span>
                  <span>Añadir</span>
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Interactive Customs Transparency Glass Banner (DAP Model) */}
      <section className="px-gutter-mobile pt-space-lg max-w-2xl mx-auto w-full">
        <div className="relative overflow-hidden rounded-lg bg-surface-container-low/90 backdrop-blur-2xl p-space-md shadow-md flex flex-col gap-space-sm border border-outline-variant/30">
          <div className="absolute -right-8 -bottom-8 w-36 h-36 rounded-full bg-primary-container/30 blur-2xl pointer-events-none" />
          <div className="flex items-start gap-space-sm">
            <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 shadow-sm">
              <span className="material-symbols-outlined text-[22px]">verified_user</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <span className="font-label-sm uppercase tracking-wider text-primary font-bold">
                  Envíos internacionales DAP
                </span>
                <span className="material-symbols-outlined text-[14px] text-primary">check_circle</span>
              </div>
              <h3 className="font-headline-sm text-base text-on-surface font-semibold leading-snug">
                Envíos transparentes a Latam
              </h3>
            </div>
          </div>
          <p className="font-body-sm text-xs text-on-surface-variant">
            Consulta una estimación de los cargos de importación para tu destino al cotizar como invitado.
          </p>

          {/* Currency Real-time Switcher Preview */}
          <div className="bg-surface-container-lowest/80 backdrop-blur-md rounded-DEFAULT p-3 flex items-center justify-between shadow-xs border border-outline-variant/20">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-tertiary">swap_horiz</span>
              <span className="font-label-md text-xs text-on-surface">Cotizar tu moneda local:</span>
            </div>
            <div className="flex items-center gap-1">
              {(['COP', 'CLP', 'PEN'] as SupportedCurrency[]).map((cur) => (
                <button
                  key={cur}
                  onClick={() => onCurrencySelect(cur)}
                  className={`font-label-sm text-[11px] px-2 py-0.5 rounded-full transition-all ${
                    currentCurrency === cur
                      ? 'bg-primary text-on-primary font-bold'
                      : 'bg-surface-container-highest text-on-surface font-semibold hover:bg-surface-container'
                  }`}
                >
                  {DEFAULT_EXCHANGE_RATES[cur].flag} {cur}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              onClick={onOpenDapInfo}
              className="font-label-md text-xs text-primary font-semibold flex items-center gap-1 hover:underline cursor-pointer"
              type="button"
            >
              <span>Consultar envíos y cargos por destino</span>
              <span className="material-symbols-outlined text-[16px]">arrow_outward</span>
            </button>
          </div>
        </div>
      </section>

      {/* Community / Streetwear Movement Teaser */}
      <section className="px-gutter-mobile pt-space-lg pb-space-xs max-w-2xl mx-auto w-full">
        <div className="w-full bg-surface-container-lowest/70 backdrop-blur-xl rounded-lg p-space-md shadow-sm flex flex-col gap-space-sm border border-outline-variant/30">
          <div className="flex items-center justify-between">
            <span className="font-label-sm uppercase tracking-wider text-secondary font-bold">#AuraMovement</span>
            <div className="flex -space-x-2">
              <div className="w-6 h-6 rounded-full bg-primary-container flex items-center justify-center font-label-sm text-[9px] text-on-primary-container font-bold shadow-xs">
                CDMX
              </div>
              <div className="w-6 h-6 rounded-full bg-tertiary-container flex items-center justify-center font-label-sm text-[9px] text-on-tertiary-container font-bold shadow-xs">
                BOG
              </div>
              <div className="w-6 h-6 rounded-full bg-secondary-container flex items-center justify-center font-label-sm text-[9px] text-on-secondary-container font-bold shadow-xs">
                SCL
              </div>
            </div>
          </div>
          <p className="font-headline-sm text-sm text-on-surface font-semibold leading-relaxed">
            Moda creada por y para la nueva ola creativa del continente.
          </p>
          <div className="flex items-center justify-between pt-1">
            <span className="font-body-sm text-xs text-on-surface-variant">Únete a más de 24,000 creadores</span>
            <button
              onClick={() => onExploreCatalog()}
              className="px-3.5 py-1.5 rounded-full bg-surface-container text-on-surface font-label-md text-xs font-semibold active:scale-95 transition-transform hover:bg-surface-container-high cursor-pointer"
              type="button"
            >
              Ver Lookbook
            </button>
          </div>
        </div>
      </section>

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
              <span>Ayuda, envíos y devoluciones</span>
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
