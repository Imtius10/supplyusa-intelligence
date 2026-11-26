import { create } from "zustand";
import type {
  AmazonSearchReference,
  Product,
  ShoppingGuideReference,
} from "@/lib/types";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  products?: Product[];
  guides?: ShoppingGuideReference[];
  amazonSearch?: AmazonSearchReference;
  suggestedReplies?: string[];
}

interface AiChatStore {
  isOpen: boolean;
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  openChat: (initialQuery?: string) => void;
  closeChat: () => void;
  toggleChat: () => void;
  sendMessage: (text: string) => Promise<void>;
  clearMessages: () => void;
}

export const useAiChatStore = create<AiChatStore>((set, get) => ({
  isOpen: false,
  messages: [],
  loading: false,
  error: null,

  openChat: (initialQuery?: string) => {
    set({ isOpen: true, error: null });
    if (initialQuery && initialQuery.trim()) {
      get().sendMessage(initialQuery.trim());
    }
  },

  closeChat: () => set({ isOpen: false }),
  toggleChat: () => set((state) => ({ isOpen: !state.isOpen })),

  sendMessage: async (textToSend: string) => {
    if (!textToSend.trim() || get().loading) return;

    const currentMessages = get().messages;
    const userMsg: ChatMessage = { role: "user", content: textToSend };

    set({
      messages: [...currentMessages, userMsg],
      loading: true,
      isOpen: true,
      error: null,
    });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...currentMessages, userMsg],
        }),
      });

      const data = await res.json();
      if (!res.ok || typeof data.reply !== "string" || !data.reply.trim()) {
        throw new Error(data.error || "Shopping advisor request failed");
      }

      const aiMsg: ChatMessage = {
        role: "assistant",
        content: data.reply,
        products: data.products || [],
        guides: data.guides || [],
        amazonSearch: data.amazonSearch,
        suggestedReplies: data.suggestedReplies || [],
      };

      set({
        messages: [...get().messages, aiMsg],
        loading: false,
      });
    } catch (err) {
      console.error("AI Advisor error:", err);
      set({ loading: false, error: "AI could not answer this request. Please try again." });
    }
  },

  clearMessages: () => set({ messages: [], error: null }),
}));
