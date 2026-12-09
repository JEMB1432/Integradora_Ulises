import type { ProductColor } from '../types';

export function ColorSwatch({ hex, accentHex }: Pick<ProductColor, 'hex' | 'accentHex'>) {
  return <span className="product-color-swatch" aria-hidden="true" style={{
    backgroundColor: hex,
    backgroundImage: accentHex && accentHex !== hex ? `linear-gradient(135deg, ${hex} 50%, ${accentHex} 50%)` : undefined,
  }} />;
}
