"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";

interface AiRecommenderCardProps {
  onOpenAiChat: (query: string) => void;
}

const SCENARIOS = [
  { id: "laptop", label: "College laptops", query: "laptop for college" },
  { id: "purifier", label: "Air purifiers", query: "air purifier" },
  { id: "kitchen", label: "Cookware", query: "cookware or skillets" },
  { id: "pets", label: "Pet supplies", query: "pet supplies" },
];

export function AiRecommenderCard({ onOpenAiChat }: AiRecommenderCardProps) {
  const [selectedScenarioId, setSelectedScenarioId] = useState("laptop");
  const [customQuery, setCustomQuery] = useState("");
  const activeScenario =
    SCENARIOS.find((scenario) => scenario.id === selectedScenarioId) ?? SCENARIOS[0];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = customQuery.trim();
    onOpenAiChat(
      query ||
        `I'm shopping for ${activeScenario.query}. Help me choose using SupplyUSA research, and ask a follow-up if you need more detail.`
    );
  }

  return (
    <section
      id="recommender"
      className="py-20 sm:py-24 bg-[#F7F2E8] border-y border-[#ECE5D6]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-white p-6 sm:p-10 lg:p-12 border border-[#ECE5D6] shadow-[0_2px_12px_rgba(38,35,30,0.04)]">
          <div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5E9] px-3 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8A6D3B] border border-[#ECE5D6] mb-3">
                <HallmarkIcon className="h-3 w-3 text-[#A68A56]" />
                <span>RAG-powered product discovery</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-[#26231E] font-serif-heading">
                Start with what you need
              </h2>
              <p className="text-xs sm:text-sm text-[#5E5849] mt-2 max-w-xl leading-[1.6]">
                Describe what you need in your own words. Elena will search SupplyUSA product records and guides before responding.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <label htmlFor="shopping-query" className="sr-only">
              Describe what you are shopping for
            </label>
            <input
              id="shopping-query"
              type="text"
              value={customQuery}
              onChange={(event) => setCustomQuery(event.target.value)}
              placeholder="e.g. a quiet air purifier for a small bedroom under $200"
              className="min-w-0 flex-1 rounded-lg border border-[#ECE5D6] bg-white px-4 py-3 text-sm text-[#26231E] outline-none transition focus:border-[#A68A56] focus:ring-2 focus:ring-[#A68A56]/20"
            />
            <button type="submit" className="btn-secondary rounded-lg justify-center">
              <span>Ask Elena</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#A68A56]" />
            </button>
          </form>

          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.12em] text-[#9A9282]">
            Or try a starting point
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {SCENARIOS.map((scenario) => {
              const isActive = scenario.id === selectedScenarioId;
              return (
                <button
                  key={scenario.id}
                  type="button"
                  onClick={() => setSelectedScenarioId(scenario.id)}
                  aria-pressed={isActive}
                  className={`inline-flex items-center rounded-full px-4 py-2 text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors border ${
                    isActive
                      ? "bg-[#26231E] text-[#FDFBF6] border-[#26231E]"
                      : "bg-white text-[#5E5849] border-[#ECE5D6] hover:bg-[#FAF5E9]"
                  }`}
                >
                  {scenario.label}
                </button>
              );
            })}
          </div>

          <p className="mt-4 text-xs text-[#9A9282]">
            Example selected: {activeScenario.label}. Your own request above can be about any product.
          </p>
        </div>
      </div>
    </section>
  );
}
