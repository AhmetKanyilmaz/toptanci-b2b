import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { calculateCartTotal } from '../lib/pricing';

export type CartItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
};

type CartState = {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  totalPrice: () => number;
};

const MAX_CART_QUANTITY = 9999;

function normalizeQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(MAX_CART_QUANTITY, Math.max(1, Math.floor(quantity)));
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      // Ürünü sepete ekleme veya miktarını artırma
      addItem: (newItem) =>
        set((state) => {
          if (!newItem.id || !Number.isFinite(newItem.price) || newItem.price < 0) {
            return state;
          }
          const addQty = normalizeQuantity(newItem.quantity);
          const existingItem = state.items.find((item) => item.id === newItem.id);
          if (existingItem) {
            const nextQty = Math.min(MAX_CART_QUANTITY, existingItem.quantity + addQty);
            return {
              items: state.items.map((item) =>
                item.id === newItem.id
                  ? { ...item, price: newItem.price, quantity: nextQty }
                  : item
              ),
            };
          }
          return { items: [...state.items, { ...newItem, quantity: addQty }] };
        }),

      updateQuantity: (id, quantity) =>
        set((state) => {
          if (!Number.isFinite(quantity) || quantity <= 0) {
            return { items: state.items.filter((item) => item.id !== id) };
          }
          const nextQty = normalizeQuantity(quantity);
          return {
            items: state.items.map((item) =>
              item.id === id ? { ...item, quantity: nextQty } : item
            ),
          };
        }),

      // Ürünü sepetten silme
      removeItem: (id) =>
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        })),

      // Sepeti tamamen boşaltma
      clearCart: () => set({ items: [] }),

      // Kuruş bazlı toplam fiyat hesaplama
      totalPrice: () => calculateCartTotal(get().items),
    }),
    {
      name: 'toptantr-cart',
      version: 1,
      skipHydration: true,
    }
  )
);
