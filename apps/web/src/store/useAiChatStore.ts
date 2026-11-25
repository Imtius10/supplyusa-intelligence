import { create } from "zustand";
import type { Product } from "@/lib/types";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  products?: Product[];
  suggestedReplies?: string[];
}

interface AiChatStore {
  isOpen: boolean;
  messages: ChatMessage[];
  loading: boolean;
  openChat: (initialQuery?: string) => void;
  closeChat: () => void;
  toggleChat: () => void;
  sendMessage: (text: string) => Promise<void>;
  clearMessages: () => void;
}

const INITIAL_MESSAGE: ChatMessage = {
  role: "assistant",
  content:
    "Hello and welcome to SupplyUSA. I'm Elena, your personal shopping advisor. I have direct access to our testing lab's evaluations across 1,532 curated products and editorial guides. What can I help you find or compare today?",
  suggestedReplies: [],
};

export const useAiChatStore = create<AiChatStore>((set, get) => ({
  isOpen: false,
  messages: [INITIAL_MESSAGE],
  loading: false,

  openChat: (initialQuery?: string) => {
    set({ isOpen: true });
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

      const aiMsg: ChatMessage = {
        role: "assistant",
        content: data.reply || "Here are our verified top picks based on testing data:",
        products: data.products || [],
        suggestedReplies: data.suggestedReplies || [],
      };

      set({
        messages: [...get().messages, aiMsg],
        loading: false,
      });
    } catch (err) {
      console.error("AI Advisor error:", err);
      set({
        messages: [
          ...get().messages,
          {
            role: "assistant",
            content:
              "I encountered a temporary connection issue. Please try submitting your question again.",
          },
        ],
        loading: false,
      });
    }
  },

  clearMessages: () => set({ messages: [INITIAL_MESSAGE] }),
}));
