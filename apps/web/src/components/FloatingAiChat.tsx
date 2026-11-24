"use client";

import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import {
  Sparkles,
  X,
  Send,
  ExternalLink,
  Scale,
  ShoppingBag,
  Minimize2,
  Plus,
  Check,
} from "lucide-react";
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
                <Sparkles className="h-4 w-4 text-[#E5C378] animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-serif-heading text-base font-light text-[#26231E]">
                    Elena · Shopping Advisor
                  </h3>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34d399] animate-pulse" />
                </div>
                <p className="text-[10px] text-[#8A6D3B] uppercase tracking-wider font-semibold">
                  1,105 Lab Tests · Grounded AI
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
                <Sparkles className="h-3.5 w-3.5 animate-spin text-[#A68A56]" />
                <span>Elena is reviewing verified testing records...</span>
              </div>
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
              placeholder="Ask anything: 'Compare quiet bedroom air purifiers'..."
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
            <div className="relative flex items-center gap-2 rounded-full bg-white/95 backdrop-blur-md py-2 px-4 shadow-[0_8px_30px_rgba(38,35,30,0.1)] border border-[#ECE5D6] animate-float text-xs text-[#26231E]">
              <span className="h-2 w-2 rounded-full bg-[#34d399] animate-pulse" />
              <span className="text-[11px] font-medium text-[#5E5849]">
                ✦ Grounded in 1,105 lab tests · <strong className="text-[#26231E]">Ask AI Advisor</strong>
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
            className="group relative flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#26231E] via-[#332E27] to-[#26231E] py-3 px-5 text-[#FFFDF8] shadow-[0_10px_35px_rgba(38,35,30,0.25),0_0_20px_rgba(166,138,86,0.3)] border border-[#A68A56]/60 hover:border-[#A68A56] hover:scale-105 transition-all duration-300"
            aria-label="Open AI Shopping Assistant"
          >
            <Sparkles className="h-4 w-4 text-[#E5C378] animate-pulse" />
            <span className="text-xs font-semibold tracking-[0.14em] uppercase">
              Ask AI Advisor
            </span>
            <span className="h-2 w-2 rounded-full bg-[#34d399] animate-pulse" />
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

  const handleAddToCart = () => {
    addItem(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <div className="flex flex-col rounded-2xl border border-[#ECE5D6] bg-[#FFFFFF] p-3 shadow-2xs hover:border-[#A68A56]/60 transition-all">
      <div className="flex items-start gap-3">
        <div
          className="relative h-14 w-14 rounded-xl bg-[#FAF5E9] p-1 flex items-center justify-center shrink-0 border border-[#ECE5D6]"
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
            <ShoppingBag className="h-5 w-5 text-[#A68A56]/40" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <span className="text-[9px] uppercase tracking-wider text-[#8A6D3B] font-semibold block truncate">
            {product.label || `Top Pick #${product.rank || 1}`}
          </span>
          <h5 className="font-serif-heading text-sm text-[#26231E] line-clamp-1">
            {product.name}
          </h5>
          <p className="text-[11px] text-[#5E5849] line-clamp-1 mt-0.5">
            {product.bestFor || product.summary || "Lab tested standard."}
          </p>
        </div>
      </div>

      {/* Action Row */}
      <div className="mt-2.5 pt-2 border-t border-[#ECE5D6]/70 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleAddToCart}
          className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1 px-2 text-[10px] font-semibold tracking-wider uppercase transition-colors ${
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
            className="p-1 rounded-lg text-[#5E5849] hover:text-[#26231E] bg-[#FAF5E9] border border-[#ECE5D6]"
            title="Compare"
          >
            <Scale className="h-3.5 w-3.5" />
          </button>
        )}

        <a
          href={affiliateInfo.url}
          target="_blank"
          rel="noopener noreferrer"
          className="py-1 px-2 rounded-lg bg-[#FAF5E9] hover:bg-[#ECE5D6] text-[#26231E] border border-[#ECE5D6] text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1"
          title={`View on ${affiliateInfo.retailerName}`}
        >
          <span>{affiliateInfo.label}</span>
          <ExternalLink className="h-2.5 w-2.5 text-[#A68A56]" />
        </a>
      </div>
    </div>
  );
}
