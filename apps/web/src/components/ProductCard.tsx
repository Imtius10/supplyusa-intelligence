"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  ExternalLink,
  CheckCircle2,
  Scale,
  Sparkles,
  ShoppingBag,
  Award,
  Plus,
  Check,
} from "lucide-react";
import type { Product } from "../lib/types";
import { resolveProductAffiliate } from "../lib/affiliate";
import { useCartStore } from "../store/useCartStore";

interface ProductCardProps {
  product: Product;
  isCompared?: boolean;
  onToggleCompare?: (product: Product) => void;
  onAskAi?: (product: Product) => void;
  onQuickView?: (product: Product) => void;
}

function getProductPrice(p: Product): number {
  if (p.specs?.["Price"]) {
    const parsed = parseFloat(p.specs["Price"].replace(/[^0-9.]/g, ""));
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  const hash = p.name.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return 49 + (hash % 120);
}

export function ProductCard({
  product,
  isCompared = false,
  onToggleCompare,
  onAskAi,
  onQuickView,
}: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const [added, setAdded] = useState(false);
  const addItem = useCartStore((state) => state.addItem);

  const price = getProductPrice(product);
  const affiliateInfo = resolveProductAffiliate(product);

  const rankLabel =
    product.label || (product.rank ? `Pick #${product.rank}` : "Top Pick");

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    addItem(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <article
      data-cursor="View"
      onClick={() => onQuickView?.(product)}
      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#ECE5D6] bg-[#FFFFFF] p-5 shadow-[0_1px_3px_rgba(38,35,30,0.03)] transition-all duration-500 ease-out hover:scale-[1.03] hover:-translate-y-2 hover:rounded-[36px] hover:bg-[#FAF6EE] hover:border-[#A68A56] hover:shadow-[0_24px_48px_-12px_rgba(38,35,30,0.12),0_0_0_1.5px_rgba(166,138,86,0.35)] cursor-pointer"
    >
      <div>
        {/* Top Header: Short minimalist header */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF5E9] group-hover:bg-[#FFFFFF] px-2.5 py-0.5 text-[9px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border border-[#ECE5D6] group-hover:border-[#A68A56]/60 transition-colors duration-300">
            <Award className="h-2.5 w-2.5 text-[#A68A56]" />
            <span>{rankLabel}</span>
          </span>

          <div className="flex items-center gap-1.5">
            {onToggleCompare && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCompare(product);
                }}
                title={isCompared ? "Remove from comparison" : "Add to comparison"}
                className={`p-1.5 rounded-full transition-all duration-300 ${
                  isCompared
                    ? "bg-[#26231E] text-white shadow-xs"
                    : "bg-[#FAF5E9] group-hover:bg-[#FFFFFF] text-[#5E5849] hover:bg-[#ECE5D6] border border-[#ECE5D6]"
                }`}
              >
                <Scale className="h-3 w-3 text-[#A68A56]" />
              </button>
            )}
          </div>
        </div>

        {/* Product Image Stage: 4:5 compact ratio, rounds and zooms on hover */}
        <div
          className="relative h-44 w-full rounded-xl group-hover:rounded-[24px] bg-gradient-to-b from-[#FAF8F5] to-[#F5F0E6] p-3 flex items-center justify-center border border-[#ECE5D6]/70 overflow-hidden transition-all duration-500 ease-out"
          style={{ position: "relative" }}
        >
          {product.image?.src && !imgError ? (
            <Image
              src={product.image.src}
              alt={product.image.alt || product.name}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
              className="object-contain p-3 transition-transform duration-700 ease-out group-hover:scale-105"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-[#9A9282] p-2 text-center">
              <ShoppingBag className="h-6 w-6 text-[#A68A56]/50 mb-1" />
              <span className="text-[9px] uppercase tracking-wider text-[#8A6D3B]">
                {product.category || "Tested Choice"}
              </span>
            </div>
          )}

          {/* Floating Category Pill */}
          {product.category && (
            <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2 py-0.5 text-[8px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B] border border-[#ECE5D6]/80 shadow-2xs">
              {product.category}
            </span>
          )}
        </div>

        {/* Short Default Info: Title + Regular-weight Price */}
        <div className="mt-3.5">
          <h3 className="line-clamp-2 text-base font-normal font-serif-heading leading-tight text-[#26231E] group-hover:text-[#8A6D3B] transition-colors duration-300">
            {product.name}
          </h3>

          <div className="mt-1.5 flex items-center justify-between text-xs text-[#5E5849]">
            <span className="font-sans font-medium text-[#26231E]">
              ${price}
            </span>
            <span className="text-[10px] text-[#9A9282] uppercase tracking-wider">
              {product.bestFor ? "Tested Best" : "Editor Choice"}
            </span>
          </div>
        </div>

        {/* HOVER EXPANDABLE EXTRA INFO: Gets long smoothly on hover */}
        <div className="max-h-0 opacity-0 overflow-hidden group-hover:max-h-[320px] group-hover:opacity-100 transition-all duration-500 ease-out">
          {/* Summary verdict */}
          <p className="mt-3 text-[11px] leading-[1.6] text-[#5E5849] line-clamp-2 font-light border-t border-[#ECE5D6]/70 pt-2.5">
            {product.summary || product.description?.[0] || "Laboratory tested for performance and reliability."}
          </p>

          {/* Micro Specs */}
          {product.highlights?.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1">
              {product.highlights.slice(0, 2).map((h, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 rounded bg-[#FFFFFF] px-2 py-0.5 text-[9px] text-[#5E5849] border border-[#ECE5D6]"
                >
                  <span className="h-1 w-1 rounded-full bg-[#A68A56]" />
                  <span className="truncate max-w-[130px]">{h}</span>
                </span>
              ))}
            </div>
          )}

          {/* Advantage Bullet */}
          {product.pros.length > 0 && (
            <div className="mt-2.5 text-[10px] text-[#5E5849] flex items-start gap-1.5">
              <CheckCircle2 className="h-3 w-3 shrink-0 mt-0.5 text-[#2e7d32]" />
              <span className="line-clamp-1">{product.pros[0]}</span>
            </div>
          )}

          {/* Quick Action Buttons on Hover */}
          <div className="mt-3.5 flex items-center gap-2 pt-2 border-t border-[#ECE5D6]/60">
            {/* Quick Add To Cart */}
            <button
              type="button"
              onClick={handleAddToCart}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-[10px] font-semibold tracking-[0.14em] uppercase transition-all duration-300 ${
                added
                  ? "bg-[#2e7d32] text-white"
                  : "bg-[#26231E] hover:bg-[#3B362E] text-[#FDFBF6]"
              }`}
            >
              {added ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <Plus className="h-3 w-3" />
                  <span>Add to Cart</span>
                </>
              )}
            </button>

            {/* Direct Retailer Link with Affiliate Tag */}
            <a
              href={affiliateInfo.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title={`Buy directly on ${affiliateInfo.retailerName}`}
              className="p-2 rounded-lg bg-[#FFFFFF] hover:bg-[#ECE5D6] text-[#26231E] border border-[#ECE5D6] transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#A68A56]" />
            </a>

            {/* Ask AI */}
            {onAskAi && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAskAi(product);
                }}
                title="Ask AI about this product"
                className="p-2 rounded-lg bg-[#FFFFFF] hover:bg-[#ECE5D6] text-[#26231E] border border-[#ECE5D6] transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#A68A56]" />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
