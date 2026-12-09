export function ProductBadge({ badge }: { badge?: string }) {
  if (!badge) return null;
  const tone = badge === 'Últimas piezas' ? 'urgency' : badge === 'Nuevo' ? 'new' : undefined;
  return <span className="product-badge" data-tone={tone}>{badge}</span>;
}
