import { z } from "zod";
import type { ScrapeProduct } from "../../scraper/scraper.types.js";

export const ChatMessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().min(1),
});

export const ChatRequestSchema = z.object({
  messages: z.array(ChatMessageSchema).min(1),
});

export type ChatMessage = z.infer<typeof ChatMessageSchema>;
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export interface ChatResponse {
  reply: string;
  products: (ScrapeProduct & { category?: string | null })[];
  guides?: { title: string; url: string; description?: string }[];
  amazonSearch?: { query: string; url: string };
  suggestedReplies: string[];
  model: string;
  grounded: boolean;
}
