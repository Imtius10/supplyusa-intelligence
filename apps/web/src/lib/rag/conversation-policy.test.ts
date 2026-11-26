import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPreferenceReplacementQuery,
  buildRetrievalQuery,
  extractBudget,
  extractBudgetFloor,
  isShoppingRequest,
  isSocialMessage,
  requiresLaptopPurposeClarification,
} from "./conversation-policy";

test("a short answer to a preference-change question replaces the prior use", () => {
  assert.equal(
    buildPreferenceReplacementQuery(
      "need laptop unddder 800 gamming work",
      "work",
      "I couldn't find a gaming match. Would you be willing to change your preference?"
    ),
    "laptop unddder 800 for work"
  );
  assert.equal(
    buildPreferenceReplacementQuery(
      "need laptop under $800",
      "gaming",
      "What is the primary purpose of your laptop?"
    ),
    undefined
  );
});

test("retrieval context preserves shopper wording for AI interpretation", () => {
  assert.equal(
    buildRetrievalQuery([{ role: "user", content: "I need a laptop for gamming" }]),
    "I need a laptop for gamming"
  );
});

test("follow-up answers retain the product request and budget", () => {
  const messages = [
    { role: "user", content: "I need a laptop under $600 for college" },
    { role: "assistant", content: "What will you mostly use it for?" },
    { role: "user", content: "Studying and light gaming" },
  ];

  assert.equal(
    buildRetrievalQuery(messages),
    "I need a laptop under $600 for college Studying and light gaming"
  );
  assert.equal(requiresLaptopPurposeClarification(messages), false);
});

test("a purpose answer that repeats the laptop topic retains the original budget", () => {
  const messages = [
    { role: "user", content: "laptop under $800" },
    {
      role: "assistant",
      content: "What is the primary purpose of your laptop, for studying, office work, or gaming?",
    },
    {
      role: "user",
      content: "I'm looking to study/work with this laptop. Do you have any recommendations?",
    },
  ];

  const query = buildRetrievalQuery(messages);
  assert.match(query, /laptop under \$800/i);
  assert.match(query, /study\/work/i);
  assert.equal(extractBudget(query), 800);
});

test("multiple short follow-ups retain the original product and budget", () => {
  const messages = [
    { role: "user", content: "need laptop under 1000$" },
    { role: "assistant", content: "What is the primary purpose?" },
    { role: "user", content: "school" },
    { role: "assistant", content: "Studying or gaming?" },
    { role: "user", content: "gamming" },
    { role: "assistant", content: "Gaming or another use?" },
    { role: "user", content: "gaming" },
  ];

  assert.equal(
    buildRetrievalQuery(messages),
    "need laptop under 1000$ school gamming gaming"
  );
  assert.equal(extractBudget(buildRetrievalQuery(messages)), 1000);
  assert.equal(requiresLaptopPurposeClarification(messages), false);
});

test("a newer budget replaces the older budget in retrieval context", () => {
  const messages = [
    { role: "user", content: "I need a laptop under $600" },
    { role: "assistant", content: "Would you like to change the budget?" },
    { role: "user", content: "under $800" },
  ];

  assert.equal(buildRetrievalQuery(messages), "I need a laptop under $800");
  assert.equal(extractBudget("under $800"), 800);
});

test("budget ranges and minimum budgets do not become false spending caps", () => {
  assert.equal(extractBudget("between $200 and $600"), 600);
  assert.equal(extractBudgetFloor("between $200 and $600"), 200);
  assert.equal(extractBudget("at least $600"), undefined);
  assert.equal(extractBudgetFloor("at least $600"), 600);
  assert.equal(extractBudget("make it $800"), 800);
});

test("laptop requests without a stated purpose trigger clarification", () => {
  assert.equal(
    requiresLaptopPurposeClarification([
      { role: "user", content: "I need a laptop under $500 for college" },
    ]),
    true
  );
  assert.equal(
    requiresLaptopPurposeClarification([
      { role: "user", content: "I need a laptop under $500 for studying" },
    ]),
    false
  );
});

test("social messages do not create shopping fallback cards", () => {
  assert.equal(isShoppingRequest("hi"), false);
  assert.equal(isSocialMessage("hi"), true);
  assert.equal(isShoppingRequest("I need a laptop under $600"), true);
  assert.equal(isShoppingRequest("quiet dehumidifier for a basement"), true);
});
