export interface ConversationMessage {
  role: string;
  content: string;
}

const SOCIAL_MESSAGE =
  /^(hi|hello|hey|hay|thanks|thank you|ok|okay|sure|got it|good morning|good afternoon)[!. ]*$/i;
const PRODUCT_TOPIC =
  /\b(laptops?|notebooks?|chromebooks?|computers?|smart\s*phones?|mobile\s*phones?|cell\s*phones?|phones?|iphones?|tablets?|purifiers?|dehumidifiers?|humidifiers?|headphones?|earbuds|skillets?|cookware|heaters?|vacuum cleaners?|cameras?|monitors?|pet supplies?)\b/i;
const MAX_BUDGET =
  /\b(?:under|below|less than|at most|max(?:imum)?|up to|within|with\s+in)\s*\$?\s*(\d{2,5})\b|\$\s*(\d{2,5})\s*(?:or less|and under)\b/i;
const TARGET_BUDGET =
  /\b(?:budget(?:\s+is)?|around|about|spend|make it|set (?:it|the budget) to)\s*\$?\s*(\d{2,5})\b/i;
const BUDGET_RANGE =
  /\b(?:between|from)\s*\$?\s*(\d{2,5})\s*(?:and|to|-)\s*\$?\s*(\d{2,5})\b/i;
const BUDGET_FLOOR =
  /\b(?:at least|over|above|more than|starting at)\s*\$?\s*(\d{2,5})\b/i;
const BUDGET_PHRASE =
  /\b(?:under|below|less than|at most|max(?:imum)?|up to)\s*\$?\s*\d{2,5}\b|\$\s*\d{2,5}\b/gi;

export function extractBudget(query: string): number | undefined {
  if (BUDGET_FLOOR.test(query)) return undefined;
  const range = query.match(BUDGET_RANGE);
  if (range) return Number(range[2]);
  const match = query.match(MAX_BUDGET);
  const target = query.match(TARGET_BUDGET);
  const amount = query.match(/\$\s*(\d{2,5})\b|(\d{2,5})\s*(?:\$|dollars?)/i);
  const value = Number(match?.[1] ?? match?.[2] ?? target?.[1] ?? amount?.[1] ?? amount?.[2]);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

export function extractBudgetFloor(query: string): number | undefined {
  const range = query.match(
    /\b(?:between|from)\s*\$?\s*(\d{2,5})\s*(?:and|to|-)\s*\$?\s*\d{2,5}\b/i
  );
  if (range) return Number(range[1]);
  const match = query.match(BUDGET_FLOOR);
  const value = Number(match?.[1]);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

export function buildRetrievalQuery(messages: ConversationMessage[]): string {
  const userMessages = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content.trim())
    .filter((message) => message && !SOCIAL_MESSAGE.test(message));
  const latest = userMessages.at(-1) ?? "";
  const previousUserMessages = userMessages.slice(0, -1);
  const previousAssistantMessage = messages
    .slice(0, -1)
    .findLast((message) => message.role === "assistant")?.content;
  const answersLaptopPurposeQuestion =
    /\b(?:laptop|notebook|computer)\b/i.test(previousAssistantMessage || "") &&
    /\b(?:purpose|mainly use|mostly use|studying|office work|gaming)\b/i.test(
      previousAssistantMessage || ""
    ) &&
    /\b(?:study|studying|school|office|work|gaming|games|coding|programming)\b/i.test(
      latest
    );

  if (
    !previousUserMessages.length ||
    (!isConversationalFollowUp(latest) && !answersLaptopPurposeQuestion)
  ) {
    return latest;
  }

  const anchorIndex = previousUserMessages.findLastIndex(
    (message) =>
      PRODUCT_TOPIC.test(message) ||
      extractBudget(message) !== undefined ||
      extractBudgetFloor(message) !== undefined
  );
  const priorMessages =
    anchorIndex >= 0
      ? previousUserMessages.slice(anchorIndex)
      : previousUserMessages.slice(-1);
  const priorContext = priorMessages.join(" ");
  const contextWithoutOldBudget =
    extractBudget(latest) !== undefined || extractBudgetFloor(latest) !== undefined
      ? priorContext.replace(BUDGET_PHRASE, " ")
      : priorContext;
  return `${contextWithoutOldBudget} ${latest}`.replace(/\s+/g, " ").trim();
}

export function buildPreferenceReplacementQuery(
  retrievalQuery: string,
  latestUserMessage: string,
  previousAssistantMessage?: string
): string | undefined {
  const assistantAskedToChangePreference =
    /\b(?:would you rather|would you be willing|change (?:your )?(?:stated )?preference|adjust (?:your )?(?:budget|use|preference)|which preference|which requirement|relax (?:a|your|any)? ?(?:requirement|preference)|broaden (?:the )?search)\b/i.test(
      previousAssistantMessage || ""
    );
  if (
    !assistantAskedToChangePreference ||
    latestUserMessage.trim().length > 40 ||
    /^(?:yes|no|no thanks|not really|maybe)$/i.test(latestUserMessage.trim())
  ) {
    return undefined;
  }

  const topics = [
    ...retrievalQuery.matchAll(
      /\b(laptops?|notebooks?|chromebooks?|computers?|smartphones?|phones?|tablets?|air purifiers?|purifiers?|dehumidifiers?|humidifiers?|headphones?|earbuds?|skillets?|cookware|heaters?|vacuum cleaners?|cameras?|monitors?|pet supplies?)\b/gi
    ),
  ].map((match) => match[0]);
  const budgets = [
    ...retrievalQuery.matchAll(
      /\b(?:between|from)\s*\$?\s*\d[\d,]*(?:\.\d+)?\s*(?:and|to|-)\s*\$?\s*\d[\d,]*(?:\.\d+)?|\b(?:under|below|less than|at most|up to|at least|over|above|more than)\s*\$?\s*\d[\d,]*(?:\.\d+)?|\$\s*\d[\d,]*(?:\.\d+)?/gi
    ),
  ].map((match) => match[0]);
  const numericContext = [
    ...retrievalQuery.matchAll(/\b(?:[\w]{1,20}\s+)?\$?\d{2,5}\b/g),
  ].map((match) => match[0]);
  const topic = topics.at(-1);
  if (!topic) return undefined;

  const budget = budgets.at(-1) ?? numericContext.at(-1);
  return `${topic}${budget ? ` ${budget}` : ""} for ${latestUserMessage.trim()}`;
}

export function requiresLaptopPurposeClarification(
  messages: ConversationMessage[]
): boolean {
  const userText = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content)
    .join(" ");

  const asksForLaptop = /\b(laptops?|notebooks?|chromebooks?|computers?)\b/i.test(userText);
  const purposeIsKnown =
    /\b(study(?:ing)?|school|schoolwork|coursework|office work|work|business|gaming|games|coding|programming|video editing|photo editing|streaming|travel|browsing)\b/i.test(
      userText
    );

  return asksForLaptop && !purposeIsKnown;
}

export function getMissingUseCaseHint(
  userText: string,
  latestUserQuery: string
): string | null {
  if (
    /\b(compare|vs\.?|versus|difference|best overall|just show|surprise me|what is|which .* has|how)\b/i.test(
      latestUserQuery
    )
  ) {
    return null;
  }

  const combined = userText.toLowerCase();

  const hasSpecificUseCaseOrQualifiers =
    /\b(study(?:ing)?|school|college|note[- ]?taking|office|work|desk|ergonomic|gaming|coding|programming|editing|camera|battery|allerg\w*|pets?|pet hair|bedroom|living room|basement|garage|workshop|commut\w*|travel|flights?|workout|gym|running|hiking|trail|sear\w*|bak\w*|induction|smoothies?|kitchen|prep|espresso|drip|single[- ]serve|orthopedic|washable|toddler|infant|preschool|\d+\s*(?:years?|yr|yo)|dry|damp|oily|sensitive|acne|anti-aging|compact|lightweight|quiet|wireless|noise[- ]cancel\w*|4k|waterproof|winter|summer|casual|formal)\b/i.test(
      combined
    );

  if (hasSpecificUseCaseOrQualifiers) {
    return null;
  }

  if (
    isShoppingRequest(combined) ||
    (/\b(need|want|looking for|buy|shop|recommend|find)\b/i.test(latestUserQuery) &&
      latestUserQuery.trim().split(/\s+/).length <= 8)
  ) {
    return "The shopper has not specified their exact sub-category, who it's for, or how they'll use this product. Ask ONE brief, natural, category-specific question (with 2-3 realistic options for that exact product type, such as sub-type, audience/age/gender if relevant, or main use case). Do NOT recommend or name any products in this turn.";
  }

  return null;
}

export function isShoppingRequest(query: string): boolean {
  return /\b(buy|purchase|recommend|recommendation|looking for|need|want|find|search|shop|best|laptop|notebook|computer|phone|tablet|purifier|dehumidifier|humidifier|headphones|earbuds|skillet|cookware|heater|vacuum|camera|monitor|pet supplies?)\b/i.test(
    query
  );
}

export function isSocialMessage(query: string): boolean {
  return SOCIAL_MESSAGE.test(query.trim());
}

function isConversationalFollowUp(query: string): boolean {
  if (!query || SOCIAL_MESSAGE.test(query)) return false;
  if (PRODUCT_TOPIC.test(query)) return false;
  return (
    query.length <= 90 ||
    /\b(it|this|that|them|those|these|one|some|more|another|what about|how about|under|below)\b/i.test(
      query
    )
  );
}
