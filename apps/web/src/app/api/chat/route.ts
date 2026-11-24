import { NextResponse } from "next/server";
import { executeLangChainRag } from "@/lib/rag/langchain-rag";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function POST(req: Request) {
  try {
    const { messages } = await req.json();
    const lastUserMessage = [...(messages || [])]
      .reverse()
      .find((m: ChatMessage) => m.role === "user");

    if (!lastUserMessage || !lastUserMessage.content?.trim()) {
      return NextResponse.json(
        { error: "No user message provided" },
        { status: 400 }
      );
    }

    const userQuery = lastUserMessage.content.trim();

    // If an external SupplyUSA API backend is running (process.env.API_URL or port 5000), prefer it
    const apiUrl = process.env.API_URL || (process.env.NODE_ENV === "development" ? "http://127.0.0.1:5000" : null);
    if (apiUrl) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);
        const apiRes = await fetch(`${apiUrl}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        if (apiRes.ok) {
          const data = await apiRes.json();
          return NextResponse.json(data);
        }
      } catch {
        // Fall back to direct LangChain RAG pipeline
      }
    }

    // Execute LangChain + PostgreSQL + pgvector + Ollama Qwen 3B pipeline with full conversation history
    const ragResult = await executeLangChainRag(messages);

    return NextResponse.json({
      reply: ragResult.reply,
      products: ragResult.products,
      suggestedReplies: ragResult.suggestedReplies,
      model: ragResult.model,
      grounded: ragResult.grounded,
    });
  } catch (error) {
    console.error("LangChain RAG Chat API error:", error);
    return NextResponse.json(
      { error: "Internal assistant error" },
      { status: 500 }
    );
  }
}
