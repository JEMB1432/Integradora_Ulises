import React, { useEffect, useState } from 'react';
import type { Product, ProductVariant } from '../../types';
import { AdminProduct, registerAdminVariant, saveAdminCost, saveAdminProduct, saveAdminStock, saveCategoryFilters } from '../../data/orderApi';
import { loadCategories, type CatalogCategory } from '../../data/catalogApi';

const input = 'w-full rounded-lg border border-outline-variant/40 bg-surface-container-lowest p-2';
const button = 'rounded-full bg-primary px-3 py-2 font-semibold text-on-primary disabled:opacity-50';
const emptyProduct: Product = {
  id: '', slug: '', name: '', category: '', categoryLabel: '', brandLine: '', collection: '', priceMxn: 0,
  description: '', composition: '', details: [], careInstructions: [], images: [], colors: [], sizes: [],
  measurements: [], rating: 0, reviewCount: 0, active: false,
};

interface Props {
  products: AdminProduct[];
  onSaved: (product: AdminProduct) => void;
  onReload: () => void;
  onError: (error: unknown) => void;
}

export function AdminInventory({ products, onSaved, onReload, onError }: Props) {
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(action: () => Promise<AdminProduct>) {
    if (busy) return;
    setBusy(true);
    try {
      onSaved(await action());
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  }

  function saveVariant(entry: AdminProduct, variant: ProductVariant): AdminProduct {
    return { ...entry, variants: [...entry.variants.filter(item => item.sku !== variant.sku), variant]
      .sort((left, right) => left.sku.localeCompare(right.sku)) };
  }

  return <div className="grid gap-3">
    <div className="flex flex-wrap justify-between gap-2">
      <h3 className="text-sm font-semibold">Inventario por SKU</h3>
      <div className="flex gap-2">
        <button type="button" onClick={onReload} disabled={busy} className="px-3 font-semibold text-primary">Actualizar</button>
        <button type="button" className={button} disabled={busy}
          onClick={() => setEditing({ product: emptyProduct, variants: [], unitCostMxn: null })}>Nueva ficha</button>
      </div>
    </div>
    <CategoryFilters categoryCount={new Set(products.map(entry => entry.product.category)).size} />
    {editing && <ProductForm key={editing.product.id} product={editing.product} busy={busy}
      onCancel={() => setEditing(null)} onSave={product => void save(async () => {
        const stored = await saveAdminProduct(product, !editing.product.id);
        setEditing(null);
        return { ...editing, product: stored };
      })} />}
    {products.map(entry => {
      const { product, variants, unitCostMxn } = entry;
      return <article key={product.id} className="grid gap-3 rounded-xl border border-outline-variant/30 bg-surface-container-low p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong>{product.name}</strong>
            <p className="text-on-surface-variant">{product.categoryLabel} · {product.active ? 'Visible' : 'Oculto'}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={busy} className="font-semibold text-primary" onClick={() => setEditing(entry)}>Editar ficha</button>
            <button type="button" disabled={busy} className={button} onClick={() => void save(async () => ({
              ...entry, product: await saveAdminProduct({ ...product, active: !product.active }, false),
            }))}>{product.active ? 'Ocultar' : 'Publicar'}</button>
          </div>
        </div>
        {variants.map(variant => <form key={`${variant.sku}:${variant.stock}`} className="grid grid-cols-[1fr_auto_auto] items-center gap-2"
          onSubmit={event => {
            event.preventDefault();
            const value = Number(new FormData(event.currentTarget).get('stock'));
            void save(async () => saveVariant(entry, await saveAdminStock(product.id, variant, value)));
          }}>
          <span><strong>{variant.sku}</strong><br />{variant.size} / {variant.color}</span>
          <input aria-label={`Stock disponible de ${variant.sku}`} name="stock" type="number" min="0" max="1000000"
            required defaultValue={variant.stock} className={`${input} max-w-24`} />
          <button className={button} disabled={busy}>Guardar stock</button>
        </form>)}
        <details className="rounded-lg bg-surface-container-lowest p-2">
          <summary className="cursor-pointer font-semibold text-primary">Registrar SKU</summary>
          <form className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void save(async () => saveVariant(entry, await registerAdminVariant(product.id, String(data.get('sku')).trim(), {
              size: String(data.get('size')), color: String(data.get('color')), stock: Number(data.get('stock')),
            })));
          }}>
            <label>SKU<input className={input} name="sku" required maxLength={191} /></label>
            <label>Talla<select className={input} name="size">{product.sizes.map(size => <option key={size.size}>{size.size}</option>)}</select></label>
            <label>Color<select className={input} name="color">{product.colors.map(color => <option key={color.name}>{color.name}</option>)}</select></label>
            <label>Stock inicial<input className={input} name="stock" type="number" min="0" max="1000000" defaultValue={0} required /></label>
            <button className={button} disabled={busy}>Registrar SKU</button>
          </form>
        </details>
        <form key={unitCostMxn ?? 'unknown'} className="flex items-end gap-2" onSubmit={event => {
          event.preventDefault();
          const value = String(new FormData(event.currentTarget).get('cost'));
          const unitCostMxn = value === '' ? null : Number(value);
          void save(async () => {
            await saveAdminCost(product.id, unitCostMxn);
            return { ...entry, unitCostMxn };
          });
        }}>
          <label>Costo unitario interno (MXN)<input className={input} name="cost" type="number" min="0" step="0.01"
            defaultValue={unitCostMxn ?? ''} placeholder="Sin configurar" /></label>
          <button className={button} disabled={busy}>Guardar costo</button>
        </form>
      </article>;
    })}
  </div>;
}

const PRODUCT_FIELDS = [
  ['name', 'Nombre'], ['slug', 'Slug'], ['category', 'Código de categoría'], ['categoryLabel', 'Nombre de categoría'],
  ['brandLine', 'Línea'], ['collection', 'Colección'], ['description', 'Descripción'], ['composition', 'Composición'],
] as const;

function ProductForm({ product, busy, onSave, onCancel }: {
  product: Product;
  busy: boolean;
  onSave: (product: Product) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState('');
  const lines = (value: string) => value.split('\n').map(line => line.trim()).filter(Boolean);
  return <form className="grid gap-3 rounded-xl border border-outline-variant/30 p-3" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? '').trim();
    const colors = lines(value('colors')).map(line => {
      const [name = '', hex = '', accentHex] = line.split('|').map(part => part.trim());
      return { name, hex, accentHex, available: false };
    });
    const sizes = lines(value('sizes')).map(line => {
      const [size, label] = line.split('|').map(part => part.trim());
      return { size, label: label || size, stock: 0 };
    });
    const images = lines(value('images'));
    if (!colors.length || colors.some(color => !color.name || !/^#[0-9a-f]{6}$/i.test(color.hex)
        || (color.accentHex && !/^#[0-9a-f]{6}$/i.test(color.accentHex)))
        || new Set(colors.map(color => color.name)).size !== colors.length
        || !sizes.length || sizes.some(size => !size.size) || new Set(sizes.map(size => size.size)).size !== sizes.length
        || !images.length || images.some(image => !/^https?:\/\/[^\s]+$|^\/(?!\/)[^\s]+$/i.test(image))) {
      setError('Registra tallas y colores únicos, códigos hexadecimales válidos y al menos una URL de imagen.');
      return;
    }
    setError('');
    const fields = Object.fromEntries(PRODUCT_FIELDS.map(([key]) => [key, value(key)]));
    let attributes: Product['attributes'];
    try {
      attributes = JSON.parse(value('attributes') || '{}');
      if (!attributes || Array.isArray(attributes) || typeof attributes !== 'object') throw new Error();
    } catch {
      setError('Los atributos deben ser un objeto JSON con sus claves y valores.');
      return;
    }
    onSave({ ...product, ...fields, id: product.id || value('id'), priceMxn: Number(value('priceMxn')),
      images, colors, sizes, attributes });
  }}>
    <h4 className="text-sm font-bold">{product.id ? 'Editar ficha' : 'Crear borrador'}</h4>
    {error && <p role="alert" className="text-error">{error}</p>}
    <div className="grid gap-2 sm:grid-cols-2">
      <label>ID<input name="id" className={input} defaultValue={product.id} readOnly={!!product.id}
        pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={191} required /></label>
      {PRODUCT_FIELDS.map(([name, label]) => <label key={name}>{label}<input name={name} defaultValue={product[name]}
        className={input} pattern={name === 'category' || name === 'slug' ? '[a-z0-9]+(-[a-z0-9]+)*' : undefined}
        required={!['collection', 'description', 'composition'].includes(name)} /></label>)}
      <label>Precio (MXN)<input name="priceMxn" type="number" min="0" step="0.01" defaultValue={product.priceMxn}
        className={input} required /></label>
    </div>
    <label>Imágenes, una URL por línea<textarea name="images" defaultValue={product.images.join('\n')} className={input} required /></label>
    <label>Colores, uno por línea con formato nombre | #hex | #acento opcional
      <textarea name="colors" defaultValue={product.colors.map(({ name, hex, accentHex }) => [name, hex, accentHex].filter(Boolean).join(' | ')).join('\n')}
        className={input} required />
    </label>
    <label>Tallas, una por línea con formato talla | descripción opcional
      <textarea name="sizes" defaultValue={product.sizes.map(size => [size.size, size.label].filter(Boolean).join(' | ')).join('\n')}
        className={input} required />
    </label>
    <label>Atributos de la ficha (JSON)
      <textarea name="attributes" className={input} defaultValue={JSON.stringify(product.attributes ?? {}, null, 2)} />
    </label>
    <div className="flex gap-3">
      <button type="button" className="px-3 font-semibold" disabled={busy} onClick={onCancel}>Cancelar</button>
      <button className={button} disabled={busy}>Guardar ficha</button>
    </div>
  </form>;
}

function CategoryFilters({ categoryCount }: { categoryCount: number }) {
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [active, setActive] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const category = categories.find(entry => entry.id === active);

  useEffect(() => {
    const controller = new AbortController();
    loadCategories(controller.signal).then(setCategories).catch(error => {
      if (!controller.signal.aborted) setMessage(error.message);
    });
    return () => controller.abort();
  }, [categoryCount]);

  return <section className="grid gap-2 rounded-xl border border-outline-variant/30 p-3">
    <label>Filtros por categoría
      <select className={input} value={active} onChange={event => {
        setActive(event.target.value);
        setMessage('');
      }}>
        <option value="">Elige una categoría</option>
        {categories.map(entry => <option value={entry.id} key={entry.id}>{entry.name}</option>)}
      </select>
    </label>
    {category && <form key={category.id} className="grid gap-2" onSubmit={async event => {
      event.preventDefault();
      const lines = String(new FormData(event.currentTarget).get('filters') ?? '').split('\n').filter(line => line.trim());
      const entries = lines.map(line => line.split('|').map(part => part.trim()));
      if (entries.some(([key, label, extra]) => !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(key) || !label || extra)
          || new Set(entries.map(([key]) => key)).size !== entries.length) {
        setMessage('Usa una clave única y una etiqueta por línea, separadas por |.');
        return;
      }
      setBusy(true);
      try {
        const updated = await saveCategoryFilters(category.id, Object.fromEntries(entries));
        setCategories(previous => previous.map(entry => entry.id === updated.id ? updated : entry));
        setMessage('Filtros guardados.');
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'No se pudieron guardar los filtros.');
      } finally {
        setBusy(false);
      }
    }}>
      <label>Una clave de atributo y su etiqueta por línea (clave | etiqueta)
        <textarea className={input} name="filters"
          defaultValue={Object.entries(category.filters).map(([key, label]) => `${key} | ${label}`).join('\n')} />
      </label>
      <button className={button} disabled={busy}>Guardar filtros</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>;
}
