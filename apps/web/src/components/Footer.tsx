import React from "react";
import Link from "next/link";
import { ShieldCheck, Cpu } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-[#ECE5D6] bg-[#F7F2E8] py-24 text-[#5E5849] text-xs">
      <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 pb-16 border-b border-[#ECE5D6]">
          {/* Brand Info */}
          <div className="md:col-span-2 space-y-5">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-light text-[#26231E] tracking-tight font-serif-heading">
                Supply
              </span>
              <span className="text-2xl font-normal italic text-[#A68A56] font-serif-heading">
                USA
              </span>
              <span className="ml-2 rounded-sm bg-[#FFFFFF] px-2 py-0.5 text-[9px] font-sans font-semibold tracking-[0.16em] uppercase text-[#A68A56] border border-[#ECE5D6]">
                Editorial Grounded
              </span>
            </div>

            <p className="max-w-md text-[#5E5849] leading-[1.7] text-xs">
              SupplyUSA is an independent consumer research publisher and intelligent shopping
              advisory. We do not sell products directly. Elena, our personal advisor, and our editorial
              guides help visitors discover, compare, and choose products through 100% verified,
              tested editorial data without promotional bias or invented specifications.
            </p>

            <div className="flex flex-wrap items-center gap-6 text-xs text-[#26231E] pt-2">
              <span className="inline-flex items-center gap-1.5 text-[#5E5849]">
                <ShieldCheck className="h-4 w-4 text-[#A68A56]" />
                <span className="tracking-wide">Verified Editorial Standards</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#5E5849]">
                <Cpu className="h-4 w-4 text-[#A68A56]" />
                <span className="tracking-wide">Anti-Hallucination Guardrails</span>
              </span>
            </div>
          </div>

          {/* Popular Categories */}
          <div className="space-y-4">
            <h4 className="label-boutique text-[10px]">
              Departments
            </h4>
            <ul className="space-y-2.5">
              <li>
                <a href="#products" className="text-[#5E5849] hover:text-[#A68A56] transition-colors">
                  Tech & Gadgets (147 picks)
                </a>
              </li>
              <li>
                <a href="#products" className="text-[#5E5849] hover:text-[#A68A56] transition-colors">
                  Home & Living (388 picks)
                </a>
              </li>
              <li>
                <a href="#products" className="text-[#5E5849] hover:text-[#A68A56] transition-colors">
                  Culinary Essentials (117 picks)
                </a>
              </li>
              <li>
                <a href="#products" className="text-[#5E5849] hover:text-[#A68A56] transition-colors">
                  Wellness & Health (122 picks)
                </a>
              </li>
              <li>
                <a href="#products" className="text-[#5E5849] hover:text-[#A68A56] transition-colors">
                  Baby & Kids Care (62 picks)
                </a>
              </li>
            </ul>
          </div>

          {/* Advisory Tools & Transparency */}
          <div className="space-y-4">
            <h4 className="label-boutique text-[10px]">
              Advisory Tools & Data
            </h4>
            <ul className="space-y-2.5">
              <li>
                <a href="#recommender" className="text-[#5E5849] hover:text-[#A68A56] transition-colors">
                  Product Matcher
                </a>
              </li>
              <li>
                <a href="#guides" className="text-[#5E5849] hover:text-[#A68A56] transition-colors">
                  258 Tested Buying Guides
                </a>
              </li>
              <li>
                <span className="text-[#9A9282]">Amazon Tag: supplyusa0b-20</span>
              </li>
              <li>
                <span className="text-[#9A9282]">Edge CDN Architecture</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Affiliate Disclosure & Copyright */}
        <div className="mt-12 text-center text-[#9A9282] text-[11px] leading-[1.7] max-w-3xl mx-auto space-y-2">
          <p>
            <strong>Amazon Affiliate Disclosure:</strong> As an Amazon Associate, SupplyUSA
            earns from qualifying purchases. When you purchase through links on our site, we
            may earn an affiliate commission at no additional cost to you.
          </p>
          <p>
            © {new Date().getFullYear()} SupplyUSA. All rights reserved. Designed in Refined Ivory & Linen with Next.js & Grounded Advisory Architecture.
          </p>
        </div>
      </div>
    </footer>
  );
}
