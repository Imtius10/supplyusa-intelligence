import type { Request, Response } from "express";
import { ChatService } from "../services/chat.service.js";
import { ChatRequestSchema } from "../ai/schemas/chat.schema.js";

const chatService = new ChatService();

export async function handleChat(req: Request, res: Response): Promise<void> {
  try {
    const parseResult = ChatRequestSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        error: "Invalid request payload",
        details: parseResult.error.format(),
      });
      return;
    }

    const { messages } = parseResult.data;
    const response = await chatService.processChat(messages);

    res.status(200).json(response);
  } catch (error) {
    console.error("Chat controller error:", error);
    res.status(500).json({
      error: "Internal shopping advisor error",
    });
  }
}
