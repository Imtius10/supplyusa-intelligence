import { NextResponse } from "next/server";
import { executeRagChat } from "@/lib/rag/execute-chat";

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

    const apiUrl =
      process.env.API_URL ||
      (process.env.NODE_ENV === "development" ? "http://127.0.0.1:5000" : null);
    if (apiUrl) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      try {
        const apiRes = await fetch(`${apiUrl}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages }),
          signal: controller.signal,
        });
        if (apiRes.ok) {
          const apiData = await apiRes.json();
          if (
            typeof apiData.reply === "string" &&
            apiData.reply.trim() &&
            typeof apiData.model === "string" &&
            apiData.model.includes("(RAG + LangChain)")
          ) {
            return NextResponse.json(apiData);
          }
        }
      } catch (error) {
        console.warn("Configured chat API did not return a RAG response:", error);
      } finally {
        clearTimeout(timeoutId);
      }
    }

    const ragResult = await executeRagChat(messages);

    return NextResponse.json({
      reply: ragResult.reply,
      products: ragResult.products,
      guides: ragResult.guides,
      amazonSearch: ragResult.amazonSearch,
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
