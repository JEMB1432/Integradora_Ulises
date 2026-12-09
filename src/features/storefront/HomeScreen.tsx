import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, PackageSearch, Truck } from 'lucide-react';
import type { Product } from '../../types';
import { ProductCard, type ProductCardActions } from '../catalog/ProductCard';

interface HomeScreenProps extends ProductCardActions {
  products: Product[];
  catalogStatus: 'loading' | 'ready' | 'error';
  onRetryCatalog: () => void;
  onExploreCatalog: (category?: string) => void;
  onOpenDapInfo: () => void;
  onTrackOrderClick: () => void;
}

export function HomeScreen({ products, catalogStatus, onRetryCatalog, onExploreCatalog, onOpenDapInfo,
  onTrackOrderClick, ...cardActions }: HomeScreenProps) {
  const categories = new Map(products.filter(product => product.active).map(product =>
    [product.category, product.categoryLabel]));
  const activeProducts = products.filter(product => product.active);
  const curated = activeProducts.filter(product => product.featuredInHome);
  const featured = curated.length ? curated : activeProducts.slice(0, 8);
  const rail = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const list = rail.current;
    if (!list) return;
    function updateEdges() {
      if (!list) return;
      setEdges({ start: list.scrollLeft <= 2, end: list.scrollLeft + list.clientWidth >= list.scrollWidth - 2 });
    }
    const observer = new ResizeObserver(updateEdges);
    observer.observe(list);
    list.addEventListener('scroll', updateEdges, { passive: true });
    updateEdges();
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', updateEdges);
    };
  }, [featured.length]);

  function scrollRail(direction: number) {
    const list = rail.current;
    const firstItem = list?.firstElementChild;
    if (!list || !firstItem) return;
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    list.scrollBy({
      left: direction * (firstItem.getBoundingClientRect().width + gap),
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  return (
    <>
      <section className="campaign dark-surface" aria-labelledby="campaign-title">
        <div className="store-container campaign-layout">
          <div className="campaign-copy">
            <h1 id="campaign-title">Conexión Andes &amp; Trópico</h1>
            <p>Siluetas amplias, texturas y capas. Una colección de streetwear latinoamericano.</p>
            <button className="store-button store-button-primary" type="button" onClick={() => onExploreCatalog()}>
              Explorar catálogo <ArrowUpRight size={19} aria-hidden="true" />
            </button>
          </div>
          <picture className="campaign-visual">
            <source media="(max-width: 767px)" srcSet="/assets/editorial/andes-tropico-mobile-v1.webp" />
            <img src="/assets/editorial/andes-tropico-v1.webp" width="1440" height="1080" fetchPriority="high"
              alt="Retrato editorial con sobrecamisa gris amplia sobre un fondo de concreto oscuro" />
          </picture>
        </div>
      </section>

      <section className="store-container editorial-layout" aria-labelledby="editorial-title">
        <div className="editorial-visual">
          <img src="/assets/editorial/andes-tropico-editorial-v1.webp" loading="lazy" decoding="async" width="1200" height="900"
            alt="Modelo con ropa de silueta amplia en un patio de concreto iluminado de lado" />
        </div>
        <div className="editorial-copy">
          <h2 id="editorial-title">Texturas y siluetas de la colección</h2>
          <p>La colección lleva el volumen de los cortes amplios y la textura del tejido a prendas para usar en capas o por separado.</p>
          {categories.size > 0 && <ul className="category-links" aria-label="Explorar por categoría">
            {[...categories].map(([id, label]) => <li key={id}>
              <button type="button" className="store-chip" onClick={() => onExploreCatalog(id)}>{label}</button>
            </li>)}
          </ul>}
        </div>
      </section>

      <section className="store-container featured-section" aria-labelledby="featured-title">
        <div className="store-section-heading">
          <h2 id="featured-title">Prendas destacadas</h2>
          <div className="featured-actions">
            <button type="button" className="store-text-button" onClick={() => onExploreCatalog()}>Ver catálogo completo</button>
            {featured.length > 1 && <>
              <button className="icon-button rail-arrow" type="button" aria-label="Prenda anterior"
                aria-controls="featured-list" disabled={edges.start} onClick={() => scrollRail(-1)}>
                <ArrowLeft size={19} aria-hidden="true" />
              </button>
              <button className="icon-button rail-arrow" type="button" aria-label="Prenda siguiente"
                aria-controls="featured-list" disabled={edges.end} onClick={() => scrollRail(1)}>
                <ArrowRight size={19} aria-hidden="true" />
              </button>
            </>}
          </div>
        </div>
        {featured.length > 0 ? <ul id="featured-list" className="featured-rail" ref={rail}>
          {featured.map(product => <li key={product.id}><ProductCard product={product} {...cardActions} /></li>)}
        </ul> : (
          <div className="store-empty">
            {catalogStatus === 'loading' ? <p role="status">Cargando prendas…</p>
              : catalogStatus === 'error' ? <>
                <p role="alert">No pudimos cargar las prendas destacadas.</p>
                <button className="store-text-button" type="button" onClick={onRetryCatalog}>Reintentar</button>
              </> : <p role="status">Aún no hay prendas disponibles.</p>}
          </div>
        )}
      </section>

      <footer className="store-container store-help">
        <div>
          <Truck aria-hidden="true" />
          <div><h2>Envíos y aduana</h2><p>Consulta el costo de envío y los posibles cargos de importación al cotizar.</p>
            <button className="store-text-button" type="button" onClick={onOpenDapInfo}>Ver condiciones de envío</button>
          </div>
        </div>
        <div>
          <PackageSearch aria-hidden="true" />
          <div><h2>Rastrea tu pedido</h2><p>Ten a mano tu número de pedido y el correo de tu compra.</p>
            <button className="store-text-button" type="button" onClick={onTrackOrderClick}>Consultar un pedido</button>
          </div>
        </div>
      </footer>
    </>
  );
}

