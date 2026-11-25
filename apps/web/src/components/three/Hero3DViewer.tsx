"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import type { ProductFinish, CameraViewPreset } from "./HeroScene";
import type { HighlightedProduct } from "./HeroProductComposition";

// Lazy load Three.js scene with ssr: false to prevent SSR hydration mismatch
const HeroScene = dynamic(() => import("./HeroScene"), {
  ssr: false,
  loading: () => <HeroSceneSkeleton />,
});

function HeroSceneSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center min-h-[420px]">
      <div className="relative h-72 w-72 rounded-full border border-[#ECE5D6] bg-gradient-to-tr from-[#FAF5E9] to-[#FFFFFF] animate-pulse flex items-center justify-center">
        <div className="h-40 w-40 rounded-full border border-[#A68A56]/30 bg-[#FAF5E9]" />
      </div>
    </div>
  );
}

export function Hero3DViewer() {
  const [useFallback, setUseFallback] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [activeFinish, setActiveFinish] = useState<ProductFinish>("champagne");
  const [activeView, setActiveView] = useState<CameraViewPreset>("three_quarter");
  const [hoveredProduct, setHoveredProduct] = useState<HighlightedProduct | null>(null);

  useEffect(() => {
    setMounted(true);
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const isMobile = window.innerWidth < 640;

    try {
      const canvas = document.createElement("canvas");
      const gl =
        canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      if (!gl || prefersReducedMotion || isMobile) {
        setUseFallback(true);
      }
    } catch {
      setUseFallback(true);
    }
  }, []);

  if (!mounted) return <HeroSceneSkeleton />;

  // Luxury Static Fallback for reduced-motion or unsupported devices
  if (useFallback) {
    return (
      <div className="relative flex h-full min-h-[420px] w-full items-center justify-center p-6">
        <div className="relative w-full max-w-md rounded-3xl bg-gradient-to-tr from-[#FAF5E9] to-[#FFFFFF] p-8 border border-[#ECE5D6] shadow-[0_16px_40px_rgba(38,35,30,0.08)] flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF5E9] px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A6D3B] border border-[#ECE5D6] mb-5">
            <span>✦ Tested Categories Gallery</span>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full mb-6">
            <div className="p-3.5 rounded-2xl bg-white border border-[#ECE5D6] text-left">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A68A56]">Home</span>
              <p className="text-xs font-medium text-[#26231E] mt-0.5">HEPA Air Purifiers</p>
              <span className="text-[10px] text-[#9A9282]">393 Tested Products</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-[#ECE5D6] text-left">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A68A56]">Tech</span>
              <p className="text-xs font-medium text-[#26231E] mt-0.5">Studio Headphones</p>
              <span className="text-[10px] text-[#9A9282]">184 Tested Products</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-[#ECE5D6] text-left">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A68A56]">Kitchen</span>
              <p className="text-xs font-medium text-[#26231E] mt-0.5">Cast Iron Cookware</p>
              <span className="text-[10px] text-[#9A9282]">125 Tested Products</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-[#ECE5D6] text-left">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A68A56]">Health</span>
              <p className="text-xs font-medium text-[#26231E] mt-0.5">Ultrasonic Vessels</p>
              <span className="text-[10px] text-[#9A9282]">183 Tested Products</span>
            </div>
          </div>

          <p className="text-xs text-[#5E5849] leading-relaxed max-w-sm">
            Explore 1,274 independently reviewed products across 258 buying guides, with measured pros, cons, and lab specifications.
          </p>
        </div>
      </div>
    );
  }

  const finishes: { id: ProductFinish; label: string; swatch: string }[] = [
    { id: "champagne", label: "Champagne & Ceramic", swatch: "#D4B483" },
    { id: "obsidian", label: "Obsidian & Brass", swatch: "#1F1D1A" },
    { id: "silver", label: "Arctic & White", swatch: "#E0DFDB" },
  ];

  const cameraViews: { id: CameraViewPreset; label: string }[] = [
    { id: "three_quarter", label: "3/4 View" },
    { id: "front", label: "Front" },
    { id: "side", label: "Profile" },
    { id: "top", label: "Top" },
    { id: "detail", label: "Focus" },
  ];

  return (
    <div className="relative flex flex-col items-center w-full">
      {/* 3D Canvas Studio Container */}
      <div className="relative h-[420px] sm:h-[460px] lg:h-[520px] w-full cursor-grab active:cursor-grabbing select-none">
        <HeroScene
          finish={activeFinish}
          viewPreset={activeView}
          onHoverProduct={(p) => setHoveredProduct(p)}
        />

        {/* Floating Category Benchmark Badge (Top-Right) */}
        <div className="absolute top-3 right-3 pointer-events-none rounded-full bg-white/95 backdrop-blur-md px-3.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#8A6D3B] border border-[#ECE5D6] shadow-[0_2px_8px_rgba(38,35,30,0.04)]">
          ✦ Elena AI Core · Benchmark Studio
        </div>

        {/* 5 Camera View Angles Switcher (Top-Left) */}
        <div className="absolute top-3 left-3 flex flex-col gap-1 bg-white/90 backdrop-blur-md p-1.5 rounded-xl border border-[#ECE5D6] shadow-[0_2px_8px_rgba(38,35,30,0.04)] z-10">
          {cameraViews.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setActiveView(v.id)}
              className={`px-2.5 py-1 rounded-lg text-[9px] font-semibold tracking-wider uppercase transition-all text-left ${
                activeView === v.id
                  ? "bg-[#26231E] text-white shadow-xs"
                  : "text-[#5E5849] hover:bg-[#FAF5E9]"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>

        {/* Interactive Hover HUD / Product Focus Display (Floating Bottom Center) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[92%] sm:w-auto pointer-events-none z-10">
          {hoveredProduct ? (
            <div className="animate-in fade-in zoom-in-95 duration-200 rounded-2xl bg-[#26231E]/95 backdrop-blur-md px-4 py-2.5 text-white border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.25)] flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-[#D4B483] animate-ping" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#D4B483]">
                    {hoveredProduct.category}
                  </span>
                  <span className="text-[10px] text-white/40">·</span>
                  <span className="text-[10px] font-medium text-white/90">
                    {hoveredProduct.title}
                  </span>
                </div>
                <p className="text-[10px] text-white/60 font-light mt-0.5">
                  {hoveredProduct.badge}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-full bg-white/90 backdrop-blur-md px-4 py-1.5 text-[#5E5849] border border-[#ECE5D6] shadow-[0_2px_8px_rgba(38,35,30,0.04)] text-center text-[10px] font-medium flex items-center justify-center gap-2">
              <span className="text-[#A68A56]">✦</span>
              <span>Hover the AI core or any orbiting product to inspect its lab benchmark</span>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Material Finish Swatches */}
      <div className="mt-3 flex items-center gap-2 bg-white/95 backdrop-blur-md p-1.5 rounded-full border border-[#ECE5D6] shadow-2xs">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9A9282] pl-2.5 pr-1">
          Finish:
        </span>
        {finishes.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setActiveFinish(f.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-medium transition-all ${
              activeFinish === f.id
                ? "bg-[#26231E] text-white shadow-xs"
                : "text-[#5E5849] hover:bg-[#FAF5E9]"
            }`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full border border-black/10"
              style={{ backgroundColor: f.swatch }}
            />
            <span>{f.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
