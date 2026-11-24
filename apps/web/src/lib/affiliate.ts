/**
 * SupplyUSA Intelligent Affiliate & Retailer Routing
 *
 * Solves:
 * 1. Non-standard SKU codes (e.g. Home Depot model numbers like 'RYOBI-RY40HPCW02K'
 *    or Away Travel 'AWAY-ALUMINUM-MEDIUM') being falsely treated as Amazon ASINs,
 *    causing 404 dead pages on amazon.com/dp/...
 * 2. Scraped third-party retailer links (Home Depot, Away, Walmart, Best Buy)
 *    being mislabeled as 'Amazon'.
 * 3. Bloated/over-specific search queries (with serial codes, noise words, specs)
 *    that cause Amazon search to return 'No results found'.
 * 4. Speculative/future products mapped to real, high-yield search terms.
 */

export interface AffiliateLinkInfo {
  url: string;
  retailerName: string;
  isAmazon: boolean;
  cleanSearchUrl: string;
  label: string;
}

const DEFAULT_AMAZON_TAG = "supplyusa0b-20";

/**
 * Validates whether a string is a legitimate 10-character Amazon ASIN.
 * Amazon ASINs are alphanumeric, 10 characters long, and NEVER contain hyphens or spaces.
 */
export function isValidAmazonAsin(asin?: string | null): boolean {
  if (!asin) return false;
  const trimmed = asin.trim();
  // Standard Amazon ASINs are 10 uppercase alphanumeric chars (e.g. B0D7J24952 or 10-digit ISBNs)
  return /^[A-Z0-9]{10}$/i.test(trimmed) && !trimmed.includes("-") && !trimmed.includes("_");
}

/**
 * Cleans noisy, bloated product names into high-yield search queries that Amazon will actually find.
 * E.g.: "Apple iPhone 17 (Renewed) US version, 256GB, Black, unlocked, renewed, eSIM"
 *    -> "Apple iPhone Renewed"
 * E.g.: "Oneida Voss 45-Piece 18/0 Everyday Flatware Set (H003045AL20)"
 *    -> "Oneida Voss Flatware Set"
 * E.g.: "Apple MacBook Pro 16-inch (M5 Pro) 2026 model, 18-core CPU / 20-core GPU..."
 *    -> "Apple MacBook Pro 16-inch"
 */
export function cleanAmazonSearchQuery(title?: string | null): string {
  if (!title) return "home essentials";

  let clean = title;

  // 1. Remove parenthetical descriptions, brackets, and braces
  clean = clean.replace(/\(.*?\)/g, " ");
  clean = clean.replace(/\[.*?\]/g, " ");
  clean = clean.replace(/\{.*?\}/g, " ");

  // 2. Remove speculative / future chip & model references
  clean = clean.replace(/\bM[4-9]\s*(Pro|Max)?\b/gi, " ");
  clean = clean.replace(/\b(Core\s+i\d-\w+|Intel\s+Core\s+\d+\s+\d+)\b/gi, " ");
  clean = clean.replace(/\bGeForce\s+RTX\s+\d+\w*\b/gi, " ");
  clean = clean.replace(/\bSnapdragon\s+X\s+\w+\b/gi, " ");

  // 3. Remove hardware spec clutter (CPU/GPU cores, RAM, SSD, resolutions)
  clean = clean.replace(/\b\d+-core\s+(CPU|GPU)\b/gi, " ");
  clean = clean.replace(/\b\d+\s*×\s*\d+\b/g, " ");
  clean = clean.replace(/\b(touchscreen|OLED|WUXGA|IPS|FHD|QHD|4K)\b/gi, " ");
  clean = clean.replace(/\b(Windows\s*11\s*(Pro|Home)?|listing)\b/gi, " ");
  clean = clean.replace(/\b\d+(?:GB|TB)\s*(?:unified memory|RAM|SSD|storage|DDR\d*)?\b/gi, " ");
  clean = clean.replace(/\b(US version|unlocked|renewed|refurbished|eSIM|dual-SIM|SIM-free)\b/gi, " ");
  clean = clean.replace(/\b(kit|with battery and charger|battery and charger|tool only|bundle|set of \d+)\b/gi, " ");
  clean = clean.replace(/\b(\d+-inch|\d+\s*inch|\d+ft|\d+V|\d+CFM|\d+Ah|\d+-piece|\d+\s*piece)\b/gi, " ");
  clean = clean.replace(/\b(Space Black|Glacier Silver|Obsidian|Luna Grey|Titanium|Black|White|Silver|Gold|Sky|Platinum|Infinite|Midnight|Starlight|Phantom|Cosmic)\b/gi, " ");
  clean = clean.replace(/\b(2025|2026|2027)\s*(?:model|edition)?\b/gi, " ");
  clean = clean.replace(/\b(18\/0|18\/10|Everyday Flatware Set|Everyday)\b/gi, "Flatware");

  // 4. Map speculative/future phones or hardware to live search terms
  clean = clean.replace(/iPhone\s*1[7-9]\b/gi, "iPhone");
  clean = clean.replace(/Galaxy\s*S2[6-9]\b/gi, "Galaxy S24");
  clean = clean.replace(/Pixel\s*1[0-9]\b/gi, "Pixel 8");
  clean = clean.replace(/OnePlus\s*1[4-9]\b/gi, "OnePlus");

  // 5. Remove serial numbers / SKU codes with hyphens or trailing codes
  clean = clean.replace(/\b[A-Z0-9]+-[A-Z0-9-]+(?:\b|$)/g, " ");
  clean = clean.replace(/,\s*[A-Z0-9]{4,}\b/g, " ");

  // 6. Clean up punctuation, slashes, and whitespace
  clean = clean.replace(/[/\\,;:\-–—~_|]/g, " ");
  clean = clean.replace(/\s+/g, " ").trim();

  // 7. Keep the top 3-5 high-relevance tokens (Brand + Product Line + Core Category)
  const words = clean.split(" ").filter((w) => w.length > 1);
  if (words.length > 5) {
    clean = words.slice(0, 5).join(" ");
  } else {
    clean = words.join(" ");
  }

  return clean || title.slice(0, 30).trim();
}

/**
 * Resolves the accurate affiliate URL, destination retailer, and clean search fallback.
 */
export function resolveProductAffiliate(product: {
  name?: string;
  title?: string;
  asin?: string | null;
  affiliateUrl?: string | null;
}): AffiliateLinkInfo {
  const name = product.name || product.title || "";
  const tag = process.env.NEXT_PUBLIC_AMAZON_AFFILIATE_TAG || DEFAULT_AMAZON_TAG;
  const cleanQuery = cleanAmazonSearchQuery(name);
  const cleanSearchUrl = `https://www.amazon.com/s?k=${encodeURIComponent(cleanQuery)}&tag=${tag}`;

  const rawUrl = product.affiliateUrl?.trim() || "";
  const asin = product.asin?.trim() || "";

  // 1. Direct valid 10-char Amazon ASIN
  if (isValidAmazonAsin(asin)) {
    return {
      url: `https://www.amazon.com/dp/${asin}/?tag=${tag}`,
      retailerName: "Amazon",
      isAmazon: true,
      cleanSearchUrl,
      label: "Amazon",
    };
  }

  // 2. If an affiliateUrl was scraped:
  if (rawUrl && rawUrl.length > 5) {
    // Check known third-party merchants:
    if (/homedepot\.com/i.test(rawUrl)) {
      return {
        url: rawUrl,
        retailerName: "Home Depot",
        isAmazon: false,
        cleanSearchUrl,
        label: "Home Depot",
      };
    }
    if (/awaytravel\.com/i.test(rawUrl)) {
      return {
        url: rawUrl,
        retailerName: "Away",
        isAmazon: false,
        cleanSearchUrl,
        label: "Away Travel",
      };
    }
    if (/walmart\.com/i.test(rawUrl)) {
      return {
        url: rawUrl,
        retailerName: "Walmart",
        isAmazon: false,
        cleanSearchUrl,
        label: "Walmart",
      };
    }
    if (/target\.com/i.test(rawUrl)) {
      return {
        url: rawUrl,
        retailerName: "Target",
        isAmazon: false,
        cleanSearchUrl,
        label: "Target",
      };
    }
    if (/bestbuy\.com/i.test(rawUrl)) {
      return {
        url: rawUrl,
        retailerName: "Best Buy",
        isAmazon: false,
        cleanSearchUrl,
        label: "Best Buy",
      };
    }
    if (/belkin\.com/i.test(rawUrl)) {
      return {
        url: rawUrl,
        retailerName: "Belkin",
        isAmazon: false,
        cleanSearchUrl,
        label: "Belkin",
      };
    }

    // Check Amazon URLs:
    if (/amazon\.[a-z.]+/i.test(rawUrl)) {
      // Check if it's a /dp/ link containing a valid ASIN:
      const dpMatch = rawUrl.match(/\/dp\/([A-Z0-9]{10})\b/i);
      if (dpMatch && isValidAmazonAsin(dpMatch[1])) {
        const directAsin = dpMatch[1];
        return {
          url: `https://www.amazon.com/dp/${directAsin}/?tag=${tag}`,
          retailerName: "Amazon",
          isAmazon: true,
          cleanSearchUrl,
          label: "Amazon",
        };
      }

      // If it's a search URL (/s?k=...), sanitize the search query
      if (rawUrl.includes("/s?") || rawUrl.includes("/s/")) {
        try {
          const parsed = new URL(rawUrl);
          const rawK = parsed.searchParams.get("k") || parsed.searchParams.get("field-keywords");
          if (rawK) {
            const sanitized = cleanAmazonSearchQuery(decodeURIComponent(rawK));
            return {
              url: `https://www.amazon.com/s?k=${encodeURIComponent(sanitized)}&tag=${tag}`,
              retailerName: "Amazon",
              isAmazon: true,
              cleanSearchUrl,
              label: "Amazon",
            };
          }
        } catch {
          // fall through to cleanSearchUrl
        }
      }
    } else {
      // Generic external merchant
      try {
        const host = new URL(rawUrl).hostname.replace(/^www\./, "");
        const domainFirst = host.split(".")[0] || "Store";
        const merchantName = domainFirst.charAt(0).toUpperCase() + domainFirst.slice(1);
        return {
          url: rawUrl,
          retailerName: merchantName,
          isAmazon: false,
          cleanSearchUrl,
          label: merchantName,
        };
      } catch {
        return {
          url: rawUrl,
          retailerName: "Store",
          isAmazon: false,
          cleanSearchUrl,
          label: "Store",
        };
      }
    }
  }

  // 3. Fallback: High-yield clean Amazon search link with affiliate tag
  return {
    url: cleanSearchUrl,
    retailerName: "Amazon",
    isAmazon: true,
    cleanSearchUrl,
    label: "Amazon",
  };
}
