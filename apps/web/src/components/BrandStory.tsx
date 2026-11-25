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
                Testing Without Compromise: The{" "}
                <span className="font-normal italic text-[#A68A56]">
                  SupplyUSA
                </span>{" "}
                Standard.
              </h2>
            </Reveal>

            <Reveal delay={0.2}>
              <p className="mt-6 text-sm sm:text-base text-[#5E5849] leading-[1.75] font-light">
                In an era crowded with sponsored product placements and automated promotional listings,
                SupplyUSA was founded on a singular commitment: absolute consumer clarity. Every editorial
                buying guide is independently researched, rigorously evaluated against standard criteria,
                and tested for daily reliability.
              </p>
            </Reveal>

            <Reveal delay={0.3}>
              <p className="mt-4 text-sm sm:text-base text-[#5E5849] leading-[1.75] font-light">
                Elena, our personal shopping advisor, is grounded directly in our laboratory data and 258 verified
                consumer reviews. She does not formulate fictional specifications or prioritize paid
                partnerships. You receive unbiased, transparent recommendations designed to last.
              </p>
            </Reveal>

            {/* 3 Value Pillars */}
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[#ECE5D6]">
              <div className="flex flex-col">
                <Award className="h-5 w-5 text-[#A68A56] mb-2" />
                <h4 className="font-semibold text-xs uppercase tracking-wider text-[#26231E]">
                  100% Unbiased
                </h4>
                <p className="text-xs text-[#9A9282] mt-1">
                  Zero paid brand placement influence.
                </p>
              </div>

              <div className="flex flex-col">
                <ShieldCheck className="h-5 w-5 text-[#A68A56] mb-2" />
                <h4 className="font-semibold text-xs uppercase tracking-wider text-[#26231E]">
                  Grounded Data
                </h4>
                <p className="text-xs text-[#9A9282] mt-1">
                  Strictly verified against tested catalogs.
                </p>
              </div>

              <div className="flex flex-col">
                <HeartHandshake className="h-5 w-5 text-[#A68A56] mb-2" />
                <h4 className="font-semibold text-xs uppercase tracking-wider text-[#26231E]">
                  Reader Supported
                </h4>
                <p className="text-xs text-[#9A9282] mt-1">
                  Transparent affiliate commissions at no extra cost.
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
                    ✦ Quality Assurance Certificate
                  </span>
                  <h3 className="mt-3 text-2xl font-serif-heading font-light text-[#26231E]">
                    &ldquo;If a product fails our durability protocol, it never enters our catalog.&rdquo;
                  </h3>
                  <div className="mt-6 pt-4 border-t border-[#ECE5D6] flex items-center justify-between text-xs text-[#9A9282]">
                    <span>SupplyUSA Editorial Board</span>
                    <span className="font-mono text-[10px]">VERIFIED 2026</span>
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
