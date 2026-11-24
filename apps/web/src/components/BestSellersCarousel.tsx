"use client";

import React, { useCallback } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import type { Product } from "../lib/types";
import { ProductCard } from "./ProductCard";

interface BestSellersCarouselProps {
  products: Product[];
  onToggleCompare?: (product: Product) => void;
  onAskAi?: (product: Product) => void;
  onQuickView?: (product: Product) => void;
}

export function BestSellersCarousel({
  products,
  onToggleCompare,
  onAskAi,
  onQuickView,
}: BestSellersCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    loop: false,
    dragFree: true,
    containScroll: "trimSnaps",
  });

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  const displayProducts = products.slice(0, 12);

  return (
    <section id="bestsellers" className="py-20 sm:py-24 bg-[#F7F2E8] border-b border-[#ECE5D6]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header & Controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF] px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border border-[#ECE5D6] mb-2.5">
              <Sparkles className="h-3 w-3 text-[#A68A56]" />
              <span>Tested Favorites</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-[#26231E] font-serif-heading">
              Best Sellers Collection
            </h2>
            <p className="text-xs sm:text-sm text-[#5E5849] mt-1.5 max-w-lg leading-relaxed">
              Consistently highest rated by independent consumers and lab tests. Hover to view detailed specs.
            </p>
          </div>

          {/* Embla Prev/Next Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={scrollPrev}
              className="p-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#FAF5E9] border border-[#ECE5D6] text-[#26231E] transition-colors"
              aria-label="Previous Slide"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={scrollNext}
              className="p-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#FAF5E9] border border-[#ECE5D6] text-[#26231E] transition-colors"
              aria-label="Next Slide"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Embla Carousel Viewport */}
        <div className="overflow-hidden" ref={emblaRef}>
          <div className="flex -ml-6 py-4">
            {displayProducts.map((p) => {
              const key = p.asin || p.name;
              return (
                <div
                  key={key}
                  className="flex-[0_0_85%] sm:flex-[0_0_48%] lg:flex-[0_0_31%] xl:flex-[0_0_24%] min-w-0 pl-6"
                >
                  <ProductCard
                    product={p}
                    onToggleCompare={onToggleCompare}
                    onAskAi={onAskAi}
                    onQuickView={onQuickView}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
