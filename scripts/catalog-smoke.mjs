import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

const origin = process.env.QUICKUI_SMOKE_ORIGIN ?? 'http://127.0.0.1:8080';

async function get(path) {
  return fetch(new URL(path, origin), { signal: AbortSignal.timeout(5000) });
}

const deadline = Date.now() + 60_000;
while (!(await get('/actuator/health/readiness').catch(() => null))?.ok) {
  if (Date.now() >= deadline) throw new Error('El backend y sus bases no estuvieron disponibles en 60 segundos.');
  await delay(1000);
}

assert.equal((await get('/actuator/health/liveness')).status, 200);
const products = await (await get('/api/catalog/products?categoryId=camisetas')).json();
assert.ok(products.some(product => product.id === 'playera-boxy-neblina'));
const variants = await (await get('/api/catalog/products/playera-boxy-neblina/variants')).json();
assert.ok(variants.some(variant => variant.size === 'S' && variant.color === 'Arena Mineral' && variant.stock === 0));
assert.equal((await get('/api/catalog/products/hoodie-niebla-borrador')).status, 404);
const reviews = await (await get('/api/catalog/products/hoodie-niebla-bogotana/reviews')).json();
assert.ok(Array.isArray(reviews));
console.log('Catálogo local verificado con DynamoDB, MySQL y Flyway.');
