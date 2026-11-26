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

  if (/\b(purifier|humidifier|dehumidifier)\b/i.test(combined)) {
    if (
      !/\b(bedroom|living room|large room|small room|basement|allerg\w*|pets?|smoke|dust|odor|sleep|quiet|nursery|office|mold|damp)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about what space or main concern it is for (for example: bedroom/sleep, a large living room, or allergies and pets). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(headphones|earbuds|headset)\b/i.test(combined)) {
    if (
      !/\b(commut\w*|travel|flight|gym|workout|run|running|office|work|calls?|meeting|studio|gaming|noise cancel\w*|anc|sleep)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about how they will mainly use them (for example: commuting/travel with noise cancellation, workouts, or calls and focused work). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(smartphones?|iphones?|android phones?|phones?|pixels?|galaxy)\b/i.test(combined)) {
    if (
      !/\b(camera|photo|video|gaming|ios|android|compact|small|work|battery)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about what matters most to them (for example: camera quality, battery life, or preferring iOS vs Android). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(skillet|pan|cookware|dutch oven|knife|knives|blender)\b/i.test(combined)) {
    if (
      !/\b(sear|steak|bak\w*|oven|induction|gas|electric|camp\w*|everyday|bread|soup|smoothie|prep|meat)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about what kind of cooking or stovetop they will mainly use it for. Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(heater|fan|vacuum|chair)\b/i.test(combined)) {
    if (
      !/\b(garage|bedroom|living room|basement|office|desk|pets?|carpet|hardwood|ergonomic|back|small space|work)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about the space or main need they have in mind (for example: garage vs indoor room, pet hair vs hardwood, or all-day desk work vs compact space). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(shoes?|sneakers?|boots?|sandals?|footwear|bags?|backpacks?|totes?|handbags?|purses?|crossbody|watches?|apparel|clothing|jacket|coat)\b/i.test(combined)) {
    if (
      !/\b(women'?s?|men'?s?|female|male|unisex|teen\w*|kids?|older|senior|running|casual|formal|work|office|travel|gym|hiking|trail|daily|everyday)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about who it's for (for example: men's, women's, teen, or older adult) and the style or occasion (casual, work, travel, or sports). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(toys?|playsets?|board games?|puzzles?|lego)\b/i.test(combined)) {
    if (
      !/\b(toddler|baby|infant|preschool|teen\w*|\d+\s*(?:years?|yr|yo)|building|stem|outdoor|sensory|art|craft|board game|educational)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about their age group (for example: toddler, kids 6–10, or teenager) and what kind of play they enjoy (building/STEM, outdoor, or creative). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (/\b(skincare|serums?|moisturizers?|cleansers?|sunscreens?|lotions?)\b/i.test(combined)) {
    if (
      !/\b(dry|oily|sensitive|acne|aging|anti-aging|hydrat\w*|brighten\w*|daily|combination|mature)\b/i.test(
        combined
      )
    ) {
      return "Ask one brief, natural question about their skin type or main goal (for example: dry, oily, sensitive, anti-aging, or everyday hydration). Do not recommend a product in this turn.";
    }
    return null;
  }

  if (
    /\b(need|want|looking for)\b/i.test(latestUserQuery) &&
    latestUserQuery.trim().split(/\s+/).length <= 7 &&
    !/\bfor\s+(?!me\b|us\b|my\b|a\b|the\b)[a-z]{3,}/i.test(latestUserQuery)
  ) {
    return "Ask one brief, natural question about who it's for (or their age/style preference if relevant) and how they plan to use it so you can recommend the best match. Do not recommend a product in this turn.";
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
