import { create } from 'zustand'

export interface CartItem {
  product_id: string
  fridge_id: string
  pricing_type: 'per_kg' | 'per_unit'
  unit_price: number
  quantity: number
  name: string
  stock_quantity: number
}

interface CartStore {
  items: CartItem[]
  addItem: (item: CartItem) => void
  removeItem: (productId: string) => void
  updateQuantity: (productId: string, quantity: number) => void
  clearCart: () => void
  subtotal: () => number
}

export const useCartStore = create<CartStore>((set, get) => ({
  items: [],
  addItem: (newItem) => set((state) => {
    const existing = state.items.find(i => i.product_id === newItem.product_id)
    if (existing) {
      return {
        items: state.items.map(i => i.product_id === newItem.product_id 
          ? { ...i, quantity: Math.min(i.quantity + newItem.quantity, i.stock_quantity) } 
          : i)
      }
    }
    return { items: [...state.items, newItem] }
  }),
  removeItem: (id) => set(state => ({ items: state.items.filter(i => i.product_id !== id) })),
  updateQuantity: (id, quantity) => set(state => ({
    items: state.items.map(i => i.product_id === id ? { ...i, quantity } : i)
  })),
  clearCart: () => set({ items: [] }),
  subtotal: () => get().items.reduce((sum, item) => sum + (item.unit_price * item.quantity), 0)
}))
