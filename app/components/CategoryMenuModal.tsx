'use client';

import { CATEGORIES, Category, Product } from '../store/catalogStore';
import ProductVisual from './ProductVisual';

type CategoryMenuModalProps = {
  menuCategory: Category;
  menuSubCategory: string;
  products: Product[];
  onHoverSubCategory: (sub: string) => void;
  onSelectSubCategory: (category: Category, sub: string) => void;
  onSelectCategory: (category: Category) => void;
  onSelectProduct: (product: Product) => void;
  onClose: () => void;
};

export default function CategoryMenuModal({
  menuCategory,
  menuSubCategory,
  products,
  onHoverSubCategory,
  onSelectSubCategory,
  onSelectCategory,
  onSelectProduct,
  onClose,
}: CategoryMenuModalProps) {
  const subProducts = products.filter(
    (product) => product.category === menuCategory && product.subCategory === menuSubCategory
  );

  return (
    <div className="fixed inset-0 z-[90] bg-black/55 p-3 pt-28 backdrop-blur-sm sm:p-8 sm:pt-36" onMouseDown={onClose}>
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="mx-auto max-h-[75vh] max-w-6xl overflow-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-8"
      >
        <div className="flex items-center justify-between border-b pb-4">
          <h2 className="text-2xl font-black">{menuCategory}</h2>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xl">
            ×
          </button>
        </div>

        <div className="mt-5 grid gap-6 md:grid-cols-[260px_1fr]">
          <div className="space-y-2">
            {CATEGORIES[menuCategory].map((sub) => (
              <button
                key={sub}
                onMouseEnter={() => onHoverSubCategory(sub)}
                onClick={() => onSelectSubCategory(menuCategory, sub)}
                className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-bold ${
                  menuSubCategory === sub ? 'bg-amber-50 text-amber-700' : 'bg-slate-50 hover:bg-slate-100'
                }`}
              >
                {sub}
                <span>›</span>
              </button>
            ))}
          </div>

          <div>
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-black">{menuSubCategory}</h3>
              <button onClick={() => onSelectCategory(menuCategory)} className="text-xs font-black text-amber-600">
                Tümünü Gör →
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
              {subProducts.slice(0, 6).map((product) => (
                <button
                  key={product.id}
                  onClick={() => onSelectProduct(product)}
                  className="rounded-xl border p-3 text-left hover:border-amber-300"
                >
                  <span className="relative mx-auto block aspect-square max-h-28">
                    <ProductVisual product={product} />
                  </span>
                  <b className="mt-2 line-clamp-2 block text-xs">{product.name}</b>
                </button>
              ))}
              {!subProducts.length && (
                <p className="col-span-full rounded-xl bg-slate-50 p-8 text-center text-xs text-slate-500">
                  Bu alt kategoride henüz ürün yok.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
