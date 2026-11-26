"use client";

import React, { useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { Hero3DViewer } from "./three/Hero3DViewer";
import { Reveal } from "./motion/Reveal";

interface HeroProps {
  onSearchAi: (query: string) => void;
  onOpenQuiz: () => void;
  productCount: number;
}

export function Hero({ onSearchAi, onOpenQuiz, productCount }: HeroProps) {
  const [query, setQuery] = useState("");

  const popularPrompts = [
    { label: "College Laptop under $500", query: "Laptop under $500 for college students" },
    { label: "Quiet Bedroom Air Purifier", query: "Quiet bedroom air purifier with HEPA filter" },
    { label: "Daily Cast Iron Skillet", query: "Best cast iron skillet for daily cooking" },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    onSearchAi(query.trim());
  };

  return (
    <section className="relative overflow-hidden py-16 sm:py-24 bg-[#FDFBF6]">
      {/* Luxury Ambient Glow Background */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-70 dark:hidden"
        style={{
          background:
            "radial-gradient(ellipse 70% 50% at 30% 30%, rgba(247, 242, 232, 0.9) 0%, rgba(253, 251, 246, 0) 80%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 -z-10 hidden dark:block opacity-60"
        style={{
          background:
            "radial-gradient(ellipse 70% 50% at 30% 30%, rgba(166, 138, 86, 0.14) 0%, rgba(20, 18, 16, 0) 80%)",
        }}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Headline, Subtitle, AI Search, Capsules */}
          <div className="lg:col-span-6 text-left">
            <Reveal>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF5E9] px-4 py-1.5 text-[10px] sm:text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8A6D3B] border border-[#ECE5D6] shadow-[0_1px_4px_rgba(38,35,30,0.03)] mb-6">
                <span className="h-1.5 w-1.5 rounded-full bg-[#A68A56] animate-pulse" />
                <span>Independent Consumer Research & Editorial Advisory</span>
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <h1 className="text-4xl sm:text-6xl lg:text-7xl font-light tracking-tight text-[#26231E] font-serif-heading leading-[1.08]">
                Find, Compare & Choose the{" "}
                <span className="font-normal italic text-[#A68A56]">
                  Right Products
                </span>{" "}
                with Total Clarity.
              </h1>
            </Reveal>

            <Reveal delay={0.2}>
              <p className="mt-6 max-w-xl text-base sm:text-lg text-[#5E5849] leading-[1.75] font-light">
                Explore SupplyUSA product records and editorial guides. Ask Elena in plain English,
                compare documented specifications side-by-side, and choose with the evidence in view.
              </p>
            </Reveal>

            {/* Luxury AI Concierge Search Console */}
            <Reveal delay={0.3}>
              <div className="mt-8 max-w-xl">
                <form
                  onSubmit={handleSubmit}
                  className="group relative flex items-center w-full rounded-full bg-[#FFFFFF] border-2 border-[#D8CEBA] hover:border-[#A68A56] focus-within:border-[#A68A56] focus-within:ring-4 focus-within:ring-[#A68A56]/10 shadow-[0_4px_24px_rgba(38,35,30,0.06)] p-1.5 transition-all duration-300"
                >
                  <div className="flex items-center justify-center pl-4 pr-2 text-[#A68A56] shrink-0">
                    <Search className="h-4 w-4" />
                  </div>

                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ask Elena: 'quiet bedroom air purifier', 'laptop under $500'..."
                    className="w-full bg-transparent py-2.5 text-xs sm:text-sm text-[#26231E] placeholder:text-[#9A9282] focus:outline-hidden font-light min-w-0 pr-3"
                  />

                  {/* Refined Luxury Pill Submit Button */}
                  <button
                    type="submit"
                    className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#1F1C18] hover:bg-[#2C2720] text-[#FFFDF8] px-4 sm:px-6 py-2.5 text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] uppercase transition-all duration-200 border border-[#A68A56]/40 hover:border-[#D4AF37] shadow-[0_2px_8px_rgba(31,28,24,0.15)] cursor-pointer whitespace-nowrap active:scale-95"
                  >
                    <span className="hidden sm:inline">Ask Elena for Advice</span>
                    <span className="sm:hidden">Ask Elena</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                  </button>
                </form>

                {/* Prompt capsules */}
                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[10px] tracking-[0.16em] uppercase text-[#9A9282] font-semibold mr-1">
                    Curated:
                  </span>
                  {popularPrompts.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onSearchAi(item.query)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5E9] hover:bg-[#F0E8D5] px-3 py-1 text-[11px] text-[#5E5849] hover:text-[#26231E] border border-[#ECE5D6] transition-colors"
                    >
                      <span className="h-1 w-1 rounded-full bg-[#A68A56]" />
                      <span>{item.label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={onOpenQuiz}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#8A6D3B] border border-[#D8CEBA] hover:bg-[#FAF5E9] transition-colors"
                  >
                    Try the shopping quiz
                  </button>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Right Column: 3D Product Composition with React Three Fiber */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <Reveal delay={0.2} className="w-full">
              <Hero3DViewer />
            </Reveal>
          </div>
        </div>

        {/* Prestigious Editorial Credentials Ribbon */}
        <div className="mt-16 pt-8 border-t border-[#ECE5D6]">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="flex flex-col items-center justify-center p-3 text-center">
              <span className="text-3xl sm:text-4xl font-light font-serif-heading text-[#26231E]">
                258
              </span>
              <span className="mt-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B]">
                Editorial Guides
              </span>
              <span className="text-[11px] text-[#9A9282]">Buying advice & comparisons</span>
            </div>

            <div className="flex flex-col items-center justify-center p-3 text-center">
              <span className="text-3xl sm:text-4xl font-light font-serif-heading text-[#26231E]">
                {productCount.toLocaleString()}
              </span>
              <span className="mt-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B]">
                Product Records
              </span>
              <span className="text-[11px] text-[#9A9282]">Catalogued from SupplyUSA</span>
            </div>

            <div className="flex flex-col items-center justify-center p-3 text-center">
              <span className="text-3xl sm:text-4xl font-light font-serif-heading text-[#26231E]">
                Side-by-side
              </span>
              <span className="mt-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B]">
                Comparisons
              </span>
              <span className="text-[11px] text-[#9A9282]">Compare documented trade-offs</span>
            </div>

            <div className="flex flex-col items-center justify-center p-3 text-center">
              <span className="text-3xl sm:text-4xl font-light font-serif-heading text-[#26231E]">
                AI
              </span>
              <span className="mt-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B]">
                Shopping Advisor
              </span>
              <span className="text-[11px] text-[#9A9282]">Answers grounded in retrieved sources</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
