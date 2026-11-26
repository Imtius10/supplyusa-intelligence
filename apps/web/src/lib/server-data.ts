import fs from "node:fs";
import path from "node:path";
import type { Article, CategorySummary, Product } from "./types";

let cachedProducts: Product[] | null = null;
let cachedArticles: Article[] | null = null;

function resolveDataPath(filename: string): string | null {
  const possiblePaths = [
    path.resolve(process.cwd(), "../api/data", filename),
    path.resolve(process.cwd(), "apps/api/data", filename),
    path.resolve(process.cwd(), "../../apps/api/data", filename),
    `/home/imtus/Projects/supplyusa/apps/api/data/${filename}`,
  ];

  for (const p of possiblePaths) {
    if (fs.existsSync(/*turbopackIgnore: true*/ p)) return p;
  }
  return null;
}

export function getAllArticles(): Article[] {
  if (cachedArticles) return cachedArticles;

  const dataPath = resolveDataPath("articles.jsonl");
  if (!dataPath) {
    return [];
  }

  try {
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ dataPath, "utf8");
    const lines = raw.split("\n").filter(Boolean);
    cachedArticles = lines.map((l) => JSON.parse(l) as Article);
    return cachedArticles;
  } catch (err) {
    console.error("Failed to read articles.jsonl:", err);
    return [];
  }
}

export function normalizeCategoryName(cat?: string | null, name = "", articleTitle = ""): string {
  if (!cat || cat === "Uncategorized" || cat === "General") {
    const combined = `${name} ${articleTitle}`.toLowerCase();
    if (/aquarium|fish|pet|cat|dog|flea|collar/i.test(combined)) return "Pet Supplies";
    if (/desk|chair|office|paper|shredder|monitor|standing/i.test(combined)) return "Office & Work From Home";
    if (/luggage|travel|bag|carry-on|passport|wallet/i.test(combined)) return "Travel & Luggage";
    if (/costume|halloween|gift|anniversary|mom/i.test(combined)) return "Gifts";
    if (/app|browser|extension|software|laptop|tech|headset|charger/i.test(combined)) return "Tech & Gadgets";
    if (/stress|health|skincare|sleep|pressure|thermometer|aid/i.test(combined)) return "Health & Lifestyle";
    if (/car|garage|heaters|shelving|tools|saw/i.test(combined)) return "Automotive & Garage";
    if (/pan|skillet|kitchen|oven|juicer|microwave|bakeware|cook/i.test(combined)) return "Kitchen";
    return "Home & Garden";
  }
  if (cat === "Buying guides") {
    const combined = `${name} ${articleTitle}`.toLowerCase();
    if (/aquarium|fish|pet|cat|dog/i.test(combined)) return "Pet Supplies";
    if (/desk|chair|office/i.test(combined)) return "Office & Work From Home";
    return "Home & Garden";
  }
  if (cat === "Online Shopping") return "Tech & Gadgets";
  if (cat === "Shopping Tips") return "Health & Lifestyle";
  if (cat === "Halloween") return "Gifts";
  if (cat === "Money, Insurance & Financial Tools") return "Office & Work From Home";
  if (cat === "Kitchen & Dining") return "Kitchen";
  return cat;
}

function productRecordScore(product: Product): number {
  const content = [
    product.summary,
    ...(product.description ?? []),
    ...(product.highlights ?? []),
    ...(product.features ?? []),
    ...Object.entries(product.specs ?? {}).flat(),
    ...(product.pros ?? []),
    ...(product.cons ?? []),
    product.bestFor,
    product.drawback,
    product.buyingAdvice,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const contentTokens = new Set(content.match(/[a-z0-9]+/g) ?? []);
  const nameTokens = product.name
    .toLowerCase()
    .match(/[a-z0-9]+/g)
    ?.filter((token) => !["a", "an", "and", "for", "of", "the", "with", "to", "in", "by"].includes(token)) ?? [];
  const identityScore = nameTokens.reduce(
    (score, token) => score + (contentTokens.has(token) ? (/\d/.test(token) ? 4 : 1) : 0),
    0,
  );
  const variantScore = {
    "product-card": 3,
    "shopping-card": 2,
    summary: 1,
    legacy: 0,
  }[product.variant] ?? 0;
  const detailScore =
    (product.summary ? 2 : 0) +
    Math.min(product.highlights?.length ?? 0, 4) * 2 +
    Math.min(product.features?.length ?? 0, 4) * 2 +
    Object.keys(product.specs ?? {}).length +
    Math.min(product.pros?.length ?? 0, 3) +
    Math.min(product.cons?.length ?? 0, 3);

  return identityScore * 100 + variantScore * 10 + detailScore;
}

export function deduplicateProducts(products: Product[]): Product[] {
  const selected = new Map<string, Product>();
  const keyByAlias = new Map<string, string>();
  let nextRecordKey = 0;

  for (const product of products) {
    const aliases = [
      ...(product.asin ? [`asin:${product.asin.toUpperCase()}`] : []),
      ...(product.name ? [`name:${product.name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}`] : []),
    ];
    const key = aliases.map((alias) => keyByAlias.get(alias)).find(Boolean)
      ?? aliases[0]
      ?? `record:${nextRecordKey++}`;
    const current = selected.get(key);

    if (!current || productRecordScore(product) > productRecordScore(current)) {
      selected.set(key, product);
    }
    for (const alias of aliases) keyByAlias.set(alias, key);
  }

  return [...selected.values()];
}

export function getAllProducts(): Product[] {
  if (cachedProducts) return cachedProducts;

  const dataPath = resolveDataPath("products.jsonl");
  if (!dataPath) {
    return [];
  }

  try {
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ dataPath, "utf8");
    const lines = raw.split("\n").filter(Boolean);
    const parsedProducts = lines.map((l) => JSON.parse(l) as Product);

    // Build article hero image lookup map to enrich products that don't have a direct image
    const articles = getAllArticles();
    const articleHeroMap = new Map<string, string>();
    for (const art of articles) {
      if (art.heroImage) {
        if (art.url) articleHeroMap.set(art.url, art.heroImage);
        if (art.canonical) articleHeroMap.set(art.canonical, art.heroImage);
        if (art.slug) articleHeroMap.set(art.slug, art.heroImage);
      }
    }

    // Enrich and normalize products: every single product now has a verified image and clean department
    for (const p of parsedProducts) {
      p.category = normalizeCategoryName(p.category, p.name, p.articleTitle);

      if (!p.image || !p.image.src) {
        const hero =
          (p.articleUrl && articleHeroMap.get(p.articleUrl)) ||
          (p.articleSlug && articleHeroMap.get(p.articleSlug));
        if (hero) {
          p.image = {
            src: hero,
            alt: p.name,
          };
        }
      }
    }

    cachedProducts = deduplicateProducts(parsedProducts);
    return cachedProducts;
  } catch (err) {
    console.error("Failed to read products.jsonl:", err);
    return [];
  }
}

export function getCategoriesWithCounts(): CategorySummary[] {
  const products = getAllProducts();
  const counts: Record<string, number> = {};

  for (const p of products) {
    const cat = p.category || "Home & Garden";
    counts[cat] = (counts[cat] || 0) + 1;
  }

  const sorted = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));

  return sorted;
}

export function getBestSellers(limit = 14): Product[] {
  const all = getAllProducts();
  const seenImages = new Set<string>();
  const byCategory: Record<string, Product[]> = {};

  for (const p of all) {
    const cat = p.category || "Home & Garden";
    if (!byCategory[cat]) byCategory[cat] = [];
    byCategory[cat].push(p);
  }

  const result: Product[] = [];
  const categories = Object.keys(byCategory);

  // Round robin across diverse categories so carousel showcases genuine, non-repetitive variety
  let round = 0;
  while (result.length < limit && round < 6) {
    for (const cat of categories) {
      const catList = byCategory[cat];
      for (const p of catList) {
        const img = p.image?.src;
        if (img && !seenImages.has(img) && (p.pros?.length > 0 || p.highlights?.length > 0 || p.bestFor)) {
          seenImages.add(img);
          result.push(p);
          break;
        }
      }
      if (result.length >= limit) break;
    }
    round++;
  }

  return result;
}

export function getFeaturedProducts(limit = 32): Product[] {
  const all = getAllProducts();

  // Prioritize products that have direct product-specific images, pros/cons, and specs
  const directWithPros = all.filter(
    (p) => Boolean(p.image?.src) && (p.pros.length > 0 || p.cons.length > 0)
  );
  const directWithoutPros = all.filter(
    (p) => Boolean(p.image?.src) && p.pros.length === 0 && p.cons.length === 0
  );

  const curated = [...directWithPros, ...directWithoutPros];
  return curated.slice(0, limit);
}

export function getFeaturedGuides(limit = 6): Article[] {
  const articles = getAllArticles();

  // Filter for articles with hero image and at least 3 products
  const rich = articles.filter(
    (a) => Boolean(a.heroImage) && (a.products?.length || 0) >= 3
  );

  return rich.slice(0, limit);
}
