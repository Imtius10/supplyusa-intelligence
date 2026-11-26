"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import {
  X,
  Send,
  ExternalLink,
  ShoppingBag,
  Scale,
} from "lucide-react";
import { HallmarkIcon } from "./ui/HallmarkIcon";
import type { AmazonSearchReference, Product, ShoppingGuideReference } from "../lib/types";
import { resolveProductAffiliate } from "../lib/affiliate";

interface Message {
  role: "user" | "assistant";
  content: string;
  products?: Product[];
  guides?: ShoppingGuideReference[];
  amazonSearch?: AmazonSearchReference;
  suggestedReplies?: string[];
}

interface AiAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
  onCompareProduct?: (product: Product) => void;
}

export function AiAssistantModal({
  isOpen,
  onClose,
  initialQuery = "",
  onCompareProduct,
}: AiAssistantModalProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [requestError, setRequestError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const initialQuerySentRef = useRef("");

  const handleSendMessage = useCallback(async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;

    const userMsg: Message = { role: "user", content: textToSend };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    setRequestError("");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, userMsg],
        }),
      });

      const data = await res.json();
      if (!res.ok || typeof data.reply !== "string" || !data.reply.trim()) {
        throw new Error(data.error || "Shopping advisor request failed");
      }

      const aiMsg: Message = {
        role: "assistant",
        content: data.reply,
        products: data.products || [],
        guides: data.guides || [],
        amazonSearch: data.amazonSearch,
        suggestedReplies: data.suggestedReplies || [],
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      console.error(err);
      setRequestError("AI could not answer this request. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [loading, messages]);

  useEffect(() => {
    if (isOpen && initialQuery && initialQuerySentRef.current !== initialQuery) {
      initialQuerySentRef.current = initialQuery;
      void handleSendMessage(initialQuery);
    }
  }, [handleSendMessage, initialQuery, isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#26231E]/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        data-lenis-prevent="true"
        className="relative flex flex-col h-[85vh] w-full max-w-3xl rounded-3xl border border-[#ECE5D6] bg-[#FFFDF8] shadow-[0_24px_60px_rgba(38,35,30,0.18)] overflow-hidden text-[#26231E]"
      >
        {/* Modern Header */}
        <div className="flex items-center justify-between border-b border-[#ECE5D6] bg-[#FAF5E9]/90 backdrop-blur-md px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#26231E] border border-[#A68A56]/60 text-white shadow-xs">
              <HallmarkIcon className="h-4 w-4 text-[#E5C378]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-light font-serif-heading text-[#26231E]">
                  SupplyUSA · Elena&apos;s Shopping Advisory
                </h2>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[9px] font-sans font-semibold text-[#8A6D3B] border border-[#ECE5D6]">
                  Grounded Data
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-[#34d399] animate-pulse" />
              </div>
              <p className="text-[11px] text-[#9A9282]">
                Editorial guidance engine · Recommendations grounded in SupplyUSA research
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#5E5849] hover:text-[#26231E] hover:bg-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Message Log */}
        <div
          data-lenis-prevent="true"
          onWheel={(e) => e.stopPropagation()}
          className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 space-y-5 bg-[#FFFDF8]"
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
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#26231E] text-white shadow-xs rounded-br-xs font-medium"
                      : "bg-[#FAF5E9] border border-[#ECE5D6] text-[#26231E] shadow-2xs rounded-bl-xs"
                  }`}
                >
                  {m.content}
                </div>

                {/* In-Chat Product Cards */}
                {m.products && m.products.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 w-full">
                    {m.products.map((p) => (
                      <InChatProductCard
                        key={p.asin || p.name}
                        product={p}
                        onCompare={onCompareProduct}
                      />
                    ))}
                  </div>
                )}

                {m.guides && m.guides.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {m.guides.map((guide) => (
                      <a
                        key={guide.url}
                        href={guide.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-[#ECE5D6] bg-white px-3 py-1.5 text-[10px] text-[#8A6D3B] hover:bg-[#FAF5E9]"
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
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#ECE5D6] bg-white px-3 py-2 text-[10px] font-semibold text-[#8A6D3B] hover:bg-[#FAF5E9]"
                  >
                    Search Amazon for “{m.amazonSearch.query}” <ExternalLink className="h-3 w-3" />
                  </a>
                )}

                {/* Follow-up reply chips: only on latest message */}
                {isLatest && !loading && m.suggestedReplies && m.suggestedReplies.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 animate-in fade-in duration-200">
                    {m.suggestedReplies.map((reply, rIdx) => (
                      <button
                        key={rIdx}
                        type="button"
                        onClick={() => handleSendMessage(reply)}
                        className="rounded-full bg-[#FAF5E9] hover:bg-[#F0E8D5] px-3 py-1 text-xs font-semibold text-[#8A6D3B] border border-[#ECE5D6] transition-colors cursor-pointer"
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
              <HallmarkIcon className="h-4 w-4 animate-spin text-[#A68A56]" />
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
          {requestError && (
            <p role="alert" className="px-4 text-xs text-red-700">
              {requestError}
            </p>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage(input);
          }}
          className="border-t border-[#ECE5D6] bg-white p-3 sm:p-4 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask what you need, e.g. 'Quiet HEPA purifier for a bedroom'..."
            className="flex-1 bg-[#FAF5E9] rounded-full px-5 py-2.5 text-xs sm:text-sm text-[#26231E] placeholder:text-[#9A9282] focus:outline-hidden border border-[#ECE5D6] focus:border-[#A68A56] transition-colors"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="p-2.5 sm:px-4 sm:py-2.5 rounded-full bg-[#26231E] hover:bg-[#3B362E] text-white disabled:opacity-40 transition-colors shadow-xs flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
          >
            <Send className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}

function InChatProductCard({
  product,
  onCompare,
}: {
  product: Product;
  onCompare?: (p: Product) => void;
}) {
  const [imgError, setImgError] = useState(false);
  const affiliateInfo = resolveProductAffiliate(product);

  const price =
    product.specs?.["Price"] ||
    (product.specs?.["price"] ? `$${product.specs["price"]}` : null);

  const keySpecs = Object.entries(product.specs || {})
    .filter(([k]) => !/price/i.test(k))
    .slice(0, 3);

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[#ECE5D6] bg-white p-3.5 shadow-xs hover:border-[#A68A56] hover:shadow-md transition-all text-xs">
      <div>
        <div
          className="relative h-28 w-full rounded-xl bg-gradient-to-b from-[#FAF8F5] to-[#F5F0E6] p-2 flex items-center justify-center border border-[#ECE5D6] overflow-hidden"
          style={{ position: "relative" }}
        >
          {product.image?.src && !imgError ? (
            <Image
              src={product.image.src}
              alt={product.name}
              fill
              className="object-contain p-1"
              onError={() => setImgError(true)}
            />
          ) : (
            <ShoppingBag className="h-6 w-6 text-[#A68A56]/40" />
          )}

          <span className="absolute top-1.5 left-1.5 rounded-full bg-[#26231E] px-2 py-0.5 text-[8px] font-semibold text-[#FFFDF8]">
            {product.label || (product.rank ? `Pick #${product.rank}` : "Product record")}
          </span>
          {price && (
            <span className="absolute top-1.5 right-1.5 rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-bold text-[#26231E] border border-[#ECE5D6]">
              {price}
            </span>
          )}
        </div>

        <h4 className="mt-2.5 font-normal font-serif-heading text-sm text-[#26231E] line-clamp-2 leading-snug">
          {product.name}
        </h4>

        {/* Specifications Micro-Pills */}
        {keySpecs.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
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

        {/* Advantages (Pros) */}
        {product.pros && product.pros.length > 0 && (
          <div className="mt-2 space-y-1 border-t border-[#ECE5D6]/60 pt-2">
            {product.pros.slice(0, 2).map((pro, pIdx) => (
              <div key={pIdx} className="flex items-start gap-1.5 text-[10px] text-[#2e7d32] leading-tight">
                <span className="shrink-0 font-bold mt-0.5 text-[9px]">✓</span>
                <span className="text-[#5E5849] line-clamp-1">{pro}</span>
              </div>
            ))}
          </div>
        )}

        {/* Disadvantages (Cons) */}
        {product.cons && product.cons.length > 0 && (
          <div className="mt-1.5 flex items-start gap-1.5 text-[10px] text-[#b45309] leading-tight">
            <span className="shrink-0 font-bold mt-0.5 text-[9px]">⚠</span>
            <span className="text-[#78716c] line-clamp-1">{product.cons[0]}</span>
          </div>
        )}
      </div>

      <div className="mt-3 pt-2.5 border-t border-[#ECE5D6] flex items-center justify-between gap-1.5">
        {onCompare && (
          <button
            type="button"
            onClick={() => onCompare(product)}
            className="inline-flex items-center gap-1 py-1.5 px-2.5 rounded-lg text-[#5E5849] hover:text-[#26231E] bg-[#FAF5E9] hover:bg-[#ECE5D6] border border-[#ECE5D6] text-[10px] font-semibold uppercase tracking-wider transition-colors"
            title="Compare side-by-side"
          >
            <Scale className="h-3 w-3 text-[#A68A56]" />
            <span>Compare</span>
          </button>
        )}

        <a
          href={affiliateInfo.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#FAF5E9] hover:bg-[#ECE5D6] text-[10px] font-semibold uppercase tracking-wider text-[#26231E] text-center flex items-center justify-center gap-1 transition-colors"
          title={`View on ${affiliateInfo.retailerName}`}
        >
          <span>{affiliateInfo.label}</span>
          <ExternalLink className="h-2.5 w-2.5 text-[#A68A56]" />
        </a>
      </div>
    </div>
  );
}
