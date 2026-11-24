
import axios from "axios";

import { parseArticle } from "./parsers/article.parser.js";
import type { ScrapeArticle } from "./scraper.types.js";

/**
 * Download a single webpage and extract its structured article data.
 *
 * Kept as a thin wrapper so `src/scraper/index.ts` can parse one URL from the
 * terminal. Bulk crawling lives in `run.ts`.
 */
export async function scrapeArticle(
  url: string,
): Promise<ScrapeArticle> {

  // Validate URL before making an HTTP request.
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("Invalid URL provided.");
  }

  // Only allow HTTP and HTTPS.
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are supported.");
  }

  try {
    // Download the webpage.
    const response = await axios.get<string>(url, {
      timeout: 15000,

      // Follow redirects, but limit the number.
      maxRedirects: 5,

      // Identify our scraper.
      headers: {
        "User-Agent": "SupplyUSAResearchBot/1.0",
        Accept: "text/html,application/xhtml+xml",
      },

      responseType: "text",

      // Avoid downloading excessively large pages.
      maxContentLength: 5 * 1024 * 1024,
    });

    // Verify that the response contains HTML.
    const contentType = response.headers["content-type"];

    if (
      typeof contentType !== "string" ||
      !contentType.toLowerCase().includes("text/html")
    ) {
      throw new Error("The requested URL did not return HTML.");
    }

    const html = response.data;

    if (!html || typeof html !== "string") {
      throw new Error("Empty HTML response.");
    }

    // Parse HTML into structured article data.
    const article = parseArticle(html, url);

    if (!article.title || !article.text) {
      throw new Error(
        "Could not extract article title or content.",
      );
    }

    return article;

  } catch (error: unknown) {

    if (axios.isAxiosError(error)) {
      throw new Error(
        `Scraping request failed: ${error.message}`,
      );
    }

    throw error;
  }
}
