"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowRight } from "lucide-react";
import Image from "next/image";
import { useCartStore } from "../store/useCartStore";

const FREE_SHIPPING_THRESHOLD = 75;

export function CartDrawer() {
  const {
    items,
    isOpen,
    closeCart,
    removeItem,
    updateQuantity,
    subtotal,
  } = useCartStore();

  const total = subtotal();
  const progress = Math.min(100, (total / FREE_SHIPPING_THRESHOLD) * 100);
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - total);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="fixed inset-0 z-50 bg-[#26231E]/40 backdrop-blur-2xs"
          />

          {/* Slide-in Drawer from Right (Framer Motion spring, stiffness 260, damping 30) */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className="fixed top-0 right-0 z-50 h-full w-full max-w-md bg-[#FFFDF8] border-l border-[#ECE5D6] shadow-[0_8px_32px_rgba(38,35,30,0.12)] flex flex-col justify-between"
          >
            {/* Header */}
            <div className="p-6 border-b border-[#ECE5D6]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-[#A68A56]" />
                  <h3 className="font-serif-heading text-2xl font-light text-[#26231E]">
                    Your Cart
                  </h3>
                  <span className="text-xs text-[#9A9282]">
                    ({items.length} {items.length === 1 ? "item" : "items"})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closeCart}
                  className="p-1.5 rounded-full hover:bg-[#F7F2E8] text-[#5E5849] transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Free Shipping Progress Bar */}
              <div className="mt-4 pt-3 border-t border-[#ECE5D6]/60">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#5E5849]">
                    {remaining === 0 ? (
                      <strong className="text-[#2e7d32]">
                        ✓ Qualified for Free White-Glove Shipping
                      </strong>
                    ) : (
                      <>
                        Add <strong className="text-[#26231E]">${remaining.toFixed(2)}</strong> more for free shipping
                      </>
                    )}
                  </span>
                  <span className="text-[#8A6D3B] font-semibold text-[10px]">
                    ${FREE_SHIPPING_THRESHOLD} Goal
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#F7F2E8] overflow-hidden border border-[#ECE5D6]/60">
                  <motion.div
                    className="h-full bg-[#A68A56] rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                  />
                </div>
              </div>
            </div>

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 divide-y divide-[#ECE5D6]">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-16 text-center text-[#9A9282]">
                  <ShoppingBag className="h-10 w-10 text-[#A68A56]/30 mb-3" />
                  <p className="font-serif-heading text-lg text-[#26231E]">
                    Your cart is empty
                  </p>
                  <p className="text-xs mt-1 max-w-[200px]">
                    Browse our tested collections to find verified lab picks.
                  </p>
                  <button
                    type="button"
                    onClick={closeCart}
                    className="btn-primary mt-6 text-[10px] py-2 px-5"
                  >
                    Start Exploring
                  </button>
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.id}
                    className="pt-4 first:pt-0 flex items-start justify-between gap-4"
                  >
                    <div
                      className="relative h-20 w-20 rounded-lg bg-[#FAF5E9] p-2 flex items-center justify-center shrink-0 border border-[#ECE5D6]"
                      style={{ position: "relative" }}
                    >
                      {item.product.image?.src ? (
                        <Image
                          src={item.product.image.src}
                          alt={item.product.name}
                          fill
                          className="object-contain p-1"
                        />
                      ) : (
                        <ShoppingBag className="h-6 w-6 text-[#A68A56]/40" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-serif-heading text-[#26231E] line-clamp-1">
                        {item.product.name}
                      </h4>
                      <p className="text-[11px] text-[#9A9282] mt-0.5">
                        {item.variant || "Standard"} · ${item.price} each
                      </p>

                      {/* Quantity Stepper */}
                      <div className="flex items-center gap-3 mt-3">
                        <div className="flex items-center rounded border border-[#ECE5D6] bg-white">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, -1)}
                            className="p-1 hover:bg-[#F7F2E8] text-[#5E5849] transition-colors"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-2.5 text-xs font-semibold text-[#26231E]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, 1)}
                            className="p-1 hover:bg-[#F7F2E8] text-[#5E5849] transition-colors"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="p-1 text-[#9A9282] hover:text-[#9C4A3A] transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="font-sans font-medium text-sm text-[#26231E]">
                        ${(item.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer / Checkout */}
            {items.length > 0 && (
              <div className="p-6 border-t border-[#ECE5D6] bg-[#FAF5E9]/60">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs uppercase tracking-wider text-[#5E5849]">
                    Subtotal
                  </span>
                  <span className="font-serif-heading text-2xl font-light text-[#26231E]">
                    ${total.toFixed(2)}
                  </span>
                </div>

                <p className="text-[10px] text-[#9A9282] mb-4">
                  Taxes and complimentary carbon-neutral shipping calculated at final step.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    alert("Proceeding to secure checkout!");
                  }}
                  className="btn-primary w-full py-3.5 rounded-lg text-xs tracking-widest uppercase font-semibold flex items-center justify-center gap-2"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
