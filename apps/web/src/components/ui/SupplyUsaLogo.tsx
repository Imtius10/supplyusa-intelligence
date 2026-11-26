import React from "react";

interface SupplyUsaLogoProps {
  /** Use "dark" when rendered on a dark surface (like Footer), or "auto" to follow light/dark theme */
  surface?: "auto" | "dark";
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function SupplyUsaLogo({
  surface = "auto",
  showTagline = false,
  size = "md",
  className = "",
}: SupplyUsaLogoProps) {
  const iconSize = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-10 w-10" : "h-8 w-8 sm:h-9 sm:w-9";
  const textSize =
    size === "sm"
      ? "text-xl"
      : size === "lg"
        ? "text-3xl"
        : "text-xl sm:text-2xl";

  const topRibbonClass =
    surface === "dark"
      ? "fill-[#FFFFFF]"
      : "fill-[#111827] dark:fill-[#F5EFE4]";

  const supplyTextClass =
    surface === "dark"
      ? "text-[#FFFFFF]"
      : "text-[#111827] dark:text-[#F5EFE4]";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Two-tone ribbon 'S' emblem */}
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        {/* Top dark/white ribbon sweep */}
        <path
          d="M40.5 8.5H23.2C15.6 8.5 10.2 12.6 8.7 18.8C7.6 23.2 9.6 27.1 13.7 28.7C14.8 25.1 17.6 22.8 22.4 22.1L26.2 21.5C21.3 20.6 19.3 18.7 19.9 16.4C20.5 14.3 23.0 13.1 26.8 13.1H35.6L40.5 8.5Z"
          className={topRibbonClass}
        />
        {/* Bottom gold ribbon sweep */}
        <path
          d="M7.5 39.5H24.8C32.4 39.5 37.8 35.4 39.3 29.2C40.4 24.8 38.4 20.9 34.3 19.3C33.2 22.9 30.4 25.2 25.6 25.9L21.8 26.5C26.7 27.4 28.7 29.3 28.1 31.6C27.5 33.7 25.0 34.9 21.2 34.9H12.4L7.5 39.5Z"
          fill="#D4AF37"
        />
      </svg>

      <span className="flex flex-col leading-none">
        <span className={`${textSize} font-bold tracking-tight font-sans`}>
          <span className={supplyTextClass}>Supply</span>
          <span className="text-[#D4AF37]">USA</span>
        </span>
        {showTagline && (
          <span
            className={`mt-1 text-[10px] tracking-[0.18em] uppercase font-medium ${
              surface === "dark" ? "text-[#D8CFC0]" : "text-[#7A7466] dark:text-[#D8CFC0]"
            }`}
          >
            Shop Smarter. Buy Better.
          </span>
        )}
      </span>
    </span>
  );
}
