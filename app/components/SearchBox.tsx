'use client';

import { useState } from 'react';
import { CATEGORIES, Category, Product } from '../store/catalogStore';
import ProductVisual from './ProductVisual';

type SearchBoxProps = {
  value: string;
  onChange: (value: string) => void;
  products: Product[];
  onProduct: (product: Product) => void;
  onCategory: (category: Category) => void;
};

export default function SearchBox({ value, onChange, products, onProduct, onCategory }: SearchBoxProps) {
  const [focused, setFocused] = useState(false);
  const query = value.trim().toLocaleLowerCase('tr');

  const results = query
    ? products
        .filter((product) => `${product.name} ${product.category} ${product.subCategory}`.toLocaleLowerCase('tr').includes(query))
        .slice(0, 6)
    : [];

  const categories = query
    ? (Object.keys(CATEGORIES) as Category[]).filter((category) =>
        `${category} ${CATEGORIES[category].join(' ')}`.toLocaleLowerCase('tr').includes(query)
      )
    : [];

  return (
    <div className="relative flex-1">
      <input
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => window.setTimeout(() => setFocused(false), 150)}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) onProduct(results[0]);
        }}
        className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-5 py-3 pr-12 text-sm outline-none focus:border-[#f5b800]"
        placeholder="Ürün, kategori veya alt kategori ara"
      />
      <span className="absolute right-4 top-3 text-xl">⌕</span>
      {focused && query && (
        <div className="absolute left-0 right-0 top-full z-[120] mt-2 max-h-80 overflow-auto rounded-2xl border bg-white p-2 shadow-2xl">
          {categories.map((category) => (
            <button
              key={category}
              onMouseDown={() => onCategory(category)}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-black hover:bg-amber-50"
            >
              <span>{category}</span>
              <span className="text-[10px] text-slate-400">Kategori →</span>
            </button>
          ))}
          {results.map((product) => (
            <button
              key={product.id}
              onMouseDown={() => onProduct(product)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-slate-50"
            >
              <span className="relative h-10 w-10 shrink-0 rounded-lg bg-slate-50">
                <ProductVisual product={product} compact />
              </span>
              <span>
                <b className="block text-xs">{product.name}</b>
                <small className="text-[10px] text-slate-400">
                  {product.category} · {product.subCategory}
                </small>
              </span>
            </button>
          ))}
          {!categories.length && !results.length && (
            <p className="p-4 text-center text-xs text-slate-500">Sonuç bulunamadı.</p>
          )}
        </div>
      )}
    </div>
  );
}
