import fs from "node:fs";
import http from "node:http";
import { SimpleChatModel } from "@langchain/core/language_models/chat_models";
import type { BaseMessage } from "@langchain/core/messages";

export class OllamaChatProvider extends SimpleChatModel {
  _llmType(): string {
    return "ollama_qwen";
  }

  model: string;
  socketPath: string;
  host: string;
  port: number;
  temperature: number;

  constructor(
    fields: {
      model?: string;
      socketPath?: string;
      host?: string;
      port?: number;
      temperature?: number;
    } = {}
  ) {
    super(fields as any);
    this.model = fields.model || process.env.OLLAMA_CHAT_MODEL || "qwen2.5-coder:3b";
    this.socketPath = fields.socketPath || process.env.OLLAMA_SOCKET || "/tmp/ollama.sock";
    this.host = fields.host || process.env.OLLAMA_HOST || "127.0.0.1";
    this.port = fields.port || parseInt(process.env.OLLAMA_PORT || "11434", 10);
    this.temperature = fields.temperature ?? 0.35;
  }

  async _call(messages: BaseMessage[]): Promise<string> {
    const formatted = messages.map((m) => {
      let role = "user";
      const type = m._getType();
      if (type === "system") role = "system";
      else if (type === "ai") role = "assistant";
      return {
        role,
        content: typeof m.content === "string" ? m.content : JSON.stringify(m.content),
      };
    });

    const postData = JSON.stringify({
      model: this.model,
      messages: formatted,
      stream: false,
      // qwen3* models default to reasoning mode; disable it for fast, chat-like replies.
      ...(this.model.startsWith("qwen3") ? { think: false } : {}),
      options: {
        temperature: this.temperature,
        top_p: 0.85,
      },
    });

    return new Promise((resolve, reject) => {
      const isSocket = fs.existsSync(this.socketPath);
      const options: http.RequestOptions = isSocket
        ? {
            socketPath: this.socketPath,
            path: "/api/chat",
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(postData),
            },
          }
        : {
            host: this.host,
            port: this.port,
            path: "/api/chat",
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(postData),
            },
          };

      const req = http.request(options, (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          try {
            const data = JSON.parse(body);
            if (res.statusCode && res.statusCode >= 400) {
              return reject(new Error(data.error || `HTTP ${res.statusCode}`));
            }
            resolve(data.message?.content || "");
          } catch (e) {
            reject(e);
          }
        });
      });

      req.on("error", reject);
      req.setTimeout(25000, () => {
        req.destroy(new Error("Ollama chat timed out after 25s"));
      });
      req.write(postData);
      req.end();
    });
  }
}
