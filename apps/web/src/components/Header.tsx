"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Scale,
  Search,
  Menu,
  X,
  HelpCircle,
  ChevronDown,
  ShoppingBag,
  Laptop,
  Home,
  Utensils,
  HeartPulse,
} from "lucide-react";
import { motion, useScroll, useMotionValueEvent } from "framer-motion";
import { useCartStore } from "../store/useCartStore";

interface HeaderProps {
  comparedCount: number;
  onOpenCompare: () => void;
  onOpenAiChat: (initialQuery?: string) => void;
  onOpenQuiz: () => void;
}

export function Header({
  comparedCount,
  onOpenCompare,
  onOpenAiChat,
  onOpenQuiz,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [departmentsOpen, setDepartmentsOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const { scrollY } = useScroll();
  const totalCartItems = useCartStore((state) => state.totalItems());
  const toggleCart = useCartStore((state) => state.toggleCart);

  useMotionValueEvent(scrollY, "change", (latest) => {
    const previous = scrollY.getPrevious() ?? 0;
    if (latest > previous && latest > 150) {
      setHidden(true);
    } else {
      setHidden(false);
    }
    setScrolled(latest > 20);
  });

  const quickCategories = [
    { name: "Tech & Gadgets", icon: <Laptop className="h-3.5 w-3.5 text-[#A68A56]" /> },
    { name: "Home & Living", icon: <Home className="h-3.5 w-3.5 text-[#A68A56]" /> },
    { name: "Kitchen & Dining", icon: <Utensils className="h-3.5 w-3.5 text-[#A68A56]" /> },
    { name: "Health & Care", icon: <HeartPulse className="h-3.5 w-3.5 text-[#9C4A3A]" /> },
  ];

  return (
    <motion.header
      variants={{
        visible: { y: 0 },
        hidden: { y: "-100%" },
      }}
      animate={hidden ? "hidden" : "visible"}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={`sticky top-0 z-40 w-full transition-all duration-300 ${
        scrolled
          ? "bg-[#FDFBF6]/95 backdrop-blur-md border-b border-[#ECE5D6] shadow-[0_1px_6px_rgba(38,35,30,0.03)]"
          : "bg-[#FDFBF6] border-b border-[#ECE5D6]"
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Strictly single line container with spacious flex distribution */}
        <div className="flex h-18 sm:h-20 items-center justify-between flex-nowrap w-full gap-4">
          {/* Left Group: Brand Logo & Editorial Browse Links */}
          <div className="flex items-center gap-6 xl:gap-8 shrink-0 flex-nowrap">
            <Link href="/" className="flex items-baseline gap-1 shrink-0 whitespace-nowrap group">
              <span className="text-2xl sm:text-3xl font-light tracking-tight text-[#26231E] font-serif-heading">
                Supply
              </span>
              <span className="text-2xl sm:text-3xl font-normal italic text-[#A68A56] font-serif-heading">
                USA
              </span>
              <span className="ml-2 self-center rounded-full bg-[#FAF5E9] px-2.5 py-0.5 text-[9px] font-sans font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border border-[#ECE5D6]">
                Boutique
              </span>
            </Link>

            {/* Desktop Navigation Links: Clean Editorial Menu */}
            <nav className="hidden lg:flex items-center gap-5 xl:gap-7 text-[11px] font-semibold tracking-[0.16em] uppercase text-[#26231E] flex-nowrap shrink-0 whitespace-nowrap">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setDepartmentsOpen(!departmentsOpen)}
                  onBlur={() => setTimeout(() => setDepartmentsOpen(false), 200)}
                  className="inline-flex items-center gap-1.5 py-2 hover:text-[#A68A56] transition-colors whitespace-nowrap group"
                >
                  <span>Departments</span>
                  <ChevronDown className="h-3 w-3 text-[#9A9282] transition-transform duration-200 group-hover:rotate-180" />
                </button>

                {departmentsOpen && (
                  <div className="absolute top-full left-0 mt-2 w-64 rounded-2xl bg-[#FFFFFF] p-3.5 shadow-[0_8px_32px_rgba(38,35,30,0.08)] border border-[#ECE5D6] animate-in fade-in duration-150 z-50">
                    <div className="px-3 py-1 text-[10px] tracking-[0.16em] uppercase text-[#9A9282] font-semibold border-b border-[#ECE5D6] mb-1">
                      Departments
                    </div>
                    {quickCategories.map((cat) => (
                      <a
                        key={cat.name}
                        href="#products"
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-normal text-[#26231E] hover:bg-[#FAF5E9] hover:text-[#A68A56] transition-colors"
                      >
                        {cat.icon}
                        <span>{cat.name}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <a
                href="#bestsellers"
                className="hover:text-[#A68A56] transition-colors py-1 whitespace-nowrap shrink-0"
              >
                Best Sellers
              </a>
              <a
                href="#recommender"
                className="hover:text-[#A68A56] transition-colors py-1 whitespace-nowrap shrink-0"
              >
                AI Recommender
              </a>
              <a
                href="#products"
                className="hover:text-[#A68A56] transition-colors py-1 whitespace-nowrap shrink-0"
              >
                Catalog
              </a>
              <a
                href="#guides"
                className="hover:text-[#A68A56] transition-colors py-1 whitespace-nowrap shrink-0"
              >
                Guides
              </a>
            </nav>
          </div>

          {/* Right Group: Action Suite (Quiz, Search, Compare, Cart, Modern Ask AI) */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0 flex-nowrap whitespace-nowrap">
            {/* Interactive Shopping Quiz Capsule (Cleanly separated from search) */}
            <button
              type="button"
              onClick={onOpenQuiz}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5E9] hover:bg-[#F2EBDC] px-3 sm:px-3.5 py-1.5 text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B] border border-[#ECE5D6] hover:border-[#A68A56]/60 transition-all shrink-0 whitespace-nowrap shadow-2xs"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[#A68A56]" />
              <span>Quiz</span>
            </button>

            {/* Quick Search Capsule - Luxury Concierge Style */}
            <button
              type="button"
              onClick={() => onOpenAiChat()}
              className="hidden md:inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#FFFFFF] to-[#FAF6EE] hover:to-[#F4EEDB] px-3.5 py-1.5 text-xs text-[#26231E] border border-[#D8CEBA] hover:border-[#A68A56] transition-all shrink-0 whitespace-nowrap shadow-[0_2px_8px_rgba(166,138,86,0.08)] group"
            >
              <div className="flex items-center justify-center h-4 w-4 rounded-full bg-[#FAF5E9] border border-[#D4AF37]/40 text-[#A68A56] group-hover:scale-110 transition-transform">
                <Search className="h-2.5 w-2.5" />
              </div>
              <span className="text-[11px] font-medium tracking-wide text-[#5E5849] group-hover:text-[#26231E]">Search</span>
              <kbd className="hidden xl:inline-block rounded-md bg-[#F2EBDC] px-1.5 py-0.2 text-[9px] font-mono text-[#8A6D3B] border border-[#DDD3C0]">
                ⌘K
              </kbd>
            </button>

            {/* Compare Pill */}
            <button
              type="button"
              onClick={onOpenCompare}
              className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase transition-all duration-300 shrink-0 whitespace-nowrap shadow-2xs ${
                comparedCount > 0
                  ? "bg-[#26231E] text-[#FDFBF6]"
                  : "bg-[#FFFFFF] text-[#26231E] hover:bg-[#FAF5E9] border border-[#ECE5D6]"
              }`}
            >
              <Scale className="h-3.5 w-3.5 text-[#A68A56]" />
              <span className="hidden sm:inline">Compare</span>
              {comparedCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#A68A56] px-1 text-[9px] font-bold text-white">
                  {comparedCount}
                </span>
              )}
            </button>

            {/* Cart Drawer Trigger */}
            <button
              type="button"
              onClick={toggleCart}
              className="relative inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF] hover:bg-[#FAF5E9] px-3 sm:px-3.5 py-1.5 text-xs text-[#26231E] border border-[#ECE5D6] transition-colors shrink-0 shadow-2xs"
              aria-label="Shopping Cart"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#A68A56]" />
              <span className="hidden sm:inline text-[11px] font-semibold tracking-wider uppercase">Cart</span>
              {totalCartItems > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#26231E] px-1.5 text-[9px] font-bold text-white animate-in zoom-in-75">
                  {totalCartItems}
                </span>
              )}
            </button>

            {/* BESPOKE HAUTE LUXURY ASK AI BUTTON */}
            <button
              type="button"
              onClick={() => onOpenAiChat()}
              className="group relative inline-flex items-center p-[1.5px] rounded-full bg-gradient-to-r from-[#D4AF37] via-[#FFF2B2] via-[#E2C375] to-[#AA771C] shadow-[0_4px_20px_rgba(166,138,86,0.28)] hover:shadow-[0_6px_28px_rgba(166,138,86,0.45)] hover:scale-[1.02] active:scale-[0.99] transition-all duration-300 shrink-0 whitespace-nowrap overflow-hidden cursor-pointer"
            >
              {/* Internal Obsidian Bevel Container */}
              <div className="relative flex items-center gap-2 rounded-full bg-gradient-to-r from-[#171512] via-[#24201B] to-[#171512] px-3.5 sm:px-4 py-1.5 text-[#FDFBF6] overflow-hidden">
                {/* Gold Sheen Ray Animation */}
                <span className="absolute inset-0 bg-gradient-to-r from-transparent via-[#FFF5C0]/25 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out" />
                
                {/* Bespoke Faceted 8-Point Gold Compass Star Logo */}
                <div className="relative flex items-center justify-center">
                  <svg
                    className="h-4 w-4 text-[#F5DE98] drop-shadow-[0_0_6px_rgba(245,222,152,0.6)] group-hover:rotate-45 transition-transform duration-500"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M12 0L14.2 9.8L24 12L14.2 14.2L12 24L9.8 14.2L0 12L9.8 9.8L12 0Z" />
                  </svg>
                </div>

                <div className="relative flex flex-col items-start leading-none">
                  <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.18em] uppercase text-[#FFFBF0] font-sans">
                    Ask AI
                  </span>
                </div>

                {/* Micro Concierge Pill Badge */}
                <span className="hidden xl:inline-block rounded-full bg-[#A68A56]/25 border border-[#F5DE98]/40 px-1.5 py-0.2 text-[8px] font-semibold tracking-[0.14em] uppercase text-[#F5DE98]">
                  Concierge
                </span>

                {/* Radiant Live Pulse Dot */}
                <span className="relative flex h-2 w-2 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#10b981] opacity-75 animate-ping" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#34d399]" />
                </span>
              </div>
            </button>

            {/* Mobile Menu Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="inline-flex lg:hidden p-2 text-[#26231E] hover:text-[#A68A56] shrink-0"
              aria-label="Toggle Navigation"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#ECE5D6] py-4 space-y-2 bg-[#FDFBF6]">
            <a
              href="#bestsellers"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-xs font-semibold tracking-[0.16em] uppercase text-[#26231E] hover:bg-[#FAF5E9]"
            >
              Best Sellers
            </a>
            <a
              href="#recommender"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-xs font-semibold tracking-[0.16em] uppercase text-[#26231E] hover:bg-[#FAF5E9]"
            >
              AI Recommender
            </a>
            <a
              href="#products"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-xs font-semibold tracking-[0.16em] uppercase text-[#26231E] hover:bg-[#FAF5E9]"
            >
              Catalog
            </a>
            <a
              href="#guides"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-xs font-semibold tracking-[0.16em] uppercase text-[#26231E] hover:bg-[#FAF5E9]"
            >
              Buying Guides
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenQuiz();
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] hover:bg-[#FAF5E9] text-left"
            >
              <span className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4" /> AI Shopping Quiz
              </span>
              <span>→</span>
            </button>
          </div>
        )}
      </div>
    </motion.header>
  );
}
