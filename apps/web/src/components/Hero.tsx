"use client";

import React, { useState } from "react";
import { Sparkles, ArrowRight, ShieldCheck, Cpu, Layers } from "lucide-react";
import { Hero3DViewer } from "./three/Hero3DViewer";
import { Reveal } from "./motion/Reveal";

interface HeroProps {
  onSearchAi: (query: string) => void;
  onOpenQuiz: () => void;
}

export function Hero({ onSearchAi, onOpenQuiz }: HeroProps) {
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
        className="pointer-events-none absolute inset-0 -z-10 opacity-70"
        style={{
          background:
            "radial-gradient(ellipse 70% 50% at 30% 30%, rgba(247, 242, 232, 0.9) 0%, rgba(253, 251, 246, 0) 80%)",
        }}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Headline, Subtitle, AI Search, Capsules */}
          <div className="lg:col-span-6 text-left">
            <Reveal>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF5E9] px-4 py-1.5 text-[10px] sm:text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8A6D3B] border border-[#ECE5D6] shadow-[0_1px_4px_rgba(38,35,30,0.03)] mb-6">
                <span className="h-1.5 w-1.5 rounded-full bg-[#A68A56] animate-pulse" />
                <span>Independent Consumer Research & AI Advisor</span>
                <span className="text-[#A68A56]/60">✦</span>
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
                Grounded in <strong className="font-medium text-[#26231E]">258 verified editorial guides</strong> and{" "}
                <strong className="font-medium text-[#26231E]">1,105 tested products</strong>. Ask in plain English,
                compare specifications side-by-side, and choose with zero advertising noise or hallucinated claims.
              </p>
            </Reveal>

            {/* Luxury AI Concierge Search Console */}
            <Reveal delay={0.3}>
              <div className="mt-8 max-w-xl">
                <div className="group relative p-[1.5px] rounded-2xl bg-gradient-to-r from-[#D4AF37]/40 via-[#F5E296] via-[#D4AF37]/60 to-[#AA771C]/40 shadow-[0_6px_28px_rgba(166,138,86,0.14)] hover:shadow-[0_10px_38px_rgba(166,138,86,0.24)] transition-all duration-300">
                  <form
                    onSubmit={handleSubmit}
                    className="relative flex items-center rounded-[14.5px] bg-[#FFFFFF] p-2 transition-all duration-300"
                  >
                    {/* Bespoke Artisan Luxury Emblem */}
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FAF5E9] to-[#F2EBDC] border border-[#D4AF37]/50 shadow-xs mr-2 group-focus-within:border-[#A68A56] transition-colors">
                      <svg
                        className="h-5 w-5 text-[#8A6D3B] drop-shadow-[0_1px_2px_rgba(138,109,59,0.2)] group-hover:rotate-45 transition-transform duration-500"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                      >
                        <path d="M12 0L14.2 9.8L24 12L14.2 14.2L12 24L9.8 14.2L0 12L9.8 9.8L12 0Z" />
                      </svg>
                    </div>

                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Ask AI Concierge: 'Quiet bedroom air purifier', 'Laptop under $500'..."
                      className="w-full bg-transparent py-2.5 text-xs sm:text-sm text-[#26231E] placeholder:text-[#9A9282] focus:outline-hidden font-normal"
                    />

                    {/* Luxury Submit CTA */}
                    <button
                      type="submit"
                      className="group/btn relative shrink-0 overflow-hidden rounded-xl bg-gradient-to-r from-[#26231E] via-[#332E27] to-[#26231E] py-2.5 px-4 sm:px-5 text-[#FDFBF6] text-[10px] sm:text-[11px] font-semibold tracking-[0.16em] uppercase border border-[#A68A56]/60 shadow-[0_2px_8px_rgba(38,35,30,0.2)] hover:border-[#D4AF37] hover:shadow-[0_4px_16px_rgba(166,138,86,0.35)] transition-all duration-300 flex items-center gap-2 cursor-pointer"
                    >
                      <span className="absolute inset-0 bg-gradient-to-r from-transparent via-[#FFF5C0]/20 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-700 ease-out" />
                      <span className="relative z-10 text-[#FFFBF0]">Ask AI</span>
                      <ArrowRight className="relative z-10 h-3 w-3 text-[#F5DE98] group-hover/btn:translate-x-0.5 transition-transform" />
                    </button>
                  </form>
                </div>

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
                      className="inline-flex items-center gap-1 rounded-full bg-[#FAF5E9] hover:bg-[#F0E8D5] px-3 py-1 text-[11px] text-[#5E5849] hover:text-[#26231E] border border-[#ECE5D6] transition-colors"
                    >
                      <span className="text-[9px] text-[#A68A56]">✦</span>
                      <span>{item.label}</span>
                    </button>
                  ))}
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
              <span className="text-[11px] text-[#9A9282]">Independently reviewed</span>
            </div>

            <div className="flex flex-col items-center justify-center p-3 text-center">
              <span className="text-3xl sm:text-4xl font-light font-serif-heading text-[#26231E]">
                1,105
              </span>
              <span className="mt-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B]">
                Tested Products
              </span>
              <span className="text-[11px] text-[#9A9282]">Verified specifications</span>
            </div>

            <div className="flex flex-col items-center justify-center p-3 text-center">
              <span className="text-3xl sm:text-4xl font-light font-serif-heading text-[#26231E]">
                100%
              </span>
              <span className="mt-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B]">
                Grounded Claims
              </span>
              <span className="text-[11px] text-[#9A9282]">Zero AI hallucinations</span>
            </div>

            <div className="flex flex-col items-center justify-center p-3 text-center">
              <span className="text-3xl sm:text-4xl font-light font-serif-heading text-[#26231E]">
                0
              </span>
              <span className="mt-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8A6D3B]">
                Paid Placements
              </span>
              <span className="text-[11px] text-[#9A9282]">Pure reader editorial</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
