"use client";

import React, { useState, useMemo } from "react";
import { Search, AlertCircle, X, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";
import { Header } from "./Header";
import { Hero } from "./Hero";
import { BestSellersCarousel } from "./BestSellersCarousel";
import { CategoriesShowcase } from "./CategoriesShowcase";
import { BrandStory } from "./BrandStory";
import { AiRecommenderCard } from "./AiRecommenderCard";
import { CategoryFilter } from "./CategoryFilter";
import { ProductCard } from "./ProductCard";
import { FeaturedGuides } from "./FeaturedGuides";
import { ComparisonSection } from "./ComparisonSection";
import { CartDrawer } from "./CartDrawer";
import { ProductQuickViewModal } from "./ProductQuickViewModal";
import { AiShoppingQuizModal } from "./AiShoppingQuizModal";
import { FloatingAiChat } from "./FloatingAiChat";
import { Footer } from "./Footer";
import { SmoothScroll } from "./motion/SmoothScroll";
import { useAiChatStore } from "../store/useAiChatStore";
import type { Product, Article, CategorySummary } from "../lib/types";

interface HomeClientProps {
  products: Product[];
  bestSellers?: Product[];
  categories: CategorySummary[];
  featuredGuides: Article[];
}

export function HomeClient({
  products,
  bestSellers,
  categories,
  featuredGuides,
}: HomeClientProps) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchFilter, setSearchFilter] = useState("");
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [visibleProductCount, setVisibleProductCount] = useState(24);
  const [productPage, setProductPage] = useState(0);
  const productScrollRef = React.useRef<HTMLDivElement>(null);
  const [comparedProducts, setComparedProducts] = useState<Product[]>([]);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [isQuizModalOpen, setIsQuizModalOpen] = useState(false);

  const openAiChat = useAiChatStore((state) => state.openChat);

  // Compare toggling logic
  const handleToggleCompare = (product: Product) => {
    const key = product.asin || product.name;
    const exists = comparedProducts.some((p) => (p.asin || p.name) === key);

    if (exists) {
      setComparedProducts((prev) => prev.filter((p) => (p.asin || p.name) !== key));
    } else {
      if (comparedProducts.length >= 3) {
        alert("You can compare up to 3 products at a time.");
        return;
      }
      setComparedProducts((prev) => [...prev, product]);
    }
  };

  const handleRemoveCompare = (key: string) => {
    setComparedProducts((prev) => prev.filter((p) => (p.asin || p.name) !== key));
  };

  const handleOpenAi = (query = "") => {
    openAiChat(query);
  };

  // Filtered products list
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Category filter
      if (selectedCategory !== "All" && p.category !== selectedCategory) {
        return false;
      }

      // Search term filter
      if (searchFilter.trim()) {
        const q = searchFilter.toLowerCase();
        const matchesName = (p.name || "").toLowerCase().includes(q);
        const matchesSummary = (p.summary || "").toLowerCase().includes(q);
        const matchesCat = (p.category || "").toLowerCase().includes(q);
        const matchesBestFor = (p.bestFor || "").toLowerCase().includes(q);
        return matchesName || matchesSummary || matchesCat || matchesBestFor;
      }

      return true;
    });
  }, [products, selectedCategory, searchFilter]);

  return (
    <SmoothScroll>
      <div className="flex min-h-screen flex-col bg-[#FDFBF6] text-[#5E5849] selection:bg-[#A68A56]/20 selection:text-[#26231E]">
        {/* 2. Scroll-Aware Minimal Luxury Header */}
        <Header
          comparedCount={comparedProducts.length}
          onOpenCompare={() => {
            if (comparedProducts.length === 0) {
              setComparedProducts(products.slice(0, 2));
            }
          }}
          onOpenAiChat={handleOpenAi}
          onOpenQuiz={() => setIsQuizModalOpen(true)}
        />

        <main className="flex-1">
          {/* 3. Hero Section with 3D React Three Fiber Product Viewer */}
          <Hero
            onSearchAi={handleOpenAi}
            onOpenQuiz={() => setIsQuizModalOpen(true)}
            productCount={products.length}
          />

          {/* 4. Best Sellers Embla Carousel - Curated Diverse Categories */}
          <BestSellersCarousel
            products={bestSellers && bestSellers.length > 0 ? bestSellers : products}
            onToggleCompare={handleToggleCompare}
            onAskAi={(p) => handleOpenAi(`Tell me more about ${p.name}`)}
            onQuickView={(p) => setQuickViewProduct(p)}
          />

          {/* 5. PREMIUM ALL CATEGORIES SHOWCASE SECTION */}
          <CategoriesShowcase
            onSelectCategory={(catName) => setSelectedCategory(catName)}
          />

          {/* 6. Brand Manifesto Story with Lab Certificate */}
          <BrandStory />

          {/* 7. AI Recommender Card Section */}
          <AiRecommenderCard
            onOpenAiChat={handleOpenAi}
          />

          {/* 8. Full Product Catalog with In-Page Department Selector */}
          <section className="py-20 sm:py-28 bg-[#FDFBF6]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              {/* Department Pills */}
              <CategoryFilter
                categories={categories}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
              />

              {/* Product Grid Header */}
              <div id="products" className="pt-8 sm:pt-12">
                <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 mb-12">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5E9] px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border border-[#ECE5D6] mb-3">
                      <HallmarkIcon className="h-3 w-3 text-[#A68A56]" />
                      <span>SupplyUSA Product Catalog</span>
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-[#26231E] font-serif-heading">
                      Trending & Top-Rated Products
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5E5849] mt-2 max-w-xl leading-[1.6]">
                      Browse product records with available specifications, pros, cons, and buying advice. Cards expand on hover to reveal more detail.
                    </p>
                  </div>

                  {/* Search Bar */}
                  <div className="relative w-full sm:w-80">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A68A56]" />
                    <input
                      type="text"
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      placeholder="Filter products or specs..."
                      className="w-full rounded-full bg-[#FFFFFF] pl-10 pr-10 py-2.5 text-xs text-[#26231E] placeholder:text-[#9A9282] border border-[#ECE5D6] shadow-xs focus:outline-hidden focus:border-[#A68A56] focus:shadow-[0_4px_16px_rgba(166,138,86,0.1)] transition-all"
                    />
                    {searchFilter && (
                      <button
                        type="button"
                        onClick={() => setSearchFilter("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#9A9282] hover:text-[#26231E]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Cards View: Horizontal Scroll Shelf by default (or 6-card paged) + View All Grid */}
                {filteredProducts.length > 0 ? (
                  <>
                    {!showAllProducts ? (
                      <div className="relative">
                        <div className="flex items-center justify-between mb-4">
                          <span className="text-[11px] font-medium text-[#9A9282]">
                            Scroll horizontally or use arrows to browse ({Math.min((productPage + 1) * 6, filteredProducts.length)} of {filteredProducts.length})
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                productScrollRef.current?.scrollBy({ left: -360, behavior: "smooth" });
                                setProductPage((p) => Math.max(0, p - 1));
                              }}
                              className="p-2 rounded-full bg-[#FFFFFF] hover:bg-[#FAF5E9] border border-[#DDD3C0] text-[#26231E] hover:border-[#A68A56] transition-colors shadow-2xs"
                              aria-label="Scroll products left"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                productScrollRef.current?.scrollBy({ left: 360, behavior: "smooth" });
                                setProductPage((p) =>
                                  (p + 1) * 6 < filteredProducts.length ? p + 1 : 0
                                );
                              }}
                              className="p-2 rounded-full bg-[#FFFFFF] hover:bg-[#FAF5E9] border border-[#DDD3C0] text-[#26231E] hover:border-[#A68A56] transition-colors shadow-2xs"
                              aria-label="Scroll products right"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div
                          ref={productScrollRef}
                          className="flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory scroll-smooth"
                        >
                          {filteredProducts.slice(0, 36).map((product) => {
                            const key = product.asin || product.name;
                            const isCompared = comparedProducts.some(
                              (p) => (p.asin || p.name) === key
                            );

                            return (
                              <div
                                key={key}
                                className="flex-[0_0_85%] sm:flex-[0_0_48%] lg:flex-[0_0_31.5%] min-w-0 snap-start"
                              >
                                <ProductCard
                                  product={product}
                                  isCompared={isCompared}
                                  onToggleCompare={handleToggleCompare}
                                  onAskAi={(p) =>
                                    handleOpenAi(`Tell me about the pros and cons of ${p.name}`)
                                  }
                                  onQuickView={(p) => setQuickViewProduct(p)}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-8">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 grid-auto-rows-fr">
                          {filteredProducts.slice(0, visibleProductCount).map((product) => {
                            const key = product.asin || product.name;
                            const isCompared = comparedProducts.some(
                              (p) => (p.asin || p.name) === key
                            );

                            return (
                              <ProductCard
                                key={key}
                                product={product}
                                isCompared={isCompared}
                                onToggleCompare={handleToggleCompare}
                                onAskAi={(p) =>
                                  handleOpenAi(`Tell me about the pros and cons of ${p.name}`)
                                }
                                onQuickView={(p) => setQuickViewProduct(p)}
                              />
                            );
                          })}
                        </div>
                        {visibleProductCount < filteredProducts.length && (
                          <div className="flex justify-center">
                            <button
                              type="button"
                              onClick={() =>
                                setVisibleProductCount((c) => Math.min(c + 24, filteredProducts.length))
                              }
                              className="inline-flex items-center gap-2 rounded-full bg-[#FAF5E9] hover:bg-[#F0E8D5] text-[#8A6D3B] px-7 py-3 text-xs font-semibold tracking-[0.14em] uppercase border border-[#DDD3C0] transition-colors cursor-pointer"
                            >
                              Load More ({visibleProductCount} of {filteredProducts.length} shown)
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* View All Products Toggle Button */}
                    {filteredProducts.length > 6 && (
                      <div className="mt-12 sm:mt-14 flex justify-center">
                        <button
                          type="button"
                          onClick={() => {
                            if (showAllProducts) {
                              setShowAllProducts(false);
                              setVisibleProductCount(24);
                            } else {
                              setShowAllProducts(true);
                            }
                          }}
                          className="group inline-flex items-center gap-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#26231E] text-[#26231E] hover:text-[#FDFBF6] px-8 py-3.5 text-xs font-semibold tracking-[0.16em] uppercase border-2 border-[#DDD3C0] hover:border-[#26231E] shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer"
                        >
                          <span>
                            {showAllProducts
                              ? "Show Less (6 Items)"
                              : `View All ${filteredProducts.length} Products`}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 text-[#A68A56] group-hover:text-[#D4AF37] transition-transform duration-300 ${
                              showAllProducts ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center p-16 rounded-2xl border border-[#ECE5D6] bg-[#FFFFFF] text-center shadow-xs">
                    <AlertCircle className="h-8 w-8 text-[#A68A56] mb-3" />
                    <h3 className="text-xl font-normal font-serif-heading text-[#26231E]">
                      No products found
                    </h3>
                    <p className="text-xs text-[#9A9282] mt-1 max-w-sm">
                      No items matched &ldquo;{searchFilter}&rdquo; in {selectedCategory}. Try resetting filters.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory("All");
                        setSearchFilter("");
                      }}
                      className="btn-primary mt-6 rounded-lg py-2.5 px-6 text-[10px]"
                    >
                      Reset All Filters
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 9. Featured Editorial Buying Guides */}
          <FeaturedGuides
            guides={featuredGuides}
            onAskAiGuide={(guide) =>
              handleOpenAi(
                `What are the key lab findings and top recommended products in the guide: "${guide.title}"?`
              )
            }
          />
        </main>

        {/* 10. Zustand Slide-In Cart Drawer */}
        <CartDrawer />

        {/* 11. Product Quick View Modal */}
        <ProductQuickViewModal
          product={quickViewProduct}
          onClose={() => setQuickViewProduct(null)}
          onAskAi={(p) => handleOpenAi(`Tell me all details about ${p.name}`)}
        />

        {/* 12. Sticky Comparison Bar & Drawer */}
        <ComparisonSection
          comparedProducts={comparedProducts}
          onRemoveProduct={handleRemoveCompare}
          onClearComparison={() => setComparedProducts([])}
          onOpenAiWithPrompt={handleOpenAi}
        />

        {/* 13. AI Shopping Quiz Modal */}
        <AiShoppingQuizModal
          isOpen={isQuizModalOpen}
          onClose={() => setIsQuizModalOpen(false)}
        />

        {/* 14. Single Unified AI Shopping Advisor (Trigger & Console) */}
        <FloatingAiChat onCompareProduct={handleToggleCompare} />

        {/* 15. Footer */}
        <Footer />
      </div>
    </SmoothScroll>
  );
}
