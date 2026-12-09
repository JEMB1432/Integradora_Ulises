import { useId } from 'react';
import type { ProductVariant } from '../../types';

export function VariantFields({ variants, size, color, onSize, onColor }: {
  variants: ProductVariant[];
  size: string;
  color: string;
  onSize: (size: string) => void;
  onColor: (color: string) => void;
}) {
  const id = useId();
  const sizes = [...new Set(variants.map(variant => variant.size))];
  const forSize = variants.filter(variant => variant.size === size);
  const colors = [...new Set(forSize.map(variant => variant.color))];
  return <div className="grid grid-cols-2 gap-3">
    <label className="grid min-w-0 gap-1 text-sm font-semibold" htmlFor={`${id}-size`}>
      Talla
      <select id={`${id}-size`} value={size} required onChange={event => onSize(event.target.value)}
        className="store-select w-full min-w-0 rounded-lg border border-outline bg-surface-container-lowest px-2 text-base">
        <option value="">Elige talla</option>
        {sizes.map(option => {
          const available = variants.some(variant => variant.size === option && variant.stock > 0);
          return <option key={option} value={option} disabled={!available}>{option}{!available && ' · Agotada'}</option>;
        })}
      </select>
    </label>
    <label className="grid min-w-0 gap-1 text-sm font-semibold" htmlFor={`${id}-color`}>
      Color
      <select id={`${id}-color`} value={color} required disabled={!size}
        onChange={event => onColor(event.target.value)}
        className="store-select w-full min-w-0 rounded-lg border border-outline bg-surface-container-lowest px-2 text-base disabled:opacity-70">
        <option value="">{size ? 'Elige color' : 'Elige talla primero'}</option>
        {colors.map(option => {
          const available = forSize.some(variant => variant.color === option && variant.stock > 0);
          return <option key={option} value={option} disabled={!available}>{option}{!available && ' · Agotado'}</option>;
        })}
      </select>
    </label>
  </div>;
}

