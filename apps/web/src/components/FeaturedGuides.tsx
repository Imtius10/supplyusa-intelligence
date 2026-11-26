"use client";

import React, { useState } from "react";
import Image from "next/image";
import { BookOpen, Clock, Layers, ArrowUpRight, ChevronDown } from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";
import type { Article } from "../lib/types";

interface FeaturedGuidesProps {
  guides: Article[];
  onAskAiGuide?: (guide: Article) => void;
}

export function FeaturedGuides({ guides, onAskAiGuide }: FeaturedGuidesProps) {
  const [showAllGuides, setShowAllGuides] = useState(false);
  const displayedGuides = showAllGuides ? guides : guides.slice(0, 6);

  return (
    <section id="guides" className="py-20 sm:py-24 bg-[#F7F2E8] border-t border-[#ECE5D6]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 mb-12">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF] px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border border-[#ECE5D6] mb-3">
              <BookOpen className="h-3 w-3 text-[#A68A56]" />
              <span>SupplyUSA Editorial Guides</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-[#26231E] font-serif-heading">
              Featured In-Depth Buying Guides
            </h2>
            <p className="text-xs sm:text-sm text-[#5E5849] mt-2 max-w-xl leading-[1.6]">
              Unbiased reviews with tested pros, cons, and side-by-side spec comparisons across every major category.
            </p>
          </div>
        </div>

        {/* 6 Cards by default in 3-column responsive grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 grid-auto-rows-fr">
          {displayedGuides.map((guide, idx) => (
            <GuideCard key={guide.slug || idx} guide={guide} onAskAi={onAskAiGuide} />
          ))}
        </div>

        {/* View All Guides Toggle Button */}
        {guides.length > 6 && (
          <div className="mt-12 sm:mt-14 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAllGuides(!showAllGuides)}
              className="group inline-flex items-center gap-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#26231E] text-[#26231E] hover:text-[#FDFBF6] px-8 py-3.5 text-xs font-semibold tracking-[0.16em] uppercase border-2 border-[#DDD3C0] hover:border-[#26231E] shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer"
            >
              <span>
                {showAllGuides
                  ? "Show Less (6 Guides)"
                  : `View All ${guides.length} Buying Guides`}
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[#A68A56] group-hover:text-[#D4AF37] transition-transform duration-300 ${
                  showAllGuides ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function GuideCard({ guide, onAskAi }: { guide: Article; onAskAi?: (guide: Article) => void }) {
  const [imgError, setImgError] = useState(false);
  const liveUrl = guide.url || `https://www.supplyusa.com${guide.slug}/`;

  return (
    <a
      href={liveUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="group h-full flex flex-col justify-between overflow-hidden rounded-2xl border border-[#ECE5D6] bg-[#FFFFFF] p-6 sm:p-7 shadow-[0_2px_12px_rgba(38,35,30,0.04)] transition-all duration-500 ease-out hover:scale-[1.03] hover:-translate-y-2 hover:rounded-[36px] hover:bg-[#FAF6EE] hover:border-[#A68A56] hover:shadow-[0_20px_40px_-12px_rgba(38,35,30,0.12),0_0_0_1.5px_rgba(166,138,86,0.35)]"
    >
      <div>
        {/* Hero image container */}
        <div
          className="relative h-44 w-full overflow-hidden rounded-xl group-hover:rounded-[24px] bg-[#F7F2E8] border border-[#ECE5D6]/70 transition-all duration-500 ease-out"
          style={{ position: "relative" }}
        >
          {guide.heroImage && !imgError ? (
            <Image
              src={guide.heroImage}
              alt={guide.title}
              fill
              sizes="(max-width: 768px) 100vw, 33vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#F7F2E8] text-[#9A9282]">
              <BookOpen className="h-8 w-8 text-[#A68A56]/40" />
            </div>
          )}

          {guide.category && (
            <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 backdrop-blur-xs px-2.5 py-0.5 text-[9px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B] border border-[#ECE5D6]/80 shadow-xs">
              {guide.category}
            </span>
          )}
        </div>

        {/* Title and metadata */}
        <div className="mt-5">
          <div className="flex min-h-4 items-center gap-3 text-xs text-[#9A9282] mb-2 font-medium">
            {guide.readMinutes && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3 text-[#A68A56]" />
                {guide.readMinutes} min read
              </span>
            )}
            {guide.products && guide.products.length > 0 && (
              <span className="flex items-center gap-1">
                <Layers className="h-3 w-3 text-[#A68A56]" />
                {guide.products.length} tested picks
              </span>
            )}
          </div>

          <h3 className="text-xl font-normal font-serif-heading text-[#26231E] group-hover:text-[#8A6D3B] transition-colors duration-300 line-clamp-2 min-h-[2.75em] leading-snug">
            {guide.title}
          </h3>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-[#ECE5D6] flex items-center justify-between text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B] group-hover:text-[#26231E] transition-colors">
        <span className="flex items-center gap-1">
          <span>Read Editorial Guide</span>
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
        {onAskAi && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onAskAi(guide);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5E9] hover:bg-[#F0E8D5] px-3 py-1 text-[10px] text-[#8A6D3B] hover:text-[#26231E] border border-[#ECE5D6] transition-colors font-medium shadow-2xs"
          >
            <HallmarkIcon className="h-3 w-3 text-[#A68A56]" />
            <span>Ask Elena</span>
          </button>
        )}
      </div>
    </a>
  );
}
