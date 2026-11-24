/**
 * SupplyUSA Intelligent Affiliate & Retailer Routing (API)
 */

export interface AffiliateLinkInfo {
  url: string;
  retailerName: string;
  isAmazon: boolean;
  cleanSearchUrl: string;
  label: string;
}

const DEFAULT_AMAZON_TAG = "supplyusa0b-20";

export function isValidAmazonAsin(asin?: string | null): boolean {
  if (!asin) return false;
  const trimmed = asin.trim();
  return /^[A-Z0-9]{10}$/i.test(trimmed) && !trimmed.includes("-") && !trimmed.includes("_");
}

export function cleanAmazonSearchQuery(title?: string | null): string {
  if (!title) return "home essentials";

  let clean = title;

  clean = clean.replace(/\(.*?\)/g, " ");
  clean = clean.replace(/\[.*?\]/g, " ");
  clean = clean.replace(/\{.*?\}/g, " ");

  clean = clean.replace(/\bM[4-9]\s*(Pro|Max)?\b/gi, " ");
  clean = clean.replace(/\b(Core\s+i\d-\w+|Intel\s+Core\s+\d+\s+\d+)\b/gi, " ");
  clean = clean.replace(/\bGeForce\s+RTX\s+\d+\w*\b/gi, " ");
  clean = clean.replace(/\bSnapdragon\s+X\s+\w+\b/gi, " ");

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

  clean = clean.replace(/iPhone\s*1[7-9]\b/gi, "iPhone");
  clean = clean.replace(/Galaxy\s*S2[6-9]\b/gi, "Galaxy S24");
  clean = clean.replace(/Pixel\s*1[0-9]\b/gi, "Pixel 8");
  clean = clean.replace(/OnePlus\s*1[4-9]\b/gi, "OnePlus");

  clean = clean.replace(/\b[A-Z0-9]+-[A-Z0-9-]+(?:\b|$)/g, " ");
  clean = clean.replace(/,\s*[A-Z0-9]{4,}\b/g, " ");

  clean = clean.replace(/[/\\,;:\-–—~_|]/g, " ");
  clean = clean.replace(/\s+/g, " ").trim();

  const words = clean.split(" ").filter((w) => w.length > 1);
  if (words.length > 5) {
    clean = words.slice(0, 5).join(" ");
  } else {
    clean = words.join(" ");
  }

  return clean || title.slice(0, 30).trim();
}

export function resolveProductAffiliate(product: {
  name?: string;
  title?: string;
  asin?: string | null;
  affiliateUrl?: string | null;
}): AffiliateLinkInfo {
  const name = product.name || product.title || "";
  const tag = process.env.AMAZON_AFFILIATE_TAG || DEFAULT_AMAZON_TAG;
  const cleanQuery = cleanAmazonSearchQuery(name);
  const cleanSearchUrl = `https://www.amazon.com/s?k=${encodeURIComponent(cleanQuery)}&tag=${tag}`;

  const rawUrl = product.affiliateUrl?.trim() || "";
  const asin = product.asin?.trim() || "";

  if (isValidAmazonAsin(asin)) {
    return {
      url: `https://www.amazon.com/dp/${asin}/?tag=${tag}`,
      retailerName: "Amazon",
      isAmazon: true,
      cleanSearchUrl,
      label: "Amazon",
    };
  }

  if (rawUrl && rawUrl.length > 5) {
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
    if (/bestbuy\.com/i.test(rawUrl)) {
      return {
        url: rawUrl,
        retailerName: "Best Buy",
        isAmazon: false,
        cleanSearchUrl,
        label: "Best Buy",
      };
    }

    if (/amazon\.[a-z.]+/i.test(rawUrl)) {
      const dpMatch = rawUrl.match(/\/dp\/([A-Z0-9]{10})\b/i);
      if (dpMatch && isValidAmazonAsin(dpMatch[1])) {
        return {
          url: `https://www.amazon.com/dp/${dpMatch[1]}/?tag=${tag}`,
          retailerName: "Amazon",
          isAmazon: true,
          cleanSearchUrl,
          label: "Amazon",
        };
      }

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
        } catch {}
      }
    } else {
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

  return {
    url: cleanSearchUrl,
    retailerName: "Amazon",
    isAmazon: true,
    cleanSearchUrl,
    label: "Amazon",
  };
}
