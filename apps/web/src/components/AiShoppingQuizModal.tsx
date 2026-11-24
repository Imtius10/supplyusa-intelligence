"use client";

import React, { useState } from "react";
import { X, Check, ArrowRight, ExternalLink } from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";
import type { Product } from "../lib/types";
import { resolveProductAffiliate } from "../lib/affiliate";

interface AiShoppingQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  onSelectProduct?: (product: Product) => void;
}

export function AiShoppingQuizModal({
  isOpen,
  onClose,
  products,
  onSelectProduct,
}: AiShoppingQuizModalProps) {
  const [step, setStep] = useState(1);
  const [categoryChoice, setCategoryChoice] = useState("Tech");
  const [primaryGoal, setPrimaryGoal] = useState("Best value for money");
  const [budgetTier, setBudgetTier] = useState("Budget (<$200)");
  const [results, setResults] = useState<Product[]>([]);

  if (!isOpen) return null;

  const handleFinish = () => {
    const filtered = products
      .filter((p) => {
        if (categoryChoice === "Tech") {
          return p.category === "Tech & Gadgets" || p.name.toLowerCase().includes("laptop");
        }
        if (categoryChoice === "Home") {
          return (
            p.category === "Home & Garden" ||
            p.name.toLowerCase().includes("purifier") ||
            p.name.toLowerCase().includes("heater")
          );
        }
        if (categoryChoice === "Kitchen") {
          return p.category === "Kitchen" || p.name.toLowerCase().includes("skillet");
        }
        return true;
      })
      .slice(0, 3);

    setResults(filtered.length > 0 ? filtered : products.slice(0, 3));
    setStep(4);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl rounded-3xl border border-[#EAE2CE] bg-[#FFFDF8] p-6 sm:p-8 shadow-2xl text-[#2B2823]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#EAE2CE]">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#FAF5E9] p-2 text-[#8A6D3B] border border-[#EAE2CE]">
              <HallmarkIcon className="h-5 w-5 text-[#8A6D3B]" />
            </div>
            <div>
              <h3 className="text-xl font-bold font-serif-heading text-[#2B2823]">
                AI Shopping Match Quiz
              </h3>
              <p className="text-xs text-[#7A7466]">
                Answer 3 quick questions to receive personalized, verified product picks
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-[#7A7466] hover:text-[#2B2823] hover:bg-[#FAF5E9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Progress */}
        <div className="mt-4 flex items-center gap-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                step >= s ? "bg-[#8A6D3B]" : "bg-[#EAE2CE]"
              }`}
            />
          ))}
        </div>

        {/* Question Steps */}
        <div className="mt-6 min-h-[220px]">
          {step === 1 && (
            <div className="space-y-4">
              <h4 className="text-base font-bold font-serif-heading text-[#2B2823]">
                1. What category of product are you searching for?
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: "Tech", label: "Tech & Gadgets", desc: "Laptops, monitors, chargers" },
                  { id: "Home", label: "Home & Garden", desc: "Air purifiers, furniture, tools" },
                  { id: "Kitchen", label: "Kitchen & Cookware", desc: "Oven pans, skillets, knives" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCategoryChoice(opt.id)}
                    className={`p-4 rounded-2xl border text-left transition-all ${
                      categoryChoice === opt.id
                        ? "bg-[#FAF5E9] border-[#8A6D3B] text-[#2B2823] shadow-xs"
                        : "bg-white border-[#EAE2CE] text-[#7A7466] hover:bg-[#FAF5E9]"
                    }`}
                  >
                    <div className="font-bold text-sm text-[#2B2823] font-serif-heading">{opt.label}</div>
                    <div className="text-xs text-[#7A7466] mt-1">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h4 className="text-base font-bold font-serif-heading text-[#2B2823]">
                2. What is your primary priority?
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: "Best value for money", label: "Best Value", desc: "High performance for cost" },
                  { id: "Maximum durability", label: "Premium Durability", desc: "Long-lasting materials" },
                  { id: "Simplicity & ease of use", label: "Simple & Quiet", desc: "Zero complicated setup" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPrimaryGoal(opt.id)}
                    className={`p-4 rounded-2xl border text-left transition-all ${
                      primaryGoal === opt.id
                        ? "bg-[#FAF5E9] border-[#8A6D3B] text-[#2B2823] shadow-xs"
                        : "bg-white border-[#EAE2CE] text-[#7A7466] hover:bg-[#FAF5E9]"
                    }`}
                  >
                    <div className="font-bold text-sm text-[#2B2823] font-serif-heading">{opt.label}</div>
                    <div className="text-xs text-[#7A7466] mt-1">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h4 className="text-base font-bold font-serif-heading text-[#2B2823]">
                3. What is your approximate budget preference?
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: "Budget (<$200)", label: "Budget Friendly", desc: "Under $200" },
                  { id: "Mid-Range ($200 - $600)", label: "Mid-Range", desc: "$200 - $600" },
                  { id: "High-End ($600+)", label: "Premium Pro", desc: "$600 and above" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBudgetTier(opt.id)}
                    className={`p-4 rounded-2xl border text-left transition-all ${
                      budgetTier === opt.id
                        ? "bg-[#FAF5E9] border-[#8A6D3B] text-[#2B2823] shadow-xs"
                        : "bg-white border-[#EAE2CE] text-[#7A7466] hover:bg-[#FAF5E9]"
                    }`}
                  >
                    <div className="font-bold text-sm text-[#2B2823] font-serif-heading">{opt.label}</div>
                    <div className="text-xs text-[#7A7466] mt-1">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[#2e7d32] font-semibold text-sm">
                <Check className="h-4 w-4" />
                <span>Found {results.length} tailored recommendations for you:</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {results.map((p) => {
                  const affiliateInfo = resolveProductAffiliate(p);

                  return (
                    <div
                      key={p.asin || p.name}
                      className="rounded-2xl border border-[#EAE2CE] bg-white p-3.5 flex flex-col justify-between text-xs shadow-xs"
                    >
                      <div>
                        <div className="font-bold font-serif-heading text-sm text-[#2B2823] line-clamp-2">
                          {p.name}
                        </div>
                        <p className="mt-1 text-[11px] text-[#7A7466] line-clamp-2">
                          {p.summary || p.bestFor || "Top ranked pick in category."}
                        </p>
                      </div>
                      <a
                        href={affiliateInfo.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center justify-center gap-1 rounded-xl bg-[#8A6D3B] hover:bg-[#6F5630] py-1.5 text-white font-semibold text-xs transition-colors"
                        title={`View on ${affiliateInfo.retailerName}`}
                      >
                        <span>View on {affiliateInfo.label}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer controls */}
        <div className="mt-6 pt-4 border-t border-[#EAE2CE] flex items-center justify-between">
          {step > 1 && step < 4 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="text-xs font-semibold text-[#7A7466] hover:text-[#2B2823]"
            >
              Back
            </button>
          ) : (
            <div />
          )}

          {step < 3 && (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8A6D3B] hover:bg-[#6F5630] px-4 py-2 text-xs font-semibold text-white shadow-xs"
            >
              <span>Next</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}

          {step === 3 && (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8A6D3B] hover:bg-[#6F5630] px-4 py-2 text-xs font-semibold text-white shadow-xs"
            >
              <span>See Recommendations</span>
              <HallmarkIcon className="h-3.5 w-3.5 text-white" />
            </button>
          )}

          {step === 4 && (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-xs font-semibold text-[#8A6D3B] hover:text-[#6F5630]"
            >
              Restart Quiz
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
