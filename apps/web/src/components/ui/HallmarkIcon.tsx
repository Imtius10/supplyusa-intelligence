import React from "react";

interface HallmarkIconProps {
  className?: string;
  size?: number;
}

/**
 * Bespoke 8-point geometric luxury hallmark star.
 * Replaces generic cartoon/emoji sparkles (✨) with a high-end horological / boutique emblem.
 */
export function HallmarkIcon({ className = "h-3.5 w-3.5 text-[#A68A56]", size }: HallmarkIconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      {/* 8-point faceted luxury compass star */}
      <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
    </svg>
  );
}

export function LuxuryDiamondIcon({ className = "h-3.5 w-3.5 text-[#A68A56]", size }: HallmarkIconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      {/* Precision cut geometric diamond hallmark */}
      <path d="M12 2L2 9L12 22L22 9L12 2ZM4.4 9L12 4.1L19.6 9L12 19.3L4.4 9Z" />
    </svg>
  );
}
