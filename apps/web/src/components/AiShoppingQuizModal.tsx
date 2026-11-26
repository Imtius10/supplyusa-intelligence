"use client";

import React, { useState } from "react";
import Image from "next/image";
import { X, Check, ArrowRight, ExternalLink } from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";
import type { Product } from "../lib/types";
import { resolveProductAffiliate } from "../lib/affiliate";

interface AiShoppingQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AiShoppingQuizModal({
  isOpen,
  onClose,
}: AiShoppingQuizModalProps) {
  const [step, setStep] = useState(1);
  const [categoryChoice, setCategoryChoice] = useState("Tech");
  const [primaryGoal, setPrimaryGoal] = useState("Best value for money");
  const [budgetTier, setBudgetTier] = useState("Budget (<$200)");
  const [results, setResults] = useState<Product[]>([]);
  const [reply, setReply] = useState("");
  const [guides, setGuides] = useState<{ title: string; url: string }[]>([]);
  const [amazonSearch, setAmazonSearch] = useState<{ query: string; url: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleFinish = async () => {
    const category =
      categoryChoice === "Tech"
        ? "Tech & Gadgets"
        : categoryChoice === "Home"
          ? "Home & Garden"
          : "Kitchen";
    const budget =
      budgetTier === "Budget (<$200)"
        ? "under $200"
        : budgetTier === "Mid-Range ($200 - $600)"
          ? "between $200 and $600"
          : "at least $600";
    const query = `Help me choose a ${category} product. My priority is ${primaryGoal}. My budget is ${budget}. Use matching SupplyUSA research, ask one focused follow-up if needed, and do not guess missing product facts.`;

    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [{ role: "user", content: query }] }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.reply !== "string" || !data.reply.trim()) {
        throw new Error(data.error || "Shopping quiz request failed");
      }
      setReply(data.reply);
      setResults(Array.isArray(data.products) ? data.products : []);
      setGuides(Array.isArray(data.guides) ? data.guides : []);
      setAmazonSearch(data.amazonSearch || null);
      setStep(4);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not load grounded recommendations. Please try again."
      );
    } finally {
      setLoading(false);
    }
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
                Shopping Match Quiz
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
              <p className="text-sm leading-relaxed text-[#5E5849]">{reply}</p>
              {results.length > 0 && (
                <div className="flex items-center gap-2 text-[#2e7d32] font-semibold text-sm">
                  <Check className="h-4 w-4" />
                  <span>{results.length} matching catalog recommendations:</span>
                </div>
              )}
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

              {results.length === 0 && amazonSearch && (
                <a
                  href={amazonSearch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#EAE2CE] px-4 py-2 text-sm text-[#8A6D3B] hover:bg-[#FAF5E9]"
                >
                  Search Amazon for “{amazonSearch.query}” <ExternalLink className="h-4 w-4" />
                </a>
              )}

              {guides.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {guides.map((guide) => (
                    <a
                      key={guide.url}
                      href={guide.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[#8A6D3B] underline underline-offset-2"
                    >
                      {guide.title} <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}

              {results.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {results.map((p) => {
                    const affiliateInfo = resolveProductAffiliate(p);
                    return (
                      <div
                        key={p.asin || p.name}
                        className="rounded-2xl border border-[#EAE2CE] bg-white p-3.5 flex flex-col justify-between text-xs shadow-xs"
                      >
                        <div>
                          {p.image?.src && (
                            <Image
                              src={p.image.src}
                              alt={p.image.alt || p.name}
                              width={320}
                              height={160}
                              className="mb-2 h-28 w-full rounded-lg object-contain"
                            />
                          )}
                          <div className="font-bold font-serif-heading text-sm text-[#2B2823] line-clamp-2">
                            {p.name}
                          </div>
                          <p className="mt-1 text-[11px] text-[#7A7466] line-clamp-3">
                            {p.summary || p.bestFor || p.pros?.[0] || ""}
                          </p>
                          {p.specs?.Price && (
                            <p className="mt-1 font-semibold text-[#2B2823]">{p.specs.Price}</p>
                          )}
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
              )}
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
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8A6D3B] hover:bg-[#6F5630] px-4 py-2 text-xs font-semibold text-white shadow-xs"
            >
              <span>{loading ? "Finding matches…" : "See Recommendations"}</span>
              <HallmarkIcon className={`h-3.5 w-3.5 text-white ${loading ? "animate-spin" : ""}`} />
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
