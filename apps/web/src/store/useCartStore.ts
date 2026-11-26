import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product } from "@/lib/types";

export interface CartItem {
  id: string; // ASIN or product name
  product: Product;
  quantity: number;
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
  subtotal: () => number | undefined;
}

function getProductPrice(p: Product): number | undefined {
  const sourcePrice = p.specs?.["Price"] || p.specs?.["price"];
  if (!sourcePrice) return undefined;
  const match = sourcePrice.trim().match(/^\$?\s*(\d[\d,]*(?:\.\d{1,2})?)$/);
  if (!match) return undefined;
  const parsed = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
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
                ...(variant ? { variant } : {}),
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
        const items = get().items;
        let total = 0;
        for (const item of items) {
          const price = getProductPrice(item.product);
          if (price === undefined) return undefined;
          total += price * item.quantity;
        }
        return total;
      },
    }),
    {
      name: "supplyusa-cart-store",
    }
  )
);
