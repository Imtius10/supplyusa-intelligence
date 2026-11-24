"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Laptop,
  Home,
  Utensils,
  HeartPulse,
  Gift,
  Baby,
  Dog,
  Car,
  Briefcase,
  Layers,
  Shirt,
  Compass,
  Cpu,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";
import { motion, AnimatePresence } from "framer-motion";
import type { CategorySummary } from "../lib/types";

interface CategoryFilterProps {
  categories: CategorySummary[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  All: <Layers className="h-3.5 w-3.5" />,
  "Home & Garden": <Home className="h-3.5 w-3.5" />,
  "Tech & Gadgets": <Laptop className="h-3.5 w-3.5" />,
  Kitchen: <Utensils className="h-3.5 w-3.5" />,
  "Health & Lifestyle": <HeartPulse className="h-3.5 w-3.5" />,
  Gifts: <Gift className="h-3.5 w-3.5" />,
  "Baby & Kids": <Baby className="h-3.5 w-3.5" />,
  "Pet Supplies": <Dog className="h-3.5 w-3.5" />,
  "Automotive & Garage": <Car className="h-3.5 w-3.5" />,
  "Office & Work From Home": <Briefcase className="h-3.5 w-3.5" />,
  "Style & Apparel": <Shirt className="h-3.5 w-3.5" />,
  "Travel & Luggage": <Compass className="h-3.5 w-3.5" />,
  "Smart Home & Lifestyle": <Cpu className="h-3.5 w-3.5" />,
};

export function CategoryFilter({
  categories,
  selectedCategory,
  onSelectCategory,
}: CategoryFilterProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isDownRef = useRef(false);
  const startXRef = useRef(0);
  const scrollLeftStartRef = useRef(0);
  const draggedDistanceRef = useRef(0);

  // 0.5s Hover Delay: Hover pause triggers only when pointer stays for >= 500ms
  const handleHoverEnter = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setIsPaused(true);
    }, 500); // 0.5 sec delay
  };

  const handleHoverLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setIsPaused(false);
    handleMouseUpOrLeave();
  };

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const totalProductCount = categories.reduce((sum, c) => sum + c.count, 0);
  const allCategories = [{ name: "All", count: totalProductCount }, ...categories];
  // Twin duplicated array for infinite seamless wrap in carousel mode
  const carouselCategories = [...allCategories, ...allCategories];

  // 1. SILKY AUTO-MOVING HORIZONTAL CAROUSEL (with seamless infinite wrap)
  useEffect(() => {
    if (isExpanded) return;
    const container = scrollRef.current;
    if (!container) return;

    let animId: number;
    let lastTime = performance.now();
    const speed = 0.55; // pixels per frame (~33px per second)

    const tick = (now: number) => {
      const delta = now - lastTime;
      lastTime = now;

      if (!isPaused && !isDownRef.current && container) {
        const halfWidth = container.scrollWidth / 2;
        if (halfWidth > 0 && container.scrollLeft >= halfWidth) {
          container.scrollLeft -= halfWidth;
        } else {
          container.scrollLeft += speed * (delta / 16.6);
        }
      }
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [isExpanded, isPaused]);

  // 2. MOUSE WHEEL SCROLLING: Intercept vertical wheel to scroll horizontally smoothly
  useEffect(() => {
    if (isExpanded) return;
    const container = scrollRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > 0 || Math.abs(e.deltaX) > 0) {
        e.preventDefault();
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        container.scrollLeft += delta * 1.2;

        const halfWidth = container.scrollWidth / 2;
        if (halfWidth > 0) {
          if (container.scrollLeft >= halfWidth) {
            container.scrollLeft -= halfWidth;
          } else if (container.scrollLeft <= 0) {
            container.scrollLeft += halfWidth;
          }
        }
      }
    };

    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, [isExpanded]);

  // 3. MOUSE DRAG-TO-SCROLL INTERACTION
  const handleMouseDown = (e: React.MouseEvent) => {
    if (isExpanded) return;
    const container = scrollRef.current;
    if (!container) return;

    isDownRef.current = true;
    startXRef.current = e.pageX - container.offsetLeft;
    scrollLeftStartRef.current = container.scrollLeft;
    draggedDistanceRef.current = 0;
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDownRef.current || isExpanded) return;
    const container = scrollRef.current;
    if (!container) return;

    e.preventDefault();
    const x = e.pageX - container.offsetLeft;
    const walk = (x - startXRef.current) * 1.4;
    draggedDistanceRef.current = Math.abs(walk);
    container.scrollLeft = scrollLeftStartRef.current - walk;

    const halfWidth = container.scrollWidth / 2;
    if (halfWidth > 0) {
      if (container.scrollLeft >= halfWidth) {
        container.scrollLeft -= halfWidth;
      } else if (container.scrollLeft <= 0) {
        container.scrollLeft += halfWidth;
      }
    }
  };

  const handleMouseUpOrLeave = () => {
    isDownRef.current = false;
    setIsDragging(false);
  };

  // 4. MANUAL CHEVRON BUTTONS
  const handleScrollLeft = () => {
    const container = scrollRef.current;
    if (!container) return;
    container.scrollBy({ left: -280, behavior: "smooth" });
  };

  const handleScrollRight = () => {
    const container = scrollRef.current;
    if (!container) return;
    container.scrollBy({ left: 280, behavior: "smooth" });
  };

  // 5. CLICKING "BROWSE BY DEPARTMENT" TOGGLE ACTION
  const handleToggleExpand = () => {
    setIsExpanded((prev) => !prev);
  };

  const handleSelect = (categoryName: string) => {
    // If dragging with mouse, suppress pill click
    if (draggedDistanceRef.current > 8) {
      draggedDistanceRef.current = 0;
      return;
    }
    onSelectCategory(categoryName);
  };

  return (
    <div id="categories" className="py-6 sm:py-8">
      {/* Header bar with interactive "Browse by Department" toggle button */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 sm:pb-4">
        <div className="flex items-center gap-3">
          {/* Main Clickable Header: "Browse by Department" */}
          <button
            type="button"
            onClick={handleToggleExpand}
            className="group inline-flex items-center gap-2.5 rounded-full px-3.5 py-1.5 -ml-1 transition-all duration-200 hover:bg-[#FAF5E9] border border-transparent hover:border-[#DDD3C0] text-left"
            title="Click to show horizontally all departments"
          >
            <div className="flex items-center justify-center w-6 h-6 rounded-full bg-[#FAF5E9] text-[#8A6D3B] group-hover:bg-[#26231E] group-hover:text-[#FDFBF6] transition-colors">
              <Layers className="h-3.5 w-3.5" />
            </div>
            <h2 className="label-boutique text-xs sm:text-sm tracking-[0.16em] uppercase text-[#26231E] font-bold group-hover:text-[#8A6D3B] transition-colors">
              Browse by Department
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wide bg-[#FAF5E9] text-[#8A6D3B] border border-[#DDD3C0] group-hover:bg-[#26231E] group-hover:text-[#FDFBF6] transition-all">
              {isExpanded ? (
                <>
                  <span>Carousel</span>
                  <ChevronUp className="h-3 w-3" />
                </>
              ) : (
                <>
                  <span>Show All (12)</span>
                  <ChevronDown className="h-3 w-3" />
                </>
              )}
            </span>
          </button>
        </div>

        {/* Right Header Status & Navigation Controls */}
        <div className="flex items-center gap-3">
          <span className="text-xs text-[#9A9282] font-normal hidden sm:inline">
            Active: <strong className="text-[#26231E] font-semibold">{selectedCategory}</strong>
          </span>

          {/* Chevrons for 1-click mouse scrolling in carousel mode */}
          {!isExpanded && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleScrollLeft}
                aria-label="Scroll departments left"
                className="w-7 h-7 rounded-full bg-[#FFFFFF] border border-[#DDD3C0] text-[#5E5849] hover:bg-[#26231E] hover:text-[#FDFBF6] hover:border-[#26231E] flex items-center justify-center transition-all shadow-2xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleScrollRight}
                aria-label="Scroll departments right"
                className="w-7 h-7 rounded-full bg-[#FFFFFF] border border-[#DDD3C0] text-[#5E5849] hover:bg-[#26231E] hover:text-[#FDFBF6] hover:border-[#26231E] flex items-center justify-center transition-all shadow-2xs"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* VIEW 1: EXPANDED HORIZONTAL VIEW (Show All Departments Horizontally) */}
      <AnimatePresence>
        {isExpanded ? (
          <motion.div
            key="expanded-grid"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl bg-[#FFFFFF] p-4 sm:p-5 border-2 border-[#DDD3C0] shadow-sm mb-2">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#ECE5D6]">
                <div className="flex items-center gap-2">
                  <HallmarkIcon className="h-4 w-4 text-[#A68A56]" />
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A6D3B]">
                    All 12 Curated Departments &bull; Horizontal View
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="text-xs text-[#8A6D3B] hover:text-[#26231E] font-medium underline underline-offset-4"
                >
                  Return to Carousel
                </button>
              </div>

              {/* Horizontally visible all departments grid/pills */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                {allCategories.map((cat) => {
                  const isSelected = selectedCategory === cat.name;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => handleSelect(cat.name)}
                      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-semibold tracking-[0.14em] uppercase transition-all duration-200 border-2 ${
                        isSelected
                          ? "bg-[#26231E] text-[#FDFBF6] border-[#26231E] shadow-sm scale-102"
                          : "bg-[#FAF5E9] text-[#5E5849] border-[#DDD3C0] hover:bg-[#FFFFFF] hover:text-[#26231E] hover:border-[#A68A56]"
                      }`}
                    >
                      {CATEGORY_ICONS[cat.name] || <Layers className="h-3.5 w-3.5 text-[#A68A56]" />}
                      <span>{cat.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                          isSelected ? "bg-[#3B362E] text-[#FDFBF6]" : "bg-[#FFFFFF] text-[#8A6D3B] border border-[#DDD3C0]"
                        }`}
                      >
                        {cat.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        ) : (
          /* VIEW 2: AUTO-MOVING CAROUSEL WITH MOUSE SCROLL & DRAG */
          <motion.div
            key="carousel-strip"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="relative w-full group"
            onMouseEnter={handleHoverEnter}
            onMouseLeave={handleHoverLeave}
          >
            {/* Left Edge Subtle Gradient Mask */}
            <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 z-10 bg-gradient-to-r from-[#FDFBF6] to-transparent opacity-80" />

            {/* Continuous Horizontal Scroll Track */}
            <div
              ref={scrollRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUpOrLeave}
              className={`flex items-center gap-2.5 overflow-x-auto pb-3 pt-1 px-1 pr-12 scrollbar-none flex-nowrap w-full select-none ${
                isDragging ? "cursor-grabbing" : "cursor-grab"
              }`}
              style={{
                WebkitOverflowScrolling: "touch",
              }}
            >
              {carouselCategories.map((cat, idx) => {
                const isSelected = selectedCategory === cat.name;
                return (
                  <button
                    key={`${cat.name}-${idx}`}
                    type="button"
                    onClick={() => handleSelect(cat.name)}
                    className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-full px-4 py-2 text-[11px] font-semibold tracking-[0.14em] uppercase transition-all duration-200 border-2 ${
                      isSelected
                        ? "bg-[#26231E] text-[#FDFBF6] border-[#26231E] shadow-sm"
                        : "bg-[#FFFFFF] text-[#5E5849] border-[#DDD3C0] hover:bg-[#FAF5E9] hover:text-[#26231E] hover:border-[#A68A56]"
                    }`}
                  >
                    {CATEGORY_ICONS[cat.name] || <Layers className="h-3.5 w-3.5 text-[#A68A56]" />}
                    <span>{cat.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                        isSelected ? "bg-[#3B362E] text-[#FDFBF6]" : "bg-[#FAF5E9] text-[#8A6D3B]"
                      }`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right Edge Subtle Gradient Mask */}
            <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-12 z-10 bg-gradient-to-l from-[#FDFBF6] to-transparent opacity-90" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
