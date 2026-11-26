import assert from "node:assert/strict";
import test from "node:test";
import {
  findCanonicalProduct,
  getSourcePriceCeiling,
  hasStudyOrWorkEvidence,
} from "./product-evidence";

test("replaces stale vector product metadata with a matching source record", () => {
  const sourceProduct: { asin?: string; name: string; specs?: Record<string, string> } = {
    asin: "B0CTPCTW66",
    name: "Dell Inspiron 15 – Best for Work & Study",
    specs: { Processor: "Intel Core i5-1235U" },
  };
  const staleVectorProduct: { asin?: string; name: string; specs?: Record<string, string> } = {
    asin: "b0ctpctw66",
    name: "Dell Inspiron 15 Laptop",
    specs: { Price: "$469" },
  };

  assert.equal(
    findCanonicalProduct(staleVectorProduct, [sourceProduct]),
    sourceProduct
  );
  assert.equal(
    findCanonicalProduct({ name: "Unlisted laptop" }, [sourceProduct]),
    undefined
  );
});

test("uses an explicit source price ceiling without inventing an exact price", () => {
  assert.equal(
    getSourcePriceCeiling({
      name: "Acer Aspire, a laptop under $500",
      summary: "A budget pick for everyday use.",
    }),
    500
  );
  assert.equal(
    getSourcePriceCeiling({
      name: "Laptop for students",
      summary: "Up to 10 hours of battery life.",
    }),
    undefined
  );
});

test("recognizes plural student and work evidence", () => {
  assert.equal(hasStudyOrWorkEvidence("Who it's for: Students and remote workers."), true);
  assert.equal(hasStudyOrWorkEvidence("Gaming laptop with a dedicated GPU."), false);
});
