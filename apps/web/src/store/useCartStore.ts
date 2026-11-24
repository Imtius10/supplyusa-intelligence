import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product } from "@/lib/types";

export interface CartItem {
  id: string; // ASIN or product name
  product: Product;
  quantity: number;
  price: number;
  variant?: string;
}

interface CartStore {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addItem: (product: Product, variant?: string) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, delta: number) => void;
  clearCart: () => void;
  totalItems: () => number;
  subtotal: () => number;
}

// Derive a reasonable price estimate from specs or default
function getProductPrice(p: Product): number {
  if (p.specs?.["Price"]) {
    const parsed = parseFloat(p.specs["Price"].replace(/[^0-9.]/g, ""));
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  // Default elegant luxury price based on category
  const hash = p.name.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return 49 + (hash % 120);
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),
      addItem: (product: Product, variant?: string) => {
        const id = product.asin || product.name;
        const currentItems = get().items;
        const existing = currentItems.find((item) => item.id === id);

        if (existing) {
          set({
            items: currentItems.map((item) =>
              item.id === id ? { ...item, quantity: item.quantity + 1 } : item
            ),
            isOpen: true,
          });
        } else {
          set({
            items: [
              ...currentItems,
              {
                id,
                product,
                quantity: 1,
                price: getProductPrice(product),
                variant: variant || "Standard",
              },
            ],
            isOpen: true,
          });
        }
      },
      removeItem: (id: string) => {
        set({ items: get().items.filter((item) => item.id !== id) });
      },
      updateQuantity: (id: string, delta: number) => {
        const currentItems = get().items;
        const updated = currentItems
          .map((item) => {
            if (item.id === id) {
              const newQty = item.quantity + delta;
              return newQty > 0 ? { ...item, quantity: newQty } : null;
            }
            return item;
          })
          .filter(Boolean) as CartItem[];
        set({ items: updated });
      },
      clearCart: () => set({ items: [] }),
      totalItems: () => {
        return get().items.reduce((sum, item) => sum + item.quantity, 0);
      },
      subtotal: () => {
        return get().items.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        );
      },
    }),
    {
      name: "supplyusa-cart-store",
    }
  )
);
