interface ProductEvidence {
  name?: string | null;
  asin?: string | null;
  summary?: string | null;
  description?: string[] | null;
  bestFor?: string | null;
  buyingAdvice?: string | null;
}

export function findCanonicalProduct<T extends ProductEvidence>(
  candidate: T,
  sourceProducts: T[]
): T | undefined {
  const asin = candidate.asin?.trim().toLowerCase();
  if (asin) {
    const sameAsin = sourceProducts.find(
      (product) => product.asin?.trim().toLowerCase() === asin
    );
    if (sameAsin) return sameAsin;
  }

  const name = normalizeProductName(candidate.name);
  return name
    ? sourceProducts.find((product) => normalizeProductName(product.name) === name)
    : undefined;
}

export function getSourcePriceCeiling(product: ProductEvidence): number | undefined {
  const sourceText = [
    product.name,
    product.summary,
    ...(product.description || []),
    product.bestFor,
    product.buyingAdvice,
  ]
    .filter(Boolean)
    .join(" ");
  const ceilings = [
    ...sourceText.matchAll(
      /\b(?:under|below|less than|at most|up to)\s*\$\s*(\d{2,5})\b/gi
    ),
  ].map((match) => Number(match[1]));
  return ceilings.length ? Math.min(...ceilings) : undefined;
}

export function hasStudyOrWorkEvidence(text: string): boolean {
  return /\b(?:students?|stud(?:y|ying|ies)|school(?:work)?|college|academic|coursework|office|work|business|professionals?|remote workers?)\b/i.test(
    text
  );
}

function normalizeProductName(name?: string | null): string {
  return (name || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
