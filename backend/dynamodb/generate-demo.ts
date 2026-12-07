import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { INITIAL_PRODUCTS, INITIAL_REVIEWS } from '../../src/data/mockData';
import type { Product, ProductVariant } from '../../src/types';

const products: Product[] = INITIAL_PRODUCTS.map(product => ({
  ...product,
  images: product.images.map(image => image.replace('lh3.go ogleusercontent.com', 'lh3.googleusercontent.com')),
}));
products.push({
  ...products[0],
  id: 'hoodie-niebla-borrador',
  slug: 'hoodie-niebla-borrador',
  active: false,
});

const variants: ProductVariant[] = products.flatMap(product =>
  product.sizes.flatMap(size => {
    const colors = product.colors.filter(color => color.available);
    return colors.map((color, index) => {
      const isNeblinaArena = product.id === 'playera-boxy-neblina' && color.name === 'Arena Mineral';
      const demoStock = isNeblinaArena ? { S: 0, M: 6 }[size.size] : undefined;
      const hash = createHash('sha256').update(JSON.stringify([product.id, size.size, color.name]));
      return {
        sku: demoStock === undefined ? `DEMO-${hash.digest('hex').slice(0, 24)}`
          : `DEMO-NEBLINA-${size.size}-ARENA`,
        productId: product.id,
        size: size.size,
        color: color.name,
        stock: demoStock ?? (Math.floor(size.stock / colors.length) + Number(index < size.stock % colors.length)),
      };
    });
  }),
);

const reviews = INITIAL_REVIEWS.map((review, index) => ({
  ...review,
  date: new Date(Date.UTC(2026, 11, 3 - 4 * index)).toISOString(),
}));

writeFileSync(new URL('../src/main/resources/catalog/dev-catalog.json', import.meta.url),
  JSON.stringify({ products, variants, reviews }, null, 2) + '\n');
