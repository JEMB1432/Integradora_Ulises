import { Heart } from 'lucide-react';
import type { Product } from '../../types';
import { ProductCard, type ProductCardActions } from '../catalog/ProductCard';

export function WishlistScreen({ products, onExplore, ...actions }: ProductCardActions & {
  products: Product[];
  onExplore: () => void;
}) {
  const savedProducts = products.filter(product => product.active && actions.wishlist.includes(product.id));

  return <section className="store-container store-section">
    <div className="store-section-heading">
      <h1>Favoritos</h1>
      <p>{savedProducts.length === 1 ? '1 prenda guardada' : `${savedProducts.length} prendas guardadas`}</p>
    </div>
    {savedProducts.length ? (
      <ul className="product-grid">
        {savedProducts.map(product => <li key={product.id}><ProductCard product={product} {...actions} /></li>)}
      </ul>
    ) : (
      <div className="store-empty">
        <Heart aria-hidden="true" />
        <h2>Tus favoritos aparecerán aquí</h2>
        <p>Toca el corazón de una prenda para guardarla.</p>
        <button type="button" className="store-button store-button-primary" onClick={onExplore}>Explorar catálogo</button>
      </div>
    )}
  </section>;
}

