import React, { useEffect, useState } from 'react';
import { Product, ProductVariant, Review } from '../../types';
import type { ReviewSubmission } from '../../data/catalogApi';
import { ArrowLeft, Heart, ShoppingBag, Star, ZoomIn, ChevronDown, CircleCheck, Layers, MessageSquare, Ruler, ShieldCheck } from 'lucide-react';
import { SupportedCurrency, formatCurrencyDisplay } from '../../utils/pricing';
import { ProductImage } from '../../ui/ProductImage';
import { ProductBadge } from '../../ui/ProductBadge';
import { Modal, ModalCloseButton, ModalDismissButton } from '../../ui/Modal';
import { ProductVariantOptions } from './ProductVariantOptions';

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
  const initialVariant = variants.find((variant) => variant.stock > 0);
  const [selectedColor, setSelectedColor] = useState(initialVariant?.color ?? '');
  const [selectedSize, setSelectedSize] = useState(initialVariant?.size ?? '');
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

  function closeReview() {
    setIsWriteReviewOpen(false);
    setReviewSuccess(false);
  }

  useEffect(() => {
    if (!reviewSuccess) return;
    const timer = window.setTimeout(closeReview, 2000);
    return () => window.clearTimeout(timer);
  }, [reviewSuccess]);

  const availableStock = variants.find((variant) =>
    variant.size === selectedSize && variant.color === selectedColor)?.stock ?? 0;

  function changeSize(size: string) {
    setSelectedSize(size);
    const retained = variants.some(variant => variant.size === size && variant.color === selectedColor && variant.stock > 0);
    if (!retained) setSelectedColor(variants.find(variant => variant.size === size && variant.stock > 0)?.color ?? '');
  }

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
    setReviewAuthor('');
    setReviewEmail('');
    setReviewOrder('');
    setReviewText('');
  };

  const productReviews = reviews.filter((r) => r.productId === product.id && r.status === 'approved');
  const averageRating = productReviews.length
    ? (productReviews.reduce((sum, review) => sum + review.rating, 0) / productReviews.length).toFixed(1)
    : null;
  const attributes = Object.entries(product.attributes ?? {}).filter(([, value]) =>
    typeof value === 'string' || typeof value === 'number');

  return (
    <div className="min-h-screen pb-16">
      <header className="product-detail-header border-b border-outline-variant bg-surface-container-lowest">
        <div className="store-container flex min-h-16 items-center justify-between gap-3">
          <button className="store-text-button inline-flex flex-wrap items-center gap-2" type="button" onClick={onBack}>
            <ArrowLeft size={19} aria-hidden="true" /> Volver a la tienda
          </button>
          <span className="shrink-0 font-display text-base font-bold sm:text-xl">AURA LATAM</span>
        </div>
      </header>

      <div className="store-container product-detail-layout pt-5 sm:pt-8">
        <section aria-label="Galería de producto" className="grid gap-3">
          <div className="product-gallery-frame">
            <ProductImage src={product.images[currentSlide]} alt={`${product.name}, foto ${currentSlide + 1}`}
              loading="eager" className="product-gallery-image" />
            <ProductBadge badge={product.badge} />
            {product.images.length > 0 && <button type="button"
              className="product-gallery-zoom icon-button absolute bottom-2 right-2 rounded-xs border border-outline bg-surface-container-lowest"
              aria-label="Ampliar foto" aria-haspopup="dialog" onClick={() => setIsZoomed(true)}>
              <ZoomIn size={19} aria-hidden="true" />
            </button>}
          </div>
          {product.images.length > 1 && <ul className="flex flex-wrap gap-2" aria-label="Fotos disponibles">
            {product.images.map((src, index) => <li key={index}>
              <button type="button" aria-label={`Ver foto ${index + 1}`} aria-pressed={index === currentSlide}
                className="block size-14 overflow-hidden rounded-xs border border-outline bg-surface-container-lowest aria-pressed:border-2 aria-pressed:border-primary"
                onClick={() => setCurrentSlide(index)}>
                <ProductImage src={src} alt="" className="size-full object-cover" />
              </button>
            </li>)}
          </ul>}
        </section>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 sm:gap-6">
          <section aria-labelledby="product-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 rounded-xs bg-surface-container-lowest p-4 sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="product-category mb-1">{product.categoryLabel}</p>
                <h1 id="product-title" className="break-words font-display text-[1.75rem] leading-tight font-semibold sm:text-3xl lg:text-4xl">{product.name}</h1>
                <p className="mt-1 text-sm text-on-surface-variant">{product.collection}</p>
              </div>
              <button type="button" aria-label="Favorito" aria-pressed={isWishlisted}
                className="icon-button product-detail-heart" onClick={() => onToggleWishlist(product.id)}>
                <Heart size={20} fill={isWishlisted ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
            </div>
            <p className="font-display text-2xl font-bold tabular-nums wrap-anywhere">
              {formatCurrencyDisplay(product.priceMxn, currentCurrency)}
            </p>
            {currentCurrency !== 'MXN' && <p className="text-sm text-on-surface-variant">
              Precio de referencia en MXN: {formatCurrencyDisplay(product.priceMxn, 'MXN')}
            </p>}
            <ProductVariantOptions product={product} variants={variants} size={selectedSize} color={selectedColor}
              onSize={changeSize} onColor={setSelectedColor} />
            <p role="status" className="text-sm text-on-surface-variant">
              {availableStock > 0 ? `${availableStock} disponibles en talla ${selectedSize} y color ${selectedColor}`
                : variants.some(variant => variant.stock > 0) && (!selectedSize || !selectedColor)
                  ? 'Elige talla y color para continuar.' : 'Agotado'}
            </p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="store-button product-detail-action product-detail-action-primary flex-1" disabled={!availableStock}
                onClick={() => onAddToCart(product, selectedSize, selectedColor)}>
                <ShoppingBag size={18} aria-hidden="true" /> Añadir a la bolsa
              </button>
              <button type="button" className="store-button product-detail-action flex-1" disabled={!availableStock}
                onClick={() => onInstantCheckout(product, selectedSize, selectedColor)}>Comprar ahora</button>
            </div>
            <p className="text-on-surface-variant">{product.description}</p>
            {averageRating && <p className="flex flex-wrap items-center gap-2 text-sm">
              <Star size={17} aria-hidden="true" /> {averageRating} · {productReviews.length} reseñas
            </p>}
          </section>
        {/* Translucent Accordions */}
        <section className="flex flex-col gap-3 sm:gap-4">
          {/* Materials Accordion */}
          <div className="rounded-xs bg-surface-container-lowest overflow-hidden">
            <button
              className="flex w-full flex-wrap items-center justify-between gap-2 p-4 text-left sm:p-6"
              aria-expanded={isMaterialsOpen} aria-controls="product-materials"
              onClick={() => setIsMaterialsOpen(open => !open)}
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-primary-fixed flex items-center justify-center text-on-primary-fixed">
                  <Layers size={18} aria-hidden="true" />
                </span>
                <span className="font-label-lg text-sm font-semibold text-on-surface">Materiales y cuidados</span>
              </div>
              <ChevronDown size={19} aria-hidden="true"
                className={`text-on-surface-variant transition-transform duration-300 ${
                  isMaterialsOpen ? 'rotate-180' : ''
                }`}
               />
            </button>

            <div id="product-materials" className="store-disclosure" data-expanded={isMaterialsOpen} inert={!isMaterialsOpen}>
              <div className="store-disclosure-clip">
                <div className="@container flex min-w-0 flex-col gap-3 px-4 pb-4 font-body-sm text-xs text-on-surface-variant sm:gap-4 sm:px-6 sm:pb-6">
                  <div className="rounded-lg bg-surface-container-low p-3 sm:p-4">
                    <h3 className="font-label-md text-xs font-bold text-on-surface mb-1">
                      {product.composition}
                    </h3>
                    <p>{product.details.join('. ')}.</p>
                    {attributes.length > 0 && (
                      <dl className="mt-3 grid gap-1">
                        {attributes.map(([label, value]) => (
                          <div key={label} className="flex flex-wrap gap-x-2 gap-y-0.5">
                            <dt className="font-semibold">{label}</dt>
                            <dd>{String(value)}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 font-label-sm text-[11px] text-on-surface-variant @md:grid-cols-2">
                    {product.careInstructions.map((inst, i) => (
                      <div key={i} className="flex items-start gap-2 rounded-md bg-surface-container-low px-3 py-2.5">
                        <CircleCheck size={16} aria-hidden="true" className="shrink-0 text-primary" />
                        <span>{inst}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sizing Accordion */}
          <div className="rounded-xs bg-surface-container-lowest overflow-hidden">
            <button
              className="flex w-full flex-wrap items-center justify-between gap-2 p-4 text-left sm:p-6"
              aria-expanded={isGuideOpen} aria-controls="product-sizing"
              onClick={() => setIsGuideOpen(open => !open)}
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-secondary-fixed flex items-center justify-center text-on-secondary-fixed">
                  <Ruler size={18} aria-hidden="true" />
                </span>
                <span className="font-label-lg text-sm font-semibold text-on-surface">Guía de tallas</span>
              </div>
              <ChevronDown size={19} aria-hidden="true"
                className={`text-on-surface-variant transition-transform duration-300 ${
                  isGuideOpen ? 'rotate-180' : ''
                }`}
               />
            </button>

            <div id="product-sizing" className="store-disclosure" data-expanded={isGuideOpen} inert={!isGuideOpen}>
              <div className="store-disclosure-clip">
                <div className="flex min-w-0 flex-col gap-3 px-4 pb-4 font-body-sm text-xs text-on-surface-variant sm:gap-4 sm:px-6 sm:pb-6">
                  <p className="font-body-sm text-xs">
                    Corte drapeado 'Boxy Slouch'. Recomendamos tu talla habitual para look editorial amplio o una talla menor para ajuste regular.
                  </p>
                  <div className="overflow-x-auto rounded-lg bg-surface-container-low p-2 sm:p-3">
                    <table className="w-full text-left font-body-sm text-xs [&_:is(th,td)]:px-2 [&_:is(th,td)]:py-2 sm:[&_:is(th,td)]:px-3">
                      <thead>
                        <tr className="border-b border-outline-variant/30 font-label-sm text-[11px] text-on-surface">
                          <th className="font-bold">Talla</th>
                          <th>Pecho</th>
                          <th>Largo</th>
                          <th>Manga</th>
                        </tr>
                      </thead>
                      <tbody className="text-on-surface-variant font-body-sm">
                        {product.measurements.map((m) => {
                          const isCurrent = m.size === selectedSize;
                          return (
                            <tr key={m.size} className={isCurrent ? 'bg-primary-fixed/30 font-semibold' : ''}>
                              <td className="font-semibold text-on-surface">
                                {m.size} {isCurrent && '(Actual)'}
                              </td>
                              <td>{m.chest}</td>
                              <td>{m.length}</td>
                              <td>{m.sleeve}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Verified Text-Only Customer Reviews Section (CA-20 & CA-21 compliant) */}
        <section className="p-4 sm:p-6 rounded-xs bg-surface-container-lowest flex flex-col gap-space-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col">
              <h3 className="font-headline-sm text-base font-semibold text-on-surface">Reseñas de la Comunidad</h3>
              <span className="font-body-sm text-xs text-on-surface-variant">
                {productReviews.filter(review => review.verifiedOrder).length} reseñas verificadas
              </span>
            </div>
            {averageRating && <div className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container-high">
              <span className="font-headline-sm text-base font-bold text-on-surface">{averageRating}</span>
              <Star size={17} className="text-primary" aria-hidden="true" />
            </div>}
          </div>

          {/* Rating Breakdown Bars */}
          {productReviews.length > 0 && <div className="flex flex-col gap-1.5 p-space-sm rounded-lg bg-surface-container-low">
            {[5, 4, 3, 2, 1].map(stars => {
              const percent = Math.round(productReviews.filter(review => review.rating === stars).length * 100 / productReviews.length);
              return <div key={stars} className="flex flex-wrap items-center gap-2 font-label-sm text-[11px]">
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
              <article key={rev.id} className="p-space-md rounded-lg bg-surface-container-low flex flex-col gap-2 border border-outline-variant/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-label-md text-xs font-semibold text-on-surface">{rev.author}</span>
                    {rev.verifiedOrder && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-primary-fixed/40 text-on-primary-fixed-variant font-label-sm text-[10px]">
                        <ShieldCheck size={13} aria-hidden="true" />
                        Verificado
                      </span>
                    )}
                  </div>
                  <span className="font-label-sm text-[11px] text-on-surface-variant">
                    {new Date(rev.date).toLocaleDateString('es-MX')}
                  </span>
                </div>

                <div className="flex items-center text-primary text-xs" role="img" aria-label={`${rev.rating} de 5 estrellas`}>
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star key={idx} size={15} fill={idx < rev.rating ? "currentColor" : "none"} aria-hidden="true" />
                  ))}
                </div>

                <p className="font-body-md text-xs text-on-surface leading-snug">"{rev.text}"</p>
                <span className="font-label-sm text-[10px] text-on-surface-variant">{rev.variantInfo}</span>
              </article>
            ))}
          </div>

          {/* Write Review Button */}
          <button
            aria-haspopup="dialog"
            onClick={() => setIsWriteReviewOpen(true)}
            className="w-full py-3 rounded-lg bg-surface-container-low text-on-surface hover:bg-surface-container font-label-md text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer border border-outline-variant/30"
          >
            <MessageSquare size={18} aria-hidden="true" />
            Escribir una reseña
          </button>
        </section>
        </div>
      </div>

      {isZoomed && (
        <Modal labelledBy="product-photo-title" onClose={() => setIsZoomed(false)}
          className="product-zoom-dialog m-auto rounded-xs bg-surface-container-lowest p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 id="product-photo-title" className="min-w-0 wrap-anywhere font-semibold">{product.name}</h2>
            <ModalCloseButton label="Cerrar foto ampliada" />
          </div>
          <ProductImage src={product.images[currentSlide]} alt={`${product.name}, foto ${currentSlide + 1}`}
            loading="eager" className="product-zoom-image" />
        </Modal>
      )}

      {/* Write Review Modal */}
      {isWriteReviewOpen && (
        <Modal labelledBy="review-dialog-title" onClose={closeReview} dismissible={!isReviewSubmitting}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl bg-surface-container-lowest text-on-surface shadow-lifted">
            <div className="review-dialog-header flex items-center justify-between gap-2 border-b border-outline-variant/40 px-4 py-3 sm:px-6">
              <h3 id="review-dialog-title" className="font-headline-sm text-base font-semibold text-on-surface">Escribir reseña</h3>
              <ModalCloseButton label="Cerrar reseña" disabled={isReviewSubmitting} />
            </div>

            <div className="p-4 sm:px-6 sm:pb-6">
            {reviewSuccess ? (
              <div role="status" className="text-center py-6">
                <CircleCheck size={28} className="mx-auto mb-2 text-secondary" aria-hidden="true" />
                <p className="font-headline-sm text-sm font-semibold text-on-surface">¡Gracias por tu reseña!</p>
                <p className="font-body-sm text-xs text-on-surface-variant mt-1">
                  Gracias por compartir tu experiencia. Revisaremos tu reseña antes de publicarla.
                </p>
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="flex flex-col gap-3">
                {reviewError && (
                  <div role="alert" className="p-2.5 rounded-lg bg-error-container text-on-error-container text-xs">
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
                  <label htmlFor="review-author" className="font-label-md text-xs text-on-surface block mb-1">Tu nombre</label>
                  <input
                    id="review-author" value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    placeholder="Ej. Mateo R."
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low text-base border border-outline"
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
                        onClick={() => setReviewRating(star)} aria-label={`${star} de 5 estrellas`} aria-pressed={star === reviewRating}
                        className="min-h-11 min-w-11"
                      >
                        <Star size={22} fill={star <= reviewRating ? "currentColor" : "none"} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="review-text" className="font-label-md text-xs text-on-surface block mb-1">
                    Tu opinión (máximo 1,000 caracteres)
                  </label>
                  <textarea
                    id="review-text" value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    maxLength={1000}
                    rows={4}
                    placeholder="Cuéntanos cómo te quedó la prenda"
                    className="w-full px-3 py-2 rounded-lg bg-surface-container-low text-base border border-outline"
                    required
                  />
                  <span className="text-[10px] text-on-surface-variant float-right">
                    {reviewText.length}/1000
                  </span>
                </div>

                <div className="flex gap-2 pt-2">
                  <ModalDismissButton
                    disabled={isReviewSubmitting}
                    className="store-button flex-1"
                  >
                    Cancelar
                  </ModalDismissButton>
                  <button
                    type="submit"
                    disabled={isReviewSubmitting}
                    className="store-button store-button-primary flex-1"
                  >
                    Enviar Reseña
                  </button>
                </div>
              </form>
            )}
          </div>
        </Modal>
      )}

    </div>
  );
};




