import fs from "node:fs";
import http from "node:http";
import { Embeddings } from "@langchain/core/embeddings";

interface OllamaEmbeddingResponse {
  embeddings?: number[][];
  error?: string;
}

export class OllamaEmbeddingsProvider extends Embeddings {
  model: string;
  socketPath: string;
  host: string;
  port: number;

  constructor(fields: { model?: string; socketPath?: string; host?: string; port?: number } = {}) {
    super(fields as any);
    this.model = fields.model || process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text";
    this.socketPath = fields.socketPath || process.env.OLLAMA_SOCKET || "/tmp/ollama.sock";
    this.host = fields.host || process.env.OLLAMA_HOST || "127.0.0.1";
    this.port = fields.port || parseInt(process.env.OLLAMA_PORT || "11434", 10);
  }

  private async _request(path: string, payload: unknown): Promise<OllamaEmbeddingResponse> {
    const postData = JSON.stringify(payload);

    return new Promise((resolve, reject) => {
      const isSocket = fs.existsSync(this.socketPath);
      const options: http.RequestOptions = isSocket
        ? {
            socketPath: this.socketPath,
            path,
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(postData),
            },
          }
        : {
            host: this.host,
            port: this.port,
            path,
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
            const parsed = JSON.parse(body) as OllamaEmbeddingResponse;
            if (res.statusCode && res.statusCode >= 400) {
              return reject(new Error(parsed.error || `HTTP ${res.statusCode}`));
            }
            resolve(parsed);
          } catch (e) {
            reject(e);
          }
        });
      });

      req.on("error", reject);
      req.setTimeout(12000, () => {
        req.destroy(new Error("Ollama embeddings timed out after 12s"));
      });
      req.write(postData);
      req.end();
    });
  }

  async embedDocuments(documents: string[]): Promise<number[][]> {
    if (!documents.length) return [];
    const res = await this._request("/api/embed", {
      model: this.model,
      input: documents,
    });
    if (
      !Array.isArray(res.embeddings) ||
      res.embeddings.length !== documents.length ||
      res.embeddings.some(
        (embedding) =>
          !Array.isArray(embedding) ||
          embedding.length === 0 ||
          embedding.some((value) => !Number.isFinite(value))
      )
    ) {
      throw new Error("Ollama returned an invalid embedding response");
    }
    return res.embeddings;
  }

  async embedQuery(document: string): Promise<number[]> {
    const res = await this._request("/api/embed", {
      model: this.model,
      input: [document],
    });
    const [embedding] = res.embeddings || [];
    if (
      !embedding ||
      embedding.length === 0 ||
      embedding.some((value) => !Number.isFinite(value))
    ) {
      throw new Error("Ollama returned an invalid query embedding");
    }
    return embedding;
  }
}
