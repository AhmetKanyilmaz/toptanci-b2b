import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type CartItem = {
  id: string
  name: string
  price: number
  quantity: number
}

type CartState = {
  items: CartItem[]
  addItem: (item: CartItem) => void
  updateQuantity: (id: string, quantity: number) => void
  removeItem: (id: string) => void
  clearCart: () => void
  totalPrice: () => number
}

export const useCartStore = create<CartState>()(persist((set, get) => ({
  items: [],
  
  // Ürünü sepete ekleme veya miktarını artırma
  addItem: (newItem) => set((state) => {
    const existingItem = state.items.find(item => item.id === newItem.id)
    if (existingItem) {
      return {
        items: state.items.map(item => 
          item.id === newItem.id 
            ? { ...item, quantity: item.quantity + 1 } 
            : item
        )
      }
    }
    return { items: [...state.items, { ...newItem, quantity: 1 }] }
  }),

  updateQuantity: (id, quantity) => set((state) => ({
    items: quantity <= 0
      ? state.items.filter(item => item.id !== id)
      : state.items.map(item => item.id === id ? { ...item, quantity } : item)
  })),

  // Ürünü sepetten silme
  removeItem: (id) => set((state) => ({
    items: state.items.filter(item => item.id !== id)
  })),

  // Sepeti tamamen boşaltma
  clearCart: () => set({ items: [] }),

  // Toplam fiyatı hesaplama
  totalPrice: () => {
    const { items } = get()
    return items.reduce((total, item) => total + (item.price * item.quantity), 0)
  }
}), {
  name: 'toptantr-cart',
  version: 1,
  skipHydration: true,
}))
