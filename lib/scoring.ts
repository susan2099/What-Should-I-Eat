import { Craving, FoodItem, ScoredItem, UserContext } from "@/lib/types";

function tagHas(item: FoodItem, tag: string) {
  return item.tags.some((t) => t.toLowerCase() === tag.toLowerCase());
}

function priceToBudget(price: "$" | "$$" | "$$$") {
  if (price === "$") return "cheap";
  if (price === "$$") return "medium";
  return "any";
}

export function scoreItems(
  items: FoodItem[],
  craving: Craving,
  ctx: UserContext,
  prefs: Record<string, number>
): ScoredItem[] {
  const results: ScoredItem[] = [];

  for (const item of items) {
    const breakdown: Record<string, number> = {};
    const why: string[] = [];
    let score = 0;

    // craving match
    let cravingMatch = 0;

    if (craving.temperature === "hot") cravingMatch += tagHas(item, "Hot") ? 2 : 0;
    if (craving.temperature === "cold") cravingMatch += tagHas(item, "Cold") ? 2 : 0;

    if (craving.healthiness === "high") cravingMatch += tagHas(item, "Healthy-ish") ? 2 : 0;
    if (craving.healthiness === "low") cravingMatch += tagHas(item, "Unhealthy") ? 2 : 0;

    if (craving.heaviness === "light") cravingMatch += tagHas(item, "Light") ? 2 : 0;
    if (craving.heaviness === "heavy") cravingMatch += tagHas(item, "Heavy") ? 2 : 0;

    if (craving.vibe !== "any") {
      const vibeTag = craving.vibe[0].toUpperCase() + craving.vibe.slice(1);
      cravingMatch += tagHas(item, vibeTag) ? 2 : 0;
    }

    if (craving.cuisines.length && item.cuisines?.length) {
      if (craving.cuisines.some((c) => item.cuisines!.includes(c))) cravingMatch += 2;
    }

    breakdown.craving_match = cravingMatch;
    score += cravingMatch;
    if (cravingMatch >= 3) why.push("Matches your craving");

    // budget
    let budgetMatch = 0;
    if (ctx.budget && ctx.budget !== "any") {
      const b = priceToBudget(item.price);
      if (ctx.budget === "cheap" && b === "cheap") budgetMatch = 2;
      if (ctx.budget === "medium" && (b === "cheap" || b === "medium")) budgetMatch = 1;
    }
    breakdown.budget_match = budgetMatch;
    score += budgetMatch;
    if (budgetMatch > 0) why.push("Fits your budget");

    // time
    let timeMatch = 0;
    if (ctx.maxTimeMins) {
      timeMatch = item.timeMins <= ctx.maxTimeMins ? 3 : item.timeMins <= ctx.maxTimeMins + 10 ? 1 : -1;
    }
    breakdown.time_match = timeMatch;
    score += timeMatch;
    if (timeMatch >= 2) why.push("Fast option");

    // effort
    let effortMatch = 0;
    if (ctx.effort === "lazy") {
      effortMatch += tagHas(item, "Fast") ? 2 : 0;
      effortMatch += tagHas(item, "Light") ? 1 : 0;
      effortMatch -= tagHas(item, "Heavy") ? 1 : 0;
      effortMatch += tagHas(item, "Comfort") ? 1 : 0;
    }
    breakdown.effort_match = effortMatch;
    score += effortMatch;
    if (effortMatch >= 2) why.push("Low-effort friendly");

    // personalization
    let prefScore = 0;
    for (const t of item.tags) prefScore += (prefs[t] ?? 0) * 0.5;
    breakdown.preference = prefScore;
    score += prefScore;
    if (prefScore >= 1) why.push("Matches your past picks");

    // surprise
    let novelty = 0;
    if (ctx.surprise) novelty = 2 + Math.random() * 2;
    breakdown.novelty = novelty;
    score += novelty;
    if (ctx.surprise) why.push("Surprise pick");

    // jitter
    score += Math.random() * 0.25;

    results.push({ item, score, breakdown, why });
  }

  results.sort((a, b) => b.score - a.score);
  return results;
}

export function buildWhyLines(scored: ScoredItem): string[] {
  const lines: string[] = [];
  const b = scored.breakdown;

  if ((b.craving_match ?? 0) >= 3) lines.push("Strong match for your craving (vibe/temp/weight).");
  if ((b.time_match ?? 0) >= 2) lines.push("Fast enough for your time constraint.");
  if ((b.budget_match ?? 0) >= 1) lines.push("Within your budget preference.");
  if ((b.preference ?? 0) >= 1) lines.push("Similar to things you’ve liked before.");
  if ((b.effort_match ?? 0) >= 2) lines.push("Lazy-mode friendly.");

  if (lines.length === 0) lines.push("Solid overall fit based on your inputs.");
  return lines.slice(0, 3);
}