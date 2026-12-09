import { useId } from 'react';
import type { Product, ProductVariant } from '../../types';
import { ColorSwatch } from '../../ui/ColorSwatch';

export function ProductVariantOptions({ product, variants, size, color, onSize, onColor }: {
  product: Product;
  variants: ProductVariant[];
  size: string;
  color: string;
  onSize: (size: string) => void;
  onColor: (color: string) => void;
}) {
  const id = useId();
  const sizes = [...new Set([...product.sizes.map(option => option.size), ...variants.map(variant => variant.size)])];
  const colors = [...new Set([...product.colors.map(option => option.name), ...variants.map(variant => variant.color)])];
  const swatches = new Map(product.colors.map(option => [option.name, option]));
  const isFootwear = product.category === 'calzado';

  return <>
    {colors.length > 0 && (
      <fieldset className="product-options">
        <legend>Color</legend>
        <div className="product-option-list">
          {colors.map(option => {
            const available = variants.some(variant => variant.size === size && variant.color === option && variant.stock > 0);
            const swatch = swatches.get(option);
            return <label className="product-option" key={option}>
              <input className="sr-only" type="radio" name={`${id}-color`} value={option} checked={option === color}
                disabled={!available} onChange={() => onColor(option)} />
              {swatch && <ColorSwatch hex={swatch.hex} accentHex={swatch.accentHex} />}
              <span className="product-option-label">{option}</span>
              {!available && <span className="sr-only"> agotado para la talla seleccionada</span>}
            </label>;
          })}
        </div>
      </fieldset>
    )}
    {sizes.length > 0 && (
      <fieldset className="product-options">
        <legend>{isFootwear ? 'Talla MX' : 'Talla'}</legend>
        <div className="product-option-list">
          {sizes.map(option => {
            const available = variants.some(variant => variant.size === option && variant.stock > 0);
            return <label className="product-option" key={option}>
              <input className="sr-only" type="radio" name={`${id}-size`} value={option} checked={option === size}
                disabled={!available} onChange={() => onSize(option)} />
              <span className="product-option-label">{isFootwear ? option.replace(/\s+MX$/i, '') : option}</span>
              {!available && <span className="sr-only"> agotada</span>}
            </label>;
          })}
        </div>
      </fieldset>
    )}
  </>;
}
