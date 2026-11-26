"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  Scale,
  X,
  ExternalLink,
  CheckCircle2,
  XCircle,
  ArrowRight,
  AlertTriangle,
  ShoppingBag,
} from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";
import type { Product } from "../lib/types";
import { resolveProductAffiliate } from "../lib/affiliate";

interface ComparisonSectionProps {
  comparedProducts: Product[];
  onRemoveProduct: (asinOrName: string) => void;
  onClearComparison: () => void;
  onOpenAiWithPrompt?: (prompt: string) => void;
}

export function ComparisonSection({
  comparedProducts,
  onRemoveProduct,
  onClearComparison,
  onOpenAiWithPrompt,
}: ComparisonSectionProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (comparedProducts.length === 0) {
    return null;
  }

  const allSpecKeys = Array.from(
    new Set(
      comparedProducts.flatMap((p) => Object.keys(p.specs || {}))
    )
  ).slice(0, 8);

  const getAffiliateInfo = (p: Product) => resolveProductAffiliate(p);

  return (
    <>
      {/* Floating Bottom Comparison Bar in Refined Linen & Dark Button */}
      <div className="fixed bottom-6 inset-x-0 z-40 px-6 pointer-events-none">
        <div className="mx-auto max-w-3xl rounded-sm border border-[#ECE5D6] bg-[#FFFFFF] p-4 shadow-[0_4px_24px_rgba(38,35,30,0.08)] pointer-events-auto flex items-center justify-between gap-4 animate-in slide-in-from-bottom-6 duration-300">
          <div className="flex items-center gap-3 overflow-x-auto py-1">
            <div className="label-boutique pl-1 shrink-0 flex items-center gap-1.5">
              <Scale className="h-3.5 w-3.5 text-[#A68A56]" />
              <span>Comparing ({comparedProducts.length}/3)</span>
            </div>

            {/* Thumbnail chips */}
            <div className="flex items-center gap-2">
              {comparedProducts.map((p) => (
                <div
                  key={p.asin || p.name}
                  className="group relative flex items-center gap-2 rounded-sm bg-[#F7F2E8] pl-2.5 pr-1.5 py-1 text-xs text-[#26231E] border border-[#ECE5D6]"
                >
                  <span className="truncate max-w-[120px] sm:max-w-[160px] font-medium">
                    {p.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveProduct(p.asin || p.name)}
                    className="p-1 text-[#9A9282] hover:text-[#9C4A3A] rounded-sm"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onClearComparison}
              className="text-xs font-medium text-[#9A9282] hover:text-[#26231E] px-2 py-1"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              className="btn-primary py-2 px-4 text-[10px]"
            >
              <span>View Diff Matrix</span>
              <ArrowRight className="h-3 w-3 text-[#A68A56]" />
            </button>
          </div>
        </div>
      </div>

      {/* Full Comparison Modal in Pure White with Linen Accents */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-sm border border-[#ECE5D6] bg-[#FFFFFF] p-8 sm:p-10 shadow-2xl text-[#26231E]">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-6 border-b border-[#ECE5D6]">
              <div className="flex items-center gap-4">
                <div className="rounded-sm bg-[#F7F2E8] p-3 text-[#A68A56] border border-[#ECE5D6]">
                  <Scale className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-2xl font-light font-serif-heading text-[#26231E]">
                    Side-by-Side Product Comparison
                  </h2>
                  <p className="text-xs text-[#5E5849] mt-0.5">
                    Comparing {comparedProducts.length} verified products with tested editorial data
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {onOpenAiWithPrompt && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onOpenAiWithPrompt(
                        `Compare ${comparedProducts.map((p) => p.name).join(" and ")} and explain which one I should choose.`
                      );
                    }}
                    className="btn-secondary py-2 text-[10px]"
                  >
                    <HallmarkIcon className="h-3.5 w-3.5 text-[#A68A56]" />
                    <span>Elena&apos;s Comparative Verdict</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-sm p-2 text-[#9A9282] hover:text-[#26231E] hover:bg-[#F7F2E8]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Comparison Matrix Table */}
            <div className="mt-8 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#ECE5D6]">
                    <th className="p-3 w-40 label-boutique text-[10px]">
                      Product
                    </th>
                    {comparedProducts.map((product) => (
                      <th
                        key={product.asin || product.name}
                        className="p-5 align-top min-w-[240px] max-w-[300px]"
                      >
                        <div className="relative flex flex-col items-start gap-3">
                          <button
                            type="button"
                            onClick={() => onRemoveProduct(product.asin || product.name)}
                            className="absolute top-0 right-0 p-1 text-[#9A9282] hover:text-[#9C4A3A]"
                            title="Remove"
                          >
                            <X className="h-4 w-4" />
                          </button>

                          {/* Image */}
                          <div
                            className="relative h-28 w-full rounded-[2px] bg-[#F7F2E8] p-3 flex items-center justify-center border border-[#ECE5D6]"
                            style={{ position: "relative" }}
                          >
                            {product.image?.src ? (
                              <Image
                                src={product.image.src}
                                alt={product.name}
                                fill
                                className="object-contain p-2"
                              />
                            ) : (
                              <ShoppingBag className="h-8 w-8 text-[#9A9282]/40" />
                            )}
                          </div>

                          <span className="label-boutique text-[10px]">
                            {product.label || `Pick #${product.rank || 1}`}
                          </span>

                          <h4 className="font-normal font-serif-heading text-lg text-[#26231E] line-clamp-2">
                            {product.name}
                          </h4>

                          <a
                            href={getAffiliateInfo(product).url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-primary w-full py-2 text-[10px]"
                            title={`Buy on ${getAffiliateInfo(product).retailerName}`}
                          >
                            <span>Check on {getAffiliateInfo(product).label}</span>
                            <ExternalLink className="h-3 w-3 text-[#A68A56]" />
                          </a>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#ECE5D6] text-xs">
                  {/* Best For Row */}
                  <tr>
                    <td className="p-3.5 font-medium text-[#26231E] bg-[#F7F2E8]/60">
                      Best Suited For
                    </td>
                    {comparedProducts.map((p) => (
                      <td key={p.asin || p.name} className="p-4 align-top text-[#5E5849] leading-[1.6]">
                        {p.bestFor || p.label || "Not specified in the available product record"}
                      </td>
                    ))}
                  </tr>

                  {/* Advantages (Pros) */}
                  <tr>
                    <td className="p-3.5 font-medium text-[#26231E] bg-[#F7F2E8]/60">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#A68A56]" />
                        <span>Advantages</span>
                      </div>
                    </td>
                    {comparedProducts.map((p) => (
                      <td key={p.asin || p.name} className="p-4 align-top">
                        {p.pros.length > 0 ? (
                          <ul className="space-y-1.5 text-[#5E5849] list-disc pl-4 marker:text-[#A68A56]">
                            {p.pros.map((pro, i) => (
                              <li key={i}>{pro}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-[#9A9282] italic">Not specified in the available product record</span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Disadvantages (Cons) in Muted Terracotta */}
                  <tr>
                    <td className="p-3.5 font-medium text-[#9C4A3A] bg-[#F7F2E8]/60">
                      <div className="flex items-center gap-1.5">
                        <XCircle className="h-3.5 w-3.5 text-[#9C4A3A]" />
                        <span>Disadvantages</span>
                      </div>
                    </td>
                    {comparedProducts.map((p) => (
                      <td key={p.asin || p.name} className="p-4 align-top">
                        {p.cons.length > 0 ? (
                          <ul className="space-y-1.5 text-[#5E5849] pl-4 list-disc marker:text-[#9C4A3A]">
                            {p.cons.map((con, i) => (
                              <li key={i}>{con}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-[#9A9282] italic">Not specified in the available product record</span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Drawbacks / Who should skip */}
                  <tr>
                    <td className="p-3.5 font-medium text-[#26231E] bg-[#F7F2E8]/60">
                      <div className="flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-[#A68A56]" />
                        <span>Drawback / Skip If</span>
                      </div>
                    </td>
                    {comparedProducts.map((p) => (
                      <td key={p.asin || p.name} className="p-4 align-top text-[#5E5849] leading-[1.6]">
                        {p.drawback || p.buyingAdvice || "Not specified in the available product record"}
                      </td>
                    ))}
                  </tr>

                  {/* Dynamic Spec Rows */}
                  {allSpecKeys.map((key) => (
                    <tr key={key}>
                      <td className="p-3.5 font-medium text-[#9A9282] bg-[#F7F2E8]/60">
                        {key}
                      </td>
                      {comparedProducts.map((p) => (
                        <td key={p.asin || p.name} className="p-4 align-top text-[#26231E]">
                          {p.specs?.[key] || "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
