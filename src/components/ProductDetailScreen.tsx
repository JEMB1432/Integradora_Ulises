import React, { useState } from 'react';
import { Product, ProductVariant, Review } from '../types';
import type { ReviewSubmission } from '../data/catalogApi';
import { SupportedCurrency, formatCurrencyDisplay, convertMxnToLocal } from '../utils/pricing';

interface ProductDetailScreenProps {
  product: Product;
  variants: ProductVariant[];
  currentCurrency: SupportedCurrency;
  onBack: () => void;
  onAddToCart: (product: Product, size: string, color: string) => void;
  onInstantCheckout: (product: Product, size: string, color: string) => void;
  onToggleWishlist: (productId: string) => void;
  isWishlisted: boolean;
  reviews: Review[];
  onAddReview: (review: ReviewSubmission) => Promise<void>;
}

export const ProductDetailScreen: React.FC<ProductDetailScreenProps> = ({
  product,
  variants,
  currentCurrency,
  onBack,
  onAddToCart,
  onInstantCheckout,
  onToggleWishlist,
  isWishlisted,
  reviews,
  onAddReview,
}) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const initialVariant = variants.find((variant) => variant.stock > 0) ?? variants[0];
  const [selectedColor, setSelectedColor] = useState(initialVariant?.color ?? product.colors[0]?.name);
  const [selectedSize, setSelectedSize] = useState(initialVariant?.size ?? product.sizes[0]?.size);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isMaterialsOpen, setIsMaterialsOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isWriteReviewOpen, setIsWriteReviewOpen] = useState(false);

  // Review modal state
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewEmail, setReviewEmail] = useState('');
  const [reviewOrder, setReviewOrder] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState(false);
  const [isReviewSubmitting, setIsReviewSubmitting] = useState(false);

  const availableStock = variants.find((variant) =>
    variant.size === selectedSize && variant.color === selectedColor)?.stock ?? 0;

  // Localized currency calculations
  const copPrice = convertMxnToLocal(product.priceMxn, 'COP');
  const clpPrice = convertMxnToLocal(product.priceMxn, 'CLP');
  const penPrice = convertMxnToLocal(product.priceMxn, 'PEN');

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewAuthor.trim() || !reviewText.trim()) {
      setReviewError('Por favor ingresa tu nombre y tu reseña escrita.');
      return;
    }
    if (reviewText.length > 1000) {
      setReviewError('La reseña debe tener un máximo de 1,000 caracteres.');
      return;
    }

    setIsReviewSubmitting(true);
    setReviewError('');
    try {
      await onAddReview({
        author: reviewAuthor.trim(),
        email: reviewEmail.trim(),
        orderNumber: reviewOrder.trim(),
        rating: reviewRating,
        text: reviewText.trim(),
      });
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : 'No se pudo enviar la reseña.');
      return;
    } finally {
      setIsReviewSubmitting(false);
    }

    setReviewSuccess(true);
    setTimeout(() => {
      setReviewSuccess(false);
      setIsWriteReviewOpen(false);
      setReviewAuthor('');
      setReviewEmail('');
      setReviewOrder('');
      setReviewText('');
      setReviewError('');
    }, 2000);
  };

  const productReviews = reviews.filter((r) => r.productId === product.id && r.status === 'approved');
  const averageRating = productReviews.length
    ? (productReviews.reduce((sum, review) => sum + review.rating, 0) / productReviews.length).toFixed(1)
    : null;
  const attributes = Object.entries(product.attributes ?? {}).filter(([, value]) =>
    typeof value === 'string' || typeof value === 'number');

  return (
    <div className="flex flex-col relative w-full pt-16 bg-surface min-h-screen pb-32">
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
              Detalle Prenda
            </h1>
          </div>

          <div className="flex items-center gap-space-xs shrink-0">
            <button
              aria-label="Compartir o Guardar"
              onClick={() => onToggleWishlist(product.id)}
              className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:text-primary transition-colors cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-[22px]"
                style={{ fontVariationSettings: isWishlisted ? "'FILL' 1" : "'FILL' 0" }}
              >
                {isWishlisted ? 'bookmark' : 'bookmark_border'}
              </span>
            </button>
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-on-primary">
              <span className="material-symbols-outlined text-[18px]">person</span>
            </div>
          </div>
        </div>
      </div>

      {/* Ambient Light Blobs */}
      <div className="fixed top-20 -left-12 w-64 h-64 rounded-full bg-primary-container/20 blur-3xl pointer-events-none -z-10" />
      <div className="fixed top-96 -right-16 w-72 h-72 rounded-full bg-secondary-container/20 blur-3xl pointer-events-none -z-10" />
      <div className="fixed bottom-32 left-10 w-60 h-60 rounded-full bg-tertiary-container/25 blur-3xl pointer-events-none -z-10" />

      {/* Hero Visual Lookbook Gallery */}
      <section className="relative w-full px-gutter-mobile pt-space-xs max-w-2xl mx-auto">
        <div className="relative w-full aspect-[4/5] rounded-xl overflow-hidden shadow-xl bg-surface-container border border-outline-variant/30">
          {/* Slide Track */}
          <div
            className={`flex w-full h-full transition-all duration-500 ease-out ${isZoomed ? 'scale-110' : 'scale-100'}`}
            style={{ transform: `translateX(-${currentSlide * 100}%)` }}
          >
            {product.images.map((imgUrl, idx) => (
              <div key={idx} className="w-full h-full shrink-0 relative">
                <img
                  className="w-full h-full object-cover"
                  alt={`${product.name} ángulo ${idx + 1}`}
                  src={imgUrl}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-inverse-surface/40 via-transparent to-transparent" />
              </div>
            ))}
          </div>

          {/* Floating Badges Top */}
          <div className="absolute top-space-sm left-space-sm right-space-sm flex items-center justify-between pointer-events-none">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-surface/85 backdrop-blur-md shadow-sm text-on-surface font-label-sm text-[11px] tracking-widest uppercase border border-white/50">
              <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
              {product.badge || 'Edición Limitada'}
            </span>

            <button
              aria-label="Guardar en favoritos"
              onClick={() => onToggleWishlist(product.id)}
              className={`pointer-events-auto w-10 h-10 rounded-full bg-surface/80 backdrop-blur-xl shadow-md flex items-center justify-center transition-all cursor-pointer ${
                isWishlisted ? 'text-secondary scale-110' : 'text-on-surface hover:text-secondary'
              }`}
            >
              <span
                className="material-symbols-outlined text-[20px]"
                style={{ fontVariationSettings: isWishlisted ? "'FILL' 1" : "'FILL' 0" }}
              >
                {isWishlisted ? 'favorite' : 'favorite_border'}
              </span>
            </button>
          </div>

          {/* Gallery Dots & Floating Zoom Control */}
          <div className="absolute bottom-space-md left-space-md right-space-md flex items-center justify-between pointer-events-none">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface/80 backdrop-blur-xl shadow-sm border border-white/40 pointer-events-auto">
              {product.images.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentSlide(idx)}
                  className={`gallery-dot rounded-full transition-all duration-300 cursor-pointer ${
                    currentSlide === idx ? 'bg-primary w-4 h-2' : 'bg-outline-variant w-2 h-2'
                  }`}
                  aria-label={`Ver foto ${idx + 1}`}
                />
              ))}
            </div>

            <button
              onClick={() => setIsZoomed(!isZoomed)}
              className="pointer-events-auto px-3 py-1.5 rounded-full bg-surface/80 backdrop-blur-xl shadow-sm text-on-surface flex items-center gap-1 font-label-sm text-xs hover:bg-surface transition-colors cursor-pointer border border-white/40"
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">visibility</span>
              <span>{isZoomed ? 'Restaurar' : 'Zoom 420 GSM'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Details Canvas */}
      <main className="w-full px-gutter-mobile mt-space-sm flex flex-col gap-space-md max-w-2xl mx-auto">
        {/* Hero Details Card */}
        <article className="p-space-lg rounded-xl bg-surface/85 backdrop-blur-2xl shadow-md flex flex-col gap-space-sm relative overflow-hidden border border-white/60">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-label-sm text-xs uppercase tracking-widest text-primary font-bold">
                {product.brandLine}
              </span>
              <span className="w-1 h-1 rounded-full bg-outline-variant" />
              <span className="font-body-sm text-xs text-on-surface-variant">{product.collection}</span>
            </div>
            {averageRating && <span className="inline-flex items-center gap-1 text-on-surface font-label-md text-sm">
              <span className="material-symbols-outlined text-[18px] text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>
                star
              </span>
              <span className="font-bold">{averageRating}</span>
              <span className="text-on-surface-variant font-normal">({productReviews.length})</span>
            </span>}
          </div>

          <div className="flex flex-col gap-1">
            <h2 className="font-headline-xl-mobile text-2xl text-on-surface font-semibold tracking-tight">
              {product.name}
            </h2>
            <p className="font-body-sm text-xs text-on-surface-variant leading-relaxed">
              {product.description}
            </p>
          </div>

          {/* Price & Latam Estimations */}
          <div className="pt-space-xs flex flex-col gap-2">
            <div className="flex items-baseline gap-3">
              <span className="font-headline-lg text-2xl font-bold text-on-surface tracking-tight">
                {formatCurrencyDisplay(product.priceMxn, currentCurrency)}
              </span>
              {product.priceMxn >= 1000 && (
                <span className="px-space-sm py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm text-[11px] uppercase tracking-wider font-bold shadow-xs">
                  Consulta el envío en el checkout
                </span>
              )}
            </div>

            {/* Latam Currency Helper Capsule */}
            <div className="px-space-md py-2.5 rounded-lg bg-surface-container-low/80 backdrop-blur-md flex items-center justify-between gap-2 shadow-xs border border-outline-variant/20">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="material-symbols-outlined text-[18px] text-primary shrink-0">public</span>
                <span className="font-body-sm text-xs text-on-surface-variant truncate">
                  Estimado: <strong className="text-on-surface font-semibold">≈ ${copPrice.toLocaleString('es-CO')} COP</strong> | ${clpPrice.toLocaleString('es-CL')} CLP | {penPrice} PEN
                </span>
              </div>
              <span className="font-label-sm text-[10px] text-primary uppercase font-bold shrink-0">
                Sin Aranceles
              </span>
            </div>
          </div>
        </article>

        {/* Colorway Swatches Selector */}
        <section className="p-space-md rounded-xl bg-surface/85 backdrop-blur-2xl shadow-md flex flex-col gap-space-sm border border-white/60">
          <div className="flex items-center justify-between">
            <span className="font-label-md text-xs text-on-surface font-semibold">Tono Seleccionado</span>
            <span className="font-label-md text-xs text-primary font-bold">{selectedColor}</span>
          </div>

          <div className="flex items-center gap-4">
            {product.colors.map((color) => {
              const isSelected = selectedColor === color.name;
              return (
                <button
                  key={color.name}
                  onClick={() => setSelectedColor(color.name)}
                  aria-label={color.name}
                  className={`color-swatch relative w-12 h-12 rounded-full flex items-center justify-center p-1 bg-surface-container-highest shadow-md transition-transform duration-200 cursor-pointer ${
                    isSelected ? 'scale-110 ring-2 ring-primary' : 'hover:scale-105'
                  }`}
                  type="button"
                >
                  <span
                    className="w-full h-full rounded-full shadow-inner flex items-center justify-center"
                    style={{ backgroundColor: color.hex }}
                  >
                    {isSelected && (
                      <span className="material-symbols-outlined text-white text-[18px]">check</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Size Selector & Dynamic Stock Ledger */}
        <section className="p-space-md rounded-xl bg-surface/85 backdrop-blur-2xl shadow-md flex flex-col gap-space-sm border border-white/60">
          <div className="flex items-center justify-between">
            <span className="font-label-md text-xs text-on-surface font-semibold">Talla Oversized (Unisex)</span>
            <button
              onClick={() => setIsGuideOpen(!isGuideOpen)}
              className="font-label-sm text-xs text-primary font-bold flex items-center gap-1 hover:underline cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">straighten</span>
              Medidas Físicas
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            {product.sizes.map((s) => {
              const isSelected = selectedSize === s.size;
              return (
                <button
                  key={s.size}
                  onClick={() => setSelectedSize(s.size)}
                  className={`py-3 rounded-lg font-headline-sm text-base font-semibold transition-all flex flex-col items-center gap-0.5 cursor-pointer ${
                    isSelected
                      ? 'bg-primary-container text-on-primary-container shadow-md'
                      : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                  }`}
                  type="button"
                >
                  <span>{s.size}</span>
                  <span
                    className={`text-[10px] tracking-normal ${
                      isSelected ? 'font-semibold text-on-primary-container' : 'font-normal text-on-surface-variant'
                    }`}
                  >
                    {s.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Real-Time Micro Inventory Pill */}
          <div className="mt-1 flex items-center gap-2 px-space-sm py-2 rounded-lg bg-secondary-fixed/50 border border-secondary-fixed/30">
            <span className="material-symbols-outlined text-[18px] text-secondary">inventory_2</span>
            <span className="font-body-sm text-xs text-on-secondary-fixed-variant font-medium">
              Stock disponible:{' '}
              <strong className="font-bold text-on-secondary-fixed">
                {availableStock > 0 ? `${availableStock} unidades disponibles` : 'Agotado'}
              </strong>{' '}
              para talla {selectedSize}.
            </span>
          </div>
        </section>

        {/* Translucent Accordions */}
        <section className="flex flex-col gap-2.5">
          {/* Materials Accordion */}
          <div className="rounded-xl bg-surface/85 backdrop-blur-2xl shadow-md overflow-hidden border border-white/60">
            <button
              className="w-full p-space-md flex items-center justify-between text-left cursor-pointer"
              onClick={() => setIsMaterialsOpen(!isMaterialsOpen)}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-primary-fixed flex items-center justify-center text-on-primary-fixed">
                  <span className="material-symbols-outlined text-[18px]">texture</span>
                </span>
                <span className="font-label-lg text-sm font-semibold text-on-surface">Materiales &amp; Cuidados</span>
              </div>
              <span
                className={`material-symbols-outlined text-on-surface-variant transition-transform duration-300 ${
                  isMaterialsOpen ? 'rotate-180' : ''
                }`}
              >
                expand_more
              </span>
            </button>

            {isMaterialsOpen && (
              <div className="px-space-md pb-space-md pt-0 text-on-surface-variant font-body-sm text-xs flex flex-col gap-3">
                <div className="p-space-sm rounded-lg bg-surface-container-low">
                  <h3 className="font-label-md text-xs font-bold text-on-surface mb-1">
                    {product.composition}
                  </h3>
                  <p>{product.details.join('. ')}.</p>
                  {attributes.length > 0 && (
                    <dl className="mt-2">
                      {attributes.map(([label, value]) => (
                        <div key={label} className="flex gap-2">
                          <dt className="font-semibold">{label}</dt>
                          <dd>{String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-on-surface-variant font-label-sm text-[11px]">
                  {product.careInstructions.map((inst, i) => (
                    <div key={i} className="flex items-center gap-1.5 p-2 rounded-md bg-surface-container-low">
                      <span className="material-symbols-outlined text-[16px] text-primary">
                        {i === 0 ? 'local_laundry_service' : i === 1 ? 'dry' : i === 2 ? 'iron' : 'block'}
                      </span>
                      <span>{inst}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sizing Accordion */}
          <div className="rounded-xl bg-surface/85 backdrop-blur-2xl shadow-md overflow-hidden border border-white/60">
            <button
              className="w-full p-space-md flex items-center justify-between text-left cursor-pointer"
              onClick={() => setIsGuideOpen(!isGuideOpen)}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-secondary-fixed flex items-center justify-center text-on-secondary-fixed">
                  <span className="material-symbols-outlined text-[18px]">square_foot</span>
                </span>
                <span className="font-label-lg text-sm font-semibold text-on-surface">Guía de Medidas Precisas</span>
              </div>
              <span
                className={`material-symbols-outlined text-on-surface-variant transition-transform duration-300 ${
                  isGuideOpen ? 'rotate-180' : ''
                }`}
              >
                expand_more
              </span>
            </button>

            {isGuideOpen && (
              <div className="px-space-md pb-space-md pt-0 text-on-surface-variant font-body-sm text-xs flex flex-col gap-2.5">
                <p className="font-body-sm text-xs">
                  Corte drapeado 'Boxy Slouch'. Recomendamos tu talla habitual para look editorial amplio o una talla menor para ajuste regular.
                </p>
                <div className="overflow-x-auto rounded-lg bg-surface-container-low p-2">
                  <table className="w-full text-left font-body-sm text-xs">
                    <thead>
                      <tr className="text-on-surface font-label-sm text-[11px] pb-1 border-b border-outline-variant/30">
                        <th className="py-1 px-2 font-bold">Talla</th>
                        <th className="py-1 px-2">Pecho</th>
                        <th className="py-1 px-2">Largo</th>
                        <th className="py-1 px-2">Manga</th>
                      </tr>
                    </thead>
                    <tbody className="text-on-surface-variant font-body-sm">
                      {product.measurements.map((m) => {
                        const isCurrent = m.size === selectedSize;
                        return (
                          <tr key={m.size} className={isCurrent ? 'bg-primary-fixed/30 font-semibold' : ''}>
                            <td className="py-1.5 px-2 font-semibold text-on-surface">
                              {m.size} {isCurrent && '(Actual)'}
                            </td>
                            <td className="py-1.5 px-2">{m.chest}</td>
                            <td className="py-1.5 px-2">{m.length}</td>
                            <td className="py-1.5 px-2">{m.sleeve}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Verified Text-Only Customer Reviews Section (CA-20 & CA-21 compliant) */}
        <section className="p-space-lg rounded-xl bg-surface/85 backdrop-blur-2xl shadow-md flex flex-col gap-space-md border border-white/60">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <h3 className="font-headline-sm text-base font-semibold text-on-surface">Reseñas de la Comunidad</h3>
              <span className="font-body-sm text-xs text-on-surface-variant">
                {productReviews.filter(review => review.verifiedOrder).length} reseñas verificadas
              </span>
            </div>
            {averageRating && <div className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container-high">
              <span className="font-headline-sm text-base font-bold text-on-surface">{averageRating}</span>
              <span className="material-symbols-outlined text-[18px] text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>
                star
              </span>
            </div>}
          </div>

          {/* Rating Breakdown Bars */}
          {productReviews.length > 0 && <div className="flex flex-col gap-1.5 p-space-sm rounded-lg bg-surface-container-low">
            {[5, 4, 3, 2, 1].map(stars => {
              const percent = Math.round(productReviews.filter(review => review.rating === stars).length * 100 / productReviews.length);
              return <div key={stars} className="flex items-center gap-2 font-label-sm text-[11px]">
                <span className="w-3 text-right">{stars}</span>
                <div className="h-2 flex-1 rounded-full bg-surface-container-highest overflow-hidden">
                  <div className="h-full bg-primary rounded-full" style={{ width: `${percent}%` }} />
                </div>
                <span className="text-on-surface-variant w-7 text-right">{percent}%</span>
              </div>;
            })}
          </div>}

          {/* Verified Review Cards (Pure Text, Ratings 1 to 5) */}
          <div className="flex flex-col gap-3">
            {productReviews.map((rev) => (
              <article key={rev.id} className="p-space-md rounded-lg bg-surface-container-lowest/90 shadow-xs flex flex-col gap-2 border border-outline-variant/20">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-label-md text-xs font-semibold text-on-surface">{rev.author}</span>
                    {rev.verifiedOrder && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-primary-fixed/40 text-on-primary-fixed-variant font-label-sm text-[10px]">
                        <span className="material-symbols-outlined text-[12px]">verified</span>
                        Verificado
                      </span>
                    )}
                  </div>
                  <span className="font-label-sm text-[11px] text-on-surface-variant">
                    {new Date(rev.date).toLocaleDateString('es-MX')}
                  </span>
                </div>

                <div className="flex items-center text-primary text-xs">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <span
                      key={idx}
                      className="material-symbols-outlined text-[16px]"
                      style={{ fontVariationSettings: idx < rev.rating ? "'FILL' 1" : "'FILL' 0" }}
                    >
                      {idx < rev.rating ? 'star' : 'star_border'}
                    </span>
                  ))}
                </div>

                <p className="font-body-md text-xs text-on-surface leading-snug">"{rev.text}"</p>
                <span className="font-label-sm text-[10px] text-on-surface-variant">{rev.variantInfo}</span>
              </article>
            ))}
          </div>

          {/* Write Review Button */}
          <button
            onClick={() => setIsWriteReviewOpen(true)}
            className="w-full py-3 rounded-lg bg-surface-container-low text-on-surface hover:bg-surface-container font-label-md text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer border border-outline-variant/30"
          >
            <span className="material-symbols-outlined text-[18px]">rate_review</span>
            Escribir Reseña Verificada
          </button>
        </section>
      </main>

      {/* Write Review Modal */}
      {isWriteReviewOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface-container-lowest rounded-xl p-6 shadow-2xl border border-white/80">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20 mb-4">
              <h3 className="font-headline-sm text-base font-semibold text-on-surface">Escribir Reseña</h3>
              <button
                onClick={() => setIsWriteReviewOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {reviewSuccess ? (
              <div className="text-center py-6">
                <span className="material-symbols-outlined text-4xl text-emerald-500 mb-2">check_circle</span>
                <p className="font-headline-sm text-sm font-semibold text-on-surface">¡Gracias por tu reseña!</p>
                <p className="font-body-sm text-xs text-on-surface-variant mt-1">
                  Gracias por compartir tu experiencia. Revisaremos tu reseña antes de publicarla.
                </p>
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="flex flex-col gap-3">
                {reviewError && (
                  <div className="p-2.5 rounded-lg bg-error-container text-on-error-container text-xs">
                    {reviewError}
                  </div>
                )}

                <label className="grid gap-1 text-xs">
                  Correo usado en el pedido
                  <input type="email" required maxLength={254} value={reviewEmail} onChange={e => setReviewEmail(e.target.value)}
                    className="rounded-lg border border-outline-variant p-2" />
                </label>
                <label className="grid gap-1 text-xs">
                  Número de pedido entregado
                  <input required maxLength={255} value={reviewOrder} onChange={e => setReviewOrder(e.target.value)}
                    className="rounded-lg border border-outline-variant p-2" />
                </label>
                <div>
                  <label className="font-label-md text-xs text-on-surface block mb-1">Tu Nombre</label>
                  <input
                    value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    placeholder="Ej. Mateo R."
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low text-xs border border-outline-variant/40 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="font-label-md text-xs text-on-surface block mb-1">Calificación</label>
                  <div className="flex items-center gap-1 text-primary">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className="cursor-pointer"
                      >
                        <span
                          className="material-symbols-outlined text-2xl"
                          style={{ fontVariationSettings: star <= reviewRating ? "'FILL' 1" : "'FILL' 0" }}
                        >
                          star
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="font-label-md text-xs text-on-surface block mb-1">
                    Tu Opinión (Solo Texto, máx 1,000 caracteres)
                  </label>
                  <textarea
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    maxLength={1000}
                    rows={4}
                    placeholder="Describe la caída de la tela, la talla, la sensación térmica y el acabado..."
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low text-xs border border-outline-variant/40 focus:outline-none"
                    required
                  />
                  <span className="text-[10px] text-on-surface-variant float-right">
                    {reviewText.length}/1000
                  </span>
                </div>

                <p className="text-[10px] text-on-surface-variant italic">
                  * Las reseñas son moderadas previamente según los criterios CA-20 y CA-22 del PRD.
                </p>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsWriteReviewOpen(false)}
                    className="flex-1 py-2 rounded-full bg-surface-container text-xs font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isReviewSubmitting}
                    className="flex-1 py-2 rounded-full bg-primary text-on-primary text-xs font-semibold cursor-pointer shadow-sm"
                  >
                    Enviar Reseña
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Sticky Floating Liquid Glass Bottom CTA Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-40 px-gutter-mobile pb-safe pt-2 bg-gradient-to-t from-surface via-surface/90 to-transparent">
        <div className="max-w-md mx-auto mb-2 p-3 rounded-xl bg-surface/90 backdrop-blur-3xl shadow-2xl flex flex-col gap-2 border border-white/80">
          {/* Primary Action Buttons Row */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => onAddToCart(product, selectedSize, selectedColor)}
              disabled={availableStock === 0}
              className="flex-1 py-3.5 px-4 rounded-full bg-primary-container text-on-primary-container font-label-lg text-sm font-bold shadow-md hover:shadow-primary-container/40 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              type="button"
            >
              <span className="material-symbols-outlined text-[20px]">shopping_bag</span>
              <span>{availableStock === 0 ? 'Agotado' : 'Añadir al Carrito'}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-on-primary-container/10 font-bold">
                {formatCurrencyDisplay(product.priceMxn, currentCurrency)}
              </span>
            </button>

            <button
              onClick={() => onInstantCheckout(product, selectedSize, selectedColor)}
              disabled={availableStock === 0}
              className="py-3.5 px-4 rounded-full bg-surface-container-highest/80 text-on-surface hover:bg-surface-container-high active:scale-[0.98] font-label-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer border border-outline-variant/30 disabled:opacity-60 disabled:cursor-not-allowed"
              title="Comprar Ahora sin cuenta"
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">bolt</span>
              <span>Invitado</span>
            </button>
          </div>

        </div>
      </footer>
    </div>
  );
};
