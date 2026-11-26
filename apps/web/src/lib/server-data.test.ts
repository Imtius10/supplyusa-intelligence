import assert from "node:assert/strict";
import test from "node:test";
import type { Product } from "./types";
import { deduplicateProducts } from "./server-data";

function makeProduct(overrides: Partial<Product>): Product {
  return {
    rank: null,
    label: null,
    name: "Amazon Echo Show 5",
    anchorId: null,
    summary: null,
    description: [],
    highlights: [],
    features: [],
    specs: {},
    specsTable: null,
    pros: [],
    cons: [],
    bestFor: null,
    drawback: null,
    buyingAdvice: null,
    image: null,
    affiliateUrl: null,
    asin: null,
    variant: "product-card",
    articleSlug: "/best-smart-home-gadgets-2027",
    articleTitle: "7 Best Smart Home Gadgets",
    category: "Smart Home & Lifestyle",
    ...overrides,
  };
}

test("keeps the product record whose highlights match its model", () => {
  const currentRecord = makeProduct({
    summary: "A compact 5.5-inch Echo Show 5 display.",
    highlights: ["Echo Show 5 includes a 5.5-inch screen."],
    affiliateUrl: "https://www.amazon.com/s?k=Amazon+Echo+Show+5",
  });
  const staleRecord = makeProduct({
    summary: "Amazon Echo Show 15 has a large 15.6-inch display.",
    highlights: ["Personalized widgets show your calendar and reminders."],
    asin: "B0C5DPSW5Y",
    variant: "legacy",
    articleSlug: "/top-ai-gadgets",
    articleTitle: "Top AI Gadgets in 2025",
  });

  assert.deepEqual(
    deduplicateProducts([currentRecord, staleRecord]),
    [currentRecord],
  );
});
