"use client";

import React from "react";
import { ShieldCheck, Award, Microscope, HeartHandshake } from "lucide-react";
import { Reveal } from "./motion/Reveal";

export function BrandStory() {
  return (
    <section className="py-24 sm:py-32 bg-[#FDFBF6] border-y border-[#ECE5D6] overflow-hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Story Narrative */}
          <div className="lg:col-span-7">
            <Reveal>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5E9] px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border border-[#ECE5D6] mb-4">
                <Microscope className="h-3 w-3 text-[#A68A56]" />
                <span>Our Editorial Manifesto</span>
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <h2 className="text-3xl sm:text-5xl font-light tracking-tight text-[#26231E] font-serif-heading leading-[1.12]">
                Choose with clarity. The{" "}
                <span className="font-normal italic text-[#A68A56]">
                  SupplyUSA
                </span>{" "}
                Shopping Advisor.
              </h2>
            </Reveal>

            <Reveal delay={0.2}>
              <p className="mt-6 text-sm sm:text-base text-[#5E5849] leading-[1.75] font-light">
                SupplyUSA&apos;s editorial buying guides bring product information together to help shoppers
                understand available options, relevant features, and trade-offs.
              </p>
            </Reveal>

            <Reveal delay={0.3}>
              <p className="mt-4 text-sm sm:text-base text-[#5E5849] leading-[1.75] font-light">
                Elena uses retrieved SupplyUSA product records and buying guides to answer questions.
                Recommendations include only details available in those sources, and the assistant calls
                out when a requested detail is missing.
              </p>
            </Reveal>

            {/* 3 Value Pillars */}
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[#ECE5D6]">
              <div className="flex flex-col">
                <Award className="h-5 w-5 text-[#A68A56] mb-2" />
                <h4 className="font-semibold text-xs uppercase tracking-wider text-[#26231E]">
                  Source-aware
                </h4>
                <p className="text-xs text-[#9A9282] mt-1">
                  Answers use matching SupplyUSA product records and guides.
                </p>
              </div>

              <div className="flex flex-col">
                <ShieldCheck className="h-5 w-5 text-[#A68A56] mb-2" />
                <h4 className="font-semibold text-xs uppercase tracking-wider text-[#26231E]">
                  Grounded Data
                </h4>
                <p className="text-xs text-[#9A9282] mt-1">
                  Missing details are called out instead of guessed.
                </p>
              </div>

              <div className="flex flex-col">
                <HeartHandshake className="h-5 w-5 text-[#A68A56] mb-2" />
                <h4 className="font-semibold text-xs uppercase tracking-wider text-[#26231E]">
                  Affiliate links
                </h4>
                <p className="text-xs text-[#9A9282] mt-1">
                  Some retailer links may earn SupplyUSA a commission.
                </p>
              </div>
            </div>
          </div>

          {/* Luxury Visual Showcase */}
          <div className="lg:col-span-5">
            <Reveal delay={0.2}>
              <div className="relative rounded-3xl bg-gradient-to-tr from-[#FAF5E9] to-[#FFFFFF] p-8 border border-[#ECE5D6] shadow-[0_8px_32px_rgba(38,35,30,0.05)]">
                <div className="rounded-2xl border border-[#ECE5D6] bg-white p-6 shadow-xs">
                  <span className="text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B]">
                    ✦ Elena&apos;s shopping workflow
                  </span>
                  <h3 className="mt-3 text-2xl font-serif-heading font-light text-[#26231E]">
                    Retrieve relevant records. Compare supported details. Share useful guides and retailer links.
                  </h3>
                  <div className="mt-6 pt-4 border-t border-[#ECE5D6] flex items-center justify-between text-xs text-[#9A9282]">
                    <span>SupplyUSA Product Research</span>
                    <span className="font-mono text-[10px]">RAG + AI</span>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
