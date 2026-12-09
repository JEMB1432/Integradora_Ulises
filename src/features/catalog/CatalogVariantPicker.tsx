import { useEffect, useState, type FormEvent } from 'react';
import { VariantFields } from '../product/VariantFields';
import { loadVariants } from '../../data/catalogApi';
import type { Product, ProductVariant } from '../../types';
import { Modal, ModalCloseButton } from '../../ui/Modal';

export function CatalogVariantPicker({ product, initialSize = '', onClose, onAdd }: {
  product: Product;
  initialSize?: string;
  onClose: () => void;
  onAdd: (product: Product, size: string, color: string) => void;
}) {
  const [variants, setVariants] = useState<ProductVariant[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [size, setSize] = useState(initialSize);
  const [color, setColor] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    loadVariants(product.id, controller.signal).then(items => {
      if (controller.signal.aborted) return;
      setVariants(items);
      setSize(current => items.some(variant => variant.size === current && variant.stock > 0) ? current : '');
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [product.id, attempt]);

  const colors = [...new Set(variants?.filter(variant => variant.size === size && variant.stock > 0).map(variant => variant.color))];

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!colors.includes(color)) return;
    onClose();
    onAdd(product, size, color);
  };

  return (
    <Modal labelledBy="catalog-variant-title" onClose={onClose}
      className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl bg-surface-container-lowest p-5 text-on-surface shadow-lifted">
      <div className="flex items-center justify-between gap-3">
        <h2 id="catalog-variant-title" className="text-lg font-bold">Elige talla y color</h2>
        <ModalCloseButton label="Cerrar selección de variante" />
      </div>
      <p className="mt-2 break-words text-sm text-on-surface-variant">{product.name}</p>
      {error ? (
        <div className="mt-4 space-y-2 text-sm">
          <p role="alert">No pudimos consultar las tallas y colores.</p>
          <button type="button" className="font-semibold text-primary underline underline-offset-2"
            onClick={() => { setError(false); setAttempt(count => count + 1); }}>
            Reintentar
          </button>
        </div>
      ) : variants === null ? (
        <p className="mt-4 text-sm" role="status">Consultando disponibilidad…</p>
      ) : !variants.some(variant => variant.stock > 0) ? (
        <p className="mt-4 text-sm" role="status">Esta prenda está agotada.</p>
      ) : (
        <form className="mt-4 grid gap-4" onSubmit={submit}>
          <VariantFields variants={variants} size={size} color={color}
            onSize={value => { setSize(value); setColor(''); }} onColor={setColor} />
          <button type="submit" disabled={!colors.includes(color)}
            className="store-button store-button-primary">
            Añadir a la bolsa
          </button>
        </form>
      )}
    </Modal>
  );
}

