"use client";

import React, { useCallback, useEffect, useState, useRef } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";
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
  const [isPaused, setIsPaused] = useState(false);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 0.5s Hover Delay: Hover pause triggers only when pointer stays for >= 500ms
  const handleMouseEnter = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setIsPaused(true);
    }, 500); // 0.5 sec delay
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setIsPaused(false);
  };

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    loop: true,
    dragFree: false,
    containScroll: "trimSnaps",
  });

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  // Smooth Auto-advancing Carousel Timer (naturally pauses on hover)
  useEffect(() => {
    if (!emblaApi) return;

    const interval = setInterval(() => {
      if (!isPaused && emblaApi) {
        emblaApi.scrollNext();
      }
    }, 3500);

    return () => clearInterval(interval);
  }, [emblaApi, isPaused]);

  const displayProducts = products.slice(0, 16);

  return (
    <section id="bestsellers" className="py-20 sm:py-24 bg-[#F7F2E8] border-b border-[#DDD3C0]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header & Controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF] px-3.5 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border border-[#DDD3C0] mb-2.5 shadow-2xs">
              <HallmarkIcon className="h-3 w-3 text-[#A68A56]" />
              <span>Tested Favorites</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-[#26231E] font-serif-heading">
              Best Sellers Collection
            </h2>
            <p className="text-xs sm:text-sm text-[#5E5849] mt-1.5 max-w-lg leading-relaxed font-light">
              Consistently highest rated by independent consumers and lab tests across all categories.
            </p>
          </div>

          {/* Carousel Navigation */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={scrollPrev}
              className="p-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#FAF5E9] border-2 border-[#DDD3C0] text-[#26231E] hover:border-[#A68A56] transition-colors shadow-2xs"
              aria-label="Previous Slide"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={scrollNext}
              className="p-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#FAF5E9] border-2 border-[#DDD3C0] text-[#26231E] hover:border-[#A68A56] transition-colors shadow-2xs"
              aria-label="Next Slide"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Embla Carousel Viewport with 0.3s Hover Delay Pause */}
        <div
          className="overflow-hidden"
          ref={emblaRef}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
        >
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
