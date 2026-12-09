import { useState, type ImgHTMLAttributes } from 'react';
import { ImageOff } from 'lucide-react';

type ProductImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> & {
  src?: string;
  alt: string;
};

export function ProductImage({ src, alt, className, loading = 'lazy', ...props }: ProductImageProps) {
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) {
    return <span className={`product-image-fallback ${className ?? ''}`}
      role={alt ? 'img' : undefined} aria-label={alt ? `Imagen no disponible: ${alt}` : undefined}
      aria-hidden={!alt || undefined}>
      <ImageOff size={24} aria-hidden="true" />
    </span>;
  }
  return <img {...props} src={src} alt={alt} loading={loading} decoding="async"
    className={className} onError={() => setFailed(src)} />;
}

