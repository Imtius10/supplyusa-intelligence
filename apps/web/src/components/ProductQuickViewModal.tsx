"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  X,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Plus,
  Check,
  ShoppingBag,
} from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";
import type { Product } from "../lib/types";
import { resolveProductAffiliate } from "../lib/affiliate";
import { useCartStore } from "../store/useCartStore";

interface ProductQuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onAskAi: (product: Product) => void;
}

export function ProductQuickViewModal({
  product,
  onClose,
  onAskAi,
}: ProductQuickViewModalProps) {
  const [selectedVariant, setSelectedVariant] = useState("Standard");
  const [added, setAdded] = useState(false);
  const addItem = useCartStore((state) => state.addItem);

  if (!product) return null;

  const affiliateInfo = resolveProductAffiliate(product);

  const handleAddToCart = () => {
    addItem(product, selectedVariant);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  const variants = ["Standard Edition", "Premium Matte", "Studio Finish"];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#26231E]/50 backdrop-blur-xs transition-opacity"
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#FFFDF8] border border-[#ECE5D6] p-6 sm:p-8 shadow-[0_24px_48px_rgba(38,35,30,0.15)] z-10">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full hover:bg-[#FAF5E9] text-[#5E5849] transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {/* Product Image Stage */}
          <div
            className="relative h-64 sm:h-80 w-full rounded-2xl bg-gradient-to-b from-[#FAF8F5] to-[#F5F0E6] p-6 flex items-center justify-center border border-[#ECE5D6]"
            style={{ position: "relative" }}
          >
            {product.image?.src ? (
              <Image
                src={product.image.src}
                alt={product.name}
                fill
                className="object-contain p-4"
              />
            ) : (
              <ShoppingBag className="h-12 w-12 text-[#A68A56]/40" />
            )}
          </div>

          {/* Details & Buy Actions */}
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5E9] px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border border-[#ECE5D6] mb-3">
              ✦ {product.category || "Tested Choice"}
            </span>

            <h2 className="text-2xl sm:text-3xl font-light font-serif-heading text-[#26231E] leading-tight">
              {product.name}
            </h2>

            <p className="mt-3 text-xs sm:text-sm text-[#5E5849] leading-relaxed font-light">
              {product.summary || product.description?.[0] || "Tested and verified for durability and peak performance."}
            </p>

            {/* Variant Selector */}
            <div className="mt-5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#26231E]">
                Select Finish / Variant:
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {variants.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSelectedVariant(v)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                      selectedVariant === v
                        ? "bg-[#26231E] text-white border-[#26231E]"
                        : "bg-white text-[#5E5849] border-[#ECE5D6] hover:bg-[#FAF5E9]"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Pros Highlights */}
            {product.pros.length > 0 && (
              <div className="mt-5 pt-4 border-t border-[#ECE5D6]">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#26231E] flex items-center gap-1.5 mb-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#2e7d32]" /> Tested Advantages
                </span>
                <ul className="text-xs text-[#5E5849] space-y-1 pl-4 list-disc marker:text-[#8A6D3B]">
                  {product.pros.slice(0, 2).map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Action Bar */}
            <div className="mt-6 pt-4 border-t border-[#ECE5D6] flex flex-col sm:flex-row items-center gap-3">
              <button
                type="button"
                onClick={handleAddToCart}
                className={`w-full sm:flex-1 py-3 px-4 rounded-xl text-xs font-semibold tracking-widest uppercase transition-all flex items-center justify-center gap-2 ${
                  added
                    ? "bg-[#2e7d32] text-white"
                    : "bg-[#26231E] hover:bg-[#3B362E] text-[#FDFBF6]"
                }`}
              >
                {added ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Added to Cart</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    <span>Add to Cart</span>
                  </>
                )}
              </button>

              <a
                href={affiliateInfo.url}
                target="_blank"
                rel="noopener noreferrer"
                title={`View on ${affiliateInfo.retailerName}`}
                className="w-full sm:w-auto p-3 rounded-xl bg-white hover:bg-[#FAF5E9] text-[#26231E] border border-[#ECE5D6] transition-colors flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
              >
                <span>{affiliateInfo.label}</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#A68A56]" />
              </a>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAskAi(product);
                }}
                className="w-full sm:w-auto p-3 rounded-xl bg-white hover:bg-[#FAF5E9] text-[#26231E] border border-[#ECE5D6] transition-colors flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
              >
                <HallmarkIcon className="h-3.5 w-3.5 text-[#A68A56]" />
                <span>Ask Elena</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
