import { useState } from 'react';
import { Heart } from 'lucide-react';
import type { Product } from '../../types';
import { formatCurrencyDisplay, type SupportedCurrency } from '../../utils/pricing';
import { ProductImage } from '../../ui/ProductImage';
import { ProductBadge } from '../../ui/ProductBadge';
import { ColorSwatch } from '../../ui/ColorSwatch';

export interface ProductCardActions {
  currentCurrency: SupportedCurrency;
  wishlist: string[];
  onSelectProduct: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onChooseVariant: (product: Product, initialSize?: string) => void;
}

export function ProductCard({ product, currentCurrency, wishlist, onSelectProduct, onToggleWishlist,
  onChooseVariant }: ProductCardActions & { product: Product }) {
  const saved = wishlist.includes(product.id);
  const availableSizes = product.sizes.filter(size => size.stock > 0);
  const availableColors = product.colors.filter(color => color.available);
  const isFootwear = product.category === 'calzado';
  const sizeLabel = isFootwear ? 'Tallas MX' : 'Tallas';
  const alternateImage = product.images.find(src => src && src !== product.images[0]);
  const [previewRequested, setPreviewRequested] = useState(false);
  const [loadedPreview, setLoadedPreview] = useState<string>();
  return (
    <article className="product-card" onPointerEnter={event => {
      if (alternateImage && event.pointerType === 'mouse' &&
          matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
        setPreviewRequested(true);
      }
    }}>
      <div className="product-card-media">
        <ProductImage src={product.images[0]} alt="" className="product-card-image" />
        {previewRequested && alternateImage &&
          <img src={alternateImage} alt="" className="product-card-preview" decoding="async"
            data-loaded={loadedPreview === alternateImage} onLoad={() => setLoadedPreview(alternateImage)} />}
        <ProductBadge badge={product.badge} />
        <button type="button" className="icon-button product-card-heart" aria-pressed={saved}
          aria-label={`Favorito: ${product.name}`} onClick={() => onToggleWishlist(product.id)}>
          <Heart size={19} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
        {availableSizes.length > 0 && (
          <div className="product-card-quick" role="group" aria-label={`Agregar rápido: ${product.name}`}>
            <p aria-hidden="true">Agregar rápido</p>
            <div className="product-card-quick-sizes">
              {availableSizes.map(({ size }) => (
                <button type="button" key={size} aria-haspopup="dialog" aria-label={`Elegir color para talla ${size}`}
                  onClick={() => onChooseVariant(product, size)}>{size}</button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="product-card-details">
        <div>
          <p className="product-category">{product.categoryLabel}</p>
          <p className="product-card-name">
            <button type="button" className="product-card-open" onClick={() => onSelectProduct(product)}>
              {product.name}
            </button>
          </p>
          <p className="product-card-price">{formatCurrencyDisplay(product.priceMxn, currentCurrency)}</p>
          {availableColors.length > 0 && (
            <ul className="product-card-colors" role="list" aria-label="Colores disponibles">
              {availableColors.map(({ name, hex, accentHex }) => (
                <li key={name} title={name}>
                  <ColorSwatch hex={hex} accentHex={accentHex} />
                  <span className="sr-only">{name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="product-card-sizing">
          {availableSizes.length === 0 && <p className="product-card-stock">Agotado</p>}
          {product.sizes.length > 0 && <>
            {availableSizes.length > 0 && <p className="product-card-stock" aria-hidden="true">{sizeLabel}</p>}
            <ul className="product-card-sizes" role="list" aria-label={sizeLabel}>
              {product.sizes.map(({ size, stock }) => (
                <li key={size} data-sold-out={stock <= 0}>
                  <span>{isFootwear ? size.replace(/\s+MX$/i, '') : size}</span>
                  {stock <= 0 && <span className="sr-only"> agotada</span>}
                </li>
              ))}
            </ul>
          </>}
        </div>
        <button type="button" className="store-button product-card-buy" disabled={!availableSizes.length} aria-haspopup="dialog"
          aria-label={`Elegir talla y color: ${product.name}`} onClick={() => onChooseVariant(product)}>
          Elegir talla y color
        </button>
      </div>
    </article>
  );
}

