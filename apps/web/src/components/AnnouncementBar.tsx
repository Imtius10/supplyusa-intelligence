"use client";

import React from "react";
import { Sparkles } from "lucide-react";

export function AnnouncementBar() {
  return (
    <div className="bg-[#26231E] text-[#FDFBF6] py-2 px-4 text-center text-[10px] sm:text-[11px] font-medium tracking-[0.16em] uppercase flex items-center justify-center gap-2">
      <Sparkles className="h-3 w-3 text-[#A68A56]" />
      <span>Complimentary Carbon-Neutral Shipping on all orders over $75</span>
      <span className="hidden md:inline text-[#A68A56]/60">·</span>
      <span className="hidden md:inline text-[#ECE5D6]/80">
        100% Verified Editorial Testing
      </span>
    </div>
  );
}
