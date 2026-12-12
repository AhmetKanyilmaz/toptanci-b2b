/* eslint-disable @next/next/no-img-element */
import { withBasePath } from '../lib/demoClient';
import { Product } from '../store/catalogStore';

export default function ProductVisual({
  product,
  className = '',
  compact = false,
}: {
  product: Product;
  className?: string;
  compact?: boolean;
}) {
  return product.imageUrl ? (
    <img
      src={withBasePath(product.imageUrl)}
      alt={product.name}
      className={`absolute inset-0 h-full w-full object-contain ${compact ? 'p-0.5' : 'p-4'} ${className}`}
    />
  ) : (
    <span className={`text-xs text-slate-400 ${className}`}>Görsel yok</span>
  );
}
