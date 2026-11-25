"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  ExternalLink,
  CheckCircle2,
  ArrowRight,
  ShoppingBag,
  Scale,
  Award,
  Plus,
  Check,
} from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";
import type { Product } from "../lib/types";
import { resolveProductAffiliate } from "../lib/affiliate";
import { useCartStore } from "../store/useCartStore";

interface AiRecommenderCardProps {
  products: Product[];
  onOpenAiChat: (query: string) => void;
  onCompareProduct: (product: Product) => void;
}

interface Scenario {
  id: string;
  label: string;
  category: string;
  keyword: string;
  description: string;
}

const SCENARIOS: Scenario[] = [
  {
    id: "laptop",
    label: "College Laptops Under $500",
    category: "Tech & Gadgets",
    keyword: "laptop",
    description: "Lightweight, reliable battery life, balanced performance for coursework & everyday tasks.",
  },
  {
    id: "purifier",
    label: "Quiet Air Purifiers",
    category: "Home & Garden",
    keyword: "purifier",
    description: "True HEPA filtration, whisper-quiet sleep profiles under 26 dB, tested for bedroom use.",
  },
  {
    id: "kitchen",
    label: "Cast Iron & Cookware",
    category: "Kitchen",
    keyword: "skillet",
    description: "Pre-seasoned, superior heat retention, lifelong durability for daily culinary use.",
  },
  {
    id: "baby",
    label: "Baby Care Essentials",
    category: "Baby & Kids",
    keyword: "baby",
    description: "BPA-free materials, anti-colic ventilation, pediatrician verified safety standards.",
  },
];

export function AiRecommenderCard({
  products,
  onOpenAiChat,
  onCompareProduct,
}: AiRecommenderCardProps) {
  const [selectedScenarioId, setSelectedScenarioId] = useState("laptop");
  const activeScenario = SCENARIOS.find((s) => s.id === selectedScenarioId) || SCENARIOS[0];

  const recommendedPicks = React.useMemo(() => {
    const kw = activeScenario.keyword.toLowerCase();
    const matches = products.filter(
      (p) =>
        (p.name || "").toLowerCase().includes(kw) ||
        (p.category || "").toLowerCase().includes(kw) ||
        (p.summary || "").toLowerCase().includes(kw)
    );

    const prioritized = matches.sort((a, b) => {
      const aScore = (a.image?.src ? 5 : 0) + (a.pros?.length > 0 ? 3 : 0);
      const bScore = (b.image?.src ? 5 : 0) + (b.pros?.length > 0 ? 3 : 0);
      return bScore - aScore;
    });

    return prioritized.slice(0, 3);
  }, [products, activeScenario]);

  return (
    <section id="recommender" className="py-20 sm:py-24 bg-[#F7F2E8] border-y border-[#ECE5D6]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Main Outer Recommender Container: Pure White on Linen */}
        <div className="rounded-2xl bg-[#FFFFFF] p-6 sm:p-10 lg:p-12 border border-[#ECE5D6] shadow-[0_2px_12px_rgba(38,35,30,0.04)]">
          {/* Header */}
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-6 pb-8 border-b border-[#ECE5D6]">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5E9] px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border border-[#ECE5D6] mb-3">
                <HallmarkIcon className="h-3 w-3 text-[#A68A56]" />
                <span>Curated Laboratory Guidance</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-[#26231E] font-serif-heading">
                Smart Product Matcher
              </h2>
              <p className="text-xs sm:text-sm text-[#5E5849] mt-2 max-w-xl leading-[1.6]">
                Instant recommendations tailored to practical scenarios, backed by independent testing and direct spec comparisons.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onOpenAiChat(
                  `Help me choose the best ${activeScenario.label.toLowerCase()} based on current tested items.`
                )
              }
              className="btn-secondary rounded-lg"
            >
              <span>Ask Elena for Advice</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#A68A56]" />
            </button>
          </div>

          {/* Scenario Selector Pills */}
          <div className="mt-8 flex flex-wrap gap-2.5">
            {SCENARIOS.map((s) => {
              const isActive = s.id === selectedScenarioId;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedScenarioId(s.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-semibold tracking-[0.14em] uppercase transition-all duration-200 border ${
                    isActive
                      ? "bg-[#26231E] text-[#FDFBF6] border-[#26231E] shadow-xs"
                      : "bg-[#FFFFFF] text-[#5E5849] border-[#ECE5D6] hover:bg-[#FAF5E9] hover:text-[#26231E]"
                  }`}
                >
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>

          <p className="mt-3 text-xs text-[#9A9282] italic">
            {activeScenario.description}
          </p>

          {/* Recommended Product Cards Grid: Short default -> long on hover */}
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 items-start">
            {recommendedPicks.map((product, idx) => (
              <RecommenderPickCard
                key={product.asin || product.name || idx}
                product={product}
                idx={idx}
                onAskAi={() =>
                  onOpenAiChat(
                    `Tell me why the ${product.name} is recommended and compare its pros and cons.`
                  )
                }
                onCompare={() => onCompareProduct(product)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function RecommenderPickCard({
  product,
  idx,
  onAskAi,
  onCompare,
}: {
  product: Product;
  idx: number;
  onAskAi: () => void;
  onCompare: () => void;
}) {
  const [imgError, setImgError] = useState(false);
  const [added, setAdded] = useState(false);
  const addItem = useCartStore((state) => state.addItem);

  const affiliateInfo = resolveProductAffiliate(product);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    addItem(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#ECE5D6] bg-[#FFFFFF] p-5 shadow-[0_1px_3px_rgba(38,35,30,0.03)] transition-all duration-500 ease-out hover:scale-[1.03] hover:-translate-y-2 hover:rounded-[36px] hover:bg-[#FAF6EE] hover:border-[#A68A56] hover:shadow-[0_24px_48px_-12px_rgba(38,35,30,0.12),0_0_0_1.5px_rgba(166,138,86,0.35)] cursor-pointer">
      <div>
        {/* Top Badges */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5E9] group-hover:bg-[#FFFFFF] px-2.5 py-0.5 text-[9px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border border-[#ECE5D6] transition-colors duration-300">
            <Award className="h-2.5 w-2.5 text-[#A68A56]" />
            <span>Match #{idx + 1} · {product.label || "Top Pick"}</span>
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCompare();
            }}
            className="p-1.5 rounded-full text-[#9A9282] hover:text-[#26231E] bg-[#FAF5E9] group-hover:bg-[#FFFFFF] border border-[#ECE5D6] transition-colors"
            title="Add to comparison"
          >
            <Scale className="h-3 w-3 text-[#A68A56]" />
          </button>
        </div>

        {/* Product Image container */}
        <div
          className="relative h-44 w-full rounded-xl group-hover:rounded-[24px] bg-gradient-to-b from-[#FAF8F5] to-[#F5F0E6] p-3 flex items-center justify-center border border-[#ECE5D6]/70 overflow-hidden transition-all duration-500 ease-out"
          style={{ position: "relative" }}
        >
          {product.image?.src && !imgError ? (
            <Image
              src={product.image.src}
              alt={product.name}
              fill
              sizes="(max-width: 768px) 100vw, 33vw"
              className="object-contain p-3 transition-transform duration-700 ease-out group-hover:scale-105"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-[#9A9282]">
              <ShoppingBag className="h-6 w-6 text-[#A68A56]/50 mb-1" />
              <span className="text-[9px] uppercase tracking-wider text-[#8A6D3B]">Tested Choice</span>
            </div>
          )}
        </div>

        {/* Product Title: Short default */}
        <div className="mt-3.5">
          <h4 className="text-base font-normal font-serif-heading text-[#26231E] group-hover:text-[#8A6D3B] transition-colors duration-300 line-clamp-1 leading-tight">
            {product.name}
          </h4>
          <span className="text-[11px] text-[#9A9282] block mt-1">
            {product.category || "General"} · Lab Approved
          </span>
        </div>

        {/* Hover Expandable Details */}
        <div className="max-h-0 opacity-0 overflow-hidden group-hover:max-h-[300px] group-hover:opacity-100 transition-all duration-500 ease-out">
          <p className="mt-3 text-[11px] leading-[1.6] text-[#5E5849] line-clamp-2 border-t border-[#ECE5D6]/70 pt-2.5">
            <strong className="text-[#26231E] font-medium">Why recommended: </strong>
            {product.bestFor || product.summary || "High performance and verified durability."}
          </p>

          {product.pros.length > 0 && (
            <div className="mt-2.5 text-[10px] text-[#5E5849] flex items-start gap-1.5">
              <CheckCircle2 className="h-3 w-3 shrink-0 mt-0.5 text-[#2e7d32]" />
              <span className="line-clamp-1">{product.pros[0]}</span>
            </div>
          )}

          {/* Quick Action Buttons */}
          <div className="mt-3.5 flex items-center gap-2 pt-2 border-t border-[#ECE5D6]/60">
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

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAskAi();
              }}
              className="p-2 rounded-lg bg-[#FFFFFF] hover:bg-[#ECE5D6] text-[#26231E] border border-[#ECE5D6] transition-colors"
              title="Ask Elena for Advice"
            >
              <HallmarkIcon className="h-3.5 w-3.5 text-[#A68A56]" />
            </button>

            <a
              href={affiliateInfo.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="p-2 rounded-lg bg-[#FFFFFF] hover:bg-[#ECE5D6] text-[#26231E] border border-[#ECE5D6] transition-colors"
              title={`View on ${affiliateInfo.retailerName}`}
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#A68A56]" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
