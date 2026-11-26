"use client";

import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import {
  X,
  Send,
  ExternalLink,
  Scale,
  ShoppingBag,
  Minimize2,
  Plus,
  Check,
} from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";
import type { Product } from "../lib/types";
import { resolveProductAffiliate } from "../lib/affiliate";
import { useAiChatStore } from "../store/useAiChatStore";
import { useCartStore } from "../store/useCartStore";

interface FloatingAiChatProps {
  onCompareProduct?: (product: Product) => void;
}

export function FloatingAiChat({ onCompareProduct }: FloatingAiChatProps) {
  const {
    isOpen,
    messages,
    loading,
    error,
    closeChat,
    toggleChat,
    sendMessage,
  } = useAiChatStore();

  const [input, setInput] = useState("");
  const [showGreetingBubble, setShowGreetingBubble] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      inputRef.current?.focus();
    }
  }, [messages, loading, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const txt = input.trim();
    setInput("");
    sendMessage(txt);
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Expanded Modern AI Advisor Console */}
      {isOpen ? (
        <div
          data-lenis-prevent="true"
          className="flex flex-col h-[600px] max-h-[85vh] w-[360px] sm:w-[440px] rounded-3xl bg-[#FFFDF8] shadow-[0_24px_60px_rgba(38,35,30,0.22)] border border-[#ECE5D6] overflow-hidden animate-in slide-in-from-bottom-4 duration-300"
        >
          {/* Frosted Luxury Header */}
          <div className="flex items-center justify-between border-b border-[#ECE5D6] bg-[#FAF5E9]/95 backdrop-blur-md px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#26231E] border border-[#A68A56]/60 shadow-xs">
                <HallmarkIcon className="h-4 w-4 text-[#E5C378]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-serif-heading text-base font-light text-[#26231E]">
                    Elena · Shopping Advisor
                  </h3>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34d399] animate-pulse" />
                </div>
                <p className="text-[10px] text-[#8A6D3B] uppercase tracking-wider font-semibold">
                  SupplyUSA sources · Available product details
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={closeChat}
                className="p-1.5 rounded-full hover:bg-white text-[#5E5849] transition-colors cursor-pointer"
                title="Minimize advisor"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={closeChat}
                className="p-1.5 rounded-full hover:bg-white text-[#5E5849] transition-colors cursor-pointer"
                title="Close advisor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages Stream - Mouse Scrolling isolated from Lenis */}
          <div
            data-lenis-prevent="true"
            onWheel={(e) => e.stopPropagation()}
            className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 space-y-4 bg-[#FFFDF8]"
            style={{
              scrollbarWidth: "thin",
              scrollbarColor: "#D8CEBC transparent",
              WebkitOverflowScrolling: "touch",
            }}
          >
            {messages.map((m, idx) => {
              const isLatest = idx === messages.length - 1;

              return (
                <div
                  key={idx}
                  className={`flex flex-col ${
                    m.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                      m.role === "user"
                        ? "bg-[#26231E] text-[#FFFDF8] rounded-br-xs font-medium shadow-xs"
                        : "bg-[#FAF5E9] text-[#26231E] border border-[#ECE5D6] rounded-bl-xs shadow-2xs"
                    }`}
                  >
                    {m.content}
                  </div>

                  {/* Grounded In-Chat Product Recommendation Cards */}
                  {m.products && m.products.length > 0 && (
                    <div className="mt-3 space-y-2.5 w-full">
                      {m.products.map((p) => (
                        <AiChatProductItem
                          key={p.asin || p.name}
                          product={p}
                          onCompare={onCompareProduct}
                        />
                      ))}
                    </div>
                  )}

                  {m.guides && m.guides.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.guides.map((guide) => (
                        <a
                          key={guide.url}
                          href={guide.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[#ECE5D6] bg-white px-2.5 py-1 text-[10px] text-[#8A6D3B] hover:bg-[#FAF5E9]"
                        >
                          {guide.title} <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </div>
                  )}

                  {m.amazonSearch && (
                    <a
                      href={m.amazonSearch.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1 rounded-xl border border-[#ECE5D6] bg-white px-3 py-2 text-[10px] font-semibold text-[#8A6D3B] hover:bg-[#FAF5E9]"
                    >
                      Search Amazon for “{m.amazonSearch.query}” <ExternalLink className="h-3 w-3" />
                    </a>
                  )}

                  {/* Contextual Suggestions: only shown on the active latest message when relevant */}
                  {isLatest &&
                    !loading &&
                    m.role === "assistant" &&
                    m.suggestedReplies &&
                    m.suggestedReplies.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 animate-in fade-in duration-200">
                        {m.suggestedReplies.map((reply, rIdx) => (
                          <button
                            key={rIdx}
                            type="button"
                            onClick={() => sendMessage(reply)}
                            className="rounded-full bg-[#FAF5E9] hover:bg-[#F0E8D5] px-3 py-1 text-[11px] text-[#5E5849] hover:text-[#26231E] border border-[#ECE5D6] transition-colors font-medium shadow-2xs cursor-pointer text-left"
                          >
                            {reply}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              );
            })}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-[#8A6D3B] bg-[#FAF5E9] p-3 rounded-2xl w-fit border border-[#ECE5D6] animate-pulse">
                <HallmarkIcon className="h-3.5 w-3.5 animate-spin text-[#A68A56]" />
                <span>
                  {(() => {
                    const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content || "";
                    if (/(\$|budget|under|within|with in|price)/i.test(lastUser)) {
                      return "Let's think what suits your budget best...";
                    }
                    if (lastUser.trim().split(/\s+/).length >= 3) {
                      return "Let's think what suits your needs best...";
                    }
                    return "Let's think what suits you best...";
                  })()}
                </span>
              </div>
            )}
            {error && (
              <p role="alert" className="text-xs text-red-700">
                {error}
              </p>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-[#ECE5D6] bg-white p-3 flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask what you need, e.g. 'Quiet air purifier for allergies'..."
              className="flex-1 bg-[#FAF5E9] rounded-full px-4 py-2.5 text-xs text-[#26231E] placeholder:text-[#9A9282] focus:outline-hidden border border-[#ECE5D6] focus:border-[#A68A56] transition-colors"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 rounded-full bg-[#26231E] hover:bg-[#3B362E] text-white disabled:opacity-40 transition-colors shadow-xs"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        /* Collapsed Floating Widget & Greeting Capsule */
        <div className="flex flex-col items-end gap-3">
          {showGreetingBubble && (
            <div className="relative flex items-center gap-2 rounded-full bg-white/95 dark:bg-[#1F1B17]/95 backdrop-blur-md py-2 px-4 shadow-[0_8px_30px_rgba(38,35,30,0.1)] border border-[#ECE5D6] animate-float text-xs text-[#26231E]">
              <span className="h-2 w-2 rounded-full bg-[#34d399] animate-pulse" />
              <span className="text-[11px] font-medium text-[#5E5849]">
                Need help choosing? <strong className="text-[#26231E]">Ask Elena for Advice</strong>
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowGreetingBubble(false);
                }}
                className="ml-1 text-[#9A9282] hover:text-[#26231E]"
              >
                <X className="h-3 w-3" />
              </button>
              <div className="absolute -bottom-1.5 right-8 h-3 w-3 rotate-45 bg-[#FFFFFF] border-r border-b border-[#ECE5D6]" />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              toggleChat();
              setShowGreetingBubble(false);
            }}
            className="group relative p-[1.5px] rounded-full bg-gradient-to-r from-[#D4AF37] via-[#FFF2B2] via-[#E2C375] to-[#AA771C] shadow-[0_10px_35px_rgba(38,35,30,0.3),0_0_24px_rgba(166,138,86,0.4)] hover:shadow-[0_14px_45px_rgba(38,35,30,0.4),0_0_32px_rgba(212,175,55,0.6)] hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer overflow-hidden"
            aria-label="Ask Elena for Advice"
          >
            <div className="relative flex items-center gap-3 rounded-full bg-gradient-to-r from-[#171512] via-[#24201B] to-[#171512] py-3 px-5 text-[#FFFDF8] overflow-hidden">
              <span className="absolute inset-0 bg-gradient-to-r from-transparent via-[#FFF5C0]/25 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out" />
              
              <svg
                className="h-4 w-4 text-[#F5DE98] drop-shadow-[0_0_8px_rgba(245,222,152,0.7)] group-hover:rotate-45 transition-transform duration-500"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M12 0L14.2 9.8L24 12L14.2 14.2L12 24L9.8 14.2L0 12L9.8 9.8L12 0Z" />
              </svg>
              
              <div className="flex flex-col items-start leading-none">
                <span className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#FFFBF0] font-sans">
                  Ask Elena for Advice
                </span>
                <span className="text-[9px] tracking-[0.14em] uppercase text-[#F5DE98]/80 font-serif-heading italic mt-0.5">
                  Private Concierge
                </span>
              </div>

              <span className="relative flex h-2 w-2 items-center justify-center ml-1">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#10b981] opacity-75 animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#34d399]" />
              </span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}

function AiChatProductItem({
  product,
  onCompare,
}: {
  product: Product;
  onCompare?: (p: Product) => void;
}) {
  const [added, setAdded] = useState(false);
  const addItem = useCartStore((state) => state.addItem);
  const affiliateInfo = resolveProductAffiliate(product);

  const price =
    product.specs?.["Price"] ||
    (product.specs?.["price"] ? `$${product.specs["price"]}` : null);

  const handleAddToCart = () => {
    addItem(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  // Extract key hardware specifications (up to 3)
  const keySpecs = Object.entries(product.specs || {})
    .filter(([k]) => !/price/i.test(k))
    .slice(0, 3);

  return (
    <div className="flex flex-col rounded-2xl border border-[#ECE5D6] bg-[#FFFFFF] p-3.5 shadow-xs hover:border-[#A68A56] hover:shadow-md transition-all text-xs">
      {/* Top Header: Rank & Price */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF5E9] px-2.5 py-0.5 text-[9px] font-semibold tracking-wider uppercase text-[#8A6D3B] border border-[#ECE5D6]">
          {product.label || (product.rank ? `Pick #${product.rank}` : "Product record")}
        </span>
        {price && (
          <span className="font-sans font-bold text-xs text-[#26231E]">
            {price}
          </span>
        )}
      </div>

      {/* Main Info Stage: Image & Title */}
      <div className="flex items-start gap-3">
        <div
          className="relative h-16 w-16 rounded-xl bg-gradient-to-b from-[#FAF8F5] to-[#F5F0E6] p-1 flex items-center justify-center shrink-0 border border-[#ECE5D6] overflow-hidden"
          style={{ position: "relative" }}
        >
          {product.image?.src ? (
            <Image
              src={product.image.src}
              alt={product.name}
              fill
              className="object-contain p-1"
            />
          ) : (
            <ShoppingBag className="h-6 w-6 text-[#A68A56]/40" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h5 className="font-serif-heading text-sm font-normal text-[#26231E] line-clamp-2 leading-tight">
            {product.name}
          </h5>
          <span className="text-[10px] text-[#9A9282] uppercase tracking-wider block mt-0.5">
            {product.category || "Product record"}
          </span>
        </div>
      </div>

      {/* Specifications Micro-Pills */}
      {keySpecs.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1">
          {keySpecs.map(([label, val], sIdx) => (
            <span
              key={sIdx}
              className="inline-flex items-center gap-1 rounded bg-[#FAF5E9] px-2 py-0.5 text-[9px] text-[#5E5849] border border-[#ECE5D6]"
            >
              <span className="h-1 w-1 rounded-full bg-[#A68A56]" />
              <strong className="font-medium text-[#26231E]">{label}:</strong>
              <span className="truncate max-w-[120px]">{val}</span>
            </span>
          ))}
        </div>
      )}

      {/* Verified Advantages (Pros) */}
      {product.pros && product.pros.length > 0 && (
        <div className="mt-2.5 space-y-1 border-t border-[#ECE5D6]/60 pt-2">
          {product.pros.slice(0, 2).map((pro, pIdx) => (
            <div key={pIdx} className="flex items-start gap-1.5 text-[10px] text-[#2e7d32] leading-tight">
              <Check className="h-3 w-3 shrink-0 mt-0.5" />
              <span className="text-[#5E5849] line-clamp-1">{pro}</span>
            </div>
          ))}
        </div>
      )}

      {/* Honest Limitations (Cons) */}
      {product.cons && product.cons.length > 0 && (
        <div className="mt-1.5 flex items-start gap-1.5 text-[10px] text-[#b45309] leading-tight">
          <span className="shrink-0 font-bold mt-0.5 text-[9px]">⚠</span>
          <span className="text-[#78716c] line-clamp-1">{product.cons[0]}</span>
        </div>
      )}

      {/* Action Row */}
      <div className="mt-3 pt-2.5 border-t border-[#ECE5D6] flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={handleAddToCart}
          className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 text-[10px] font-semibold tracking-wider uppercase transition-colors ${
            added
              ? "bg-[#2e7d32] text-white"
              : "bg-[#26231E] hover:bg-[#3B362E] text-white"
          }`}
        >
          {added ? (
            <>
              <Check className="h-3 w-3" />
              <span>Added</span>
            </>
          ) : (
            <>
              <Plus className="h-3 w-3" />
              <span>Add to Cart</span>
            </>
          )}
        </button>

        {onCompare && (
          <button
            type="button"
            onClick={() => onCompare(product)}
            className="inline-flex items-center gap-1 py-1.5 px-2.5 rounded-lg text-[#5E5849] hover:text-[#26231E] bg-[#FAF5E9] hover:bg-[#ECE5D6] border border-[#ECE5D6] text-[10px] font-semibold uppercase tracking-wider transition-colors"
            title="Add to side-by-side comparison"
          >
            <Scale className="h-3 w-3 text-[#A68A56]" />
            <span>Compare</span>
          </button>
        )}

        <a
          href={affiliateInfo.url}
          target="_blank"
          rel="noopener noreferrer"
          className="py-1.5 px-2.5 rounded-lg bg-[#FAF5E9] hover:bg-[#ECE5D6] text-[#26231E] border border-[#ECE5D6] text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 transition-colors"
          title={`Buy directly on ${affiliateInfo.retailerName}`}
        >
          <span>{affiliateInfo.label}</span>
          <ExternalLink className="h-2.5 w-2.5 text-[#A68A56]" />
        </a>
      </div>
    </div>
  );
}
