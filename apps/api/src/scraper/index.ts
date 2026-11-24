
import { scrapeArticle } from "./scraper.service.js";

async function main(): Promise<void> {
  // Get URL from terminal arguments.
  const url = process.argv[2];

  if (!url) {
    console.error("Please provide a URL.");
    console.error(
      "Example: pnpm exec tsx src/scraper/index.ts https://example.com/article"
    );
    process.exitCode = 1;
    return;
  }

  try {
    console.log("Starting scraper...\n");

    const article = await scrapeArticle(url);

    console.log("Scraping successful!\n");

    // Display extracted information.
    console.log(JSON.stringify(article, null, 2));

  } catch (error: unknown) {
    console.error("Scraping failed:");

    if (error instanceof Error) {
      console.error(error.message);
    } else {
      console.error("Unknown error occurred.");
    }

    process.exitCode = 1;
  }
}

main();
