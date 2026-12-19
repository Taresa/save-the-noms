import type { MatchRequest, MatchResult, MatchSuggestion } from "@/lib/ai/match";

/**
 * Sample-mode destination ranking made by plain rules, no model. Same inputs and same output shape as the real
 * matcher. It scores need keywords, room under weekly capacity, and distance, and applies the prepared-food rule.
 * It is cruder than the model (it matches words, not meaning), which is why the screen labels it a sample.
 */

const PREPARED = /prepared|cooked|entree|entrée|lasagna|alfredo|soup|stew|casserole|leftover|pasta|pizza|sandwich|meal|deli|hot /i;

function stems(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length >= 4)
      .map((w) => w.replace(/(ies|es|s)$/, "")),
  );
}

export function sampleMatches(req: MatchRequest): MatchResult {
  const prepared = req.items.some((i) => PREPARED.test(i.description));
  const allowed = req.candidates.filter((c) => !prepared || c.acceptsPrepared);
  if (allowed.length === 0) {
    return prepared
      ? { ok: false, reason: "all_excluded", detail: "The load looks like prepared food and none of the destinations that can hold it accept prepared food." }
      : { ok: false, reason: "no_candidates", detail: "No destination can hold this food at the right temperature." };
  }

  const loadWords = stems(req.items.map((i) => i.description).join(" "));
  const hurry = req.hoursUntilUnsafe < 3;

  const scored = allowed.map((c) => {
    const needWords = stems(c.needProfile ?? "");
    const matched = [...loadWords].filter((w) => needWords.has(w));
    const room = Math.max(0, c.weeklyCapacityLbs - c.lbsReceivedLast7Days);
    const fits = room >= req.totalLbs;
    const score =
      matched.length * 3 + (fits ? 2 : room > 0 ? 0 : -2) - c.miles * (hurry ? 0.4 : 0.15) - (c.type === "warehouse" ? 1.5 : 0);
    return { c, matched, room, fits, score };
  });
  scored.sort((a, b) => b.score - a.score);

  const suggestions: MatchSuggestion[] = scored.slice(0, 3).map((s) => {
    const parts = [`${s.c.miles.toFixed(1)} miles away`];
    if (s.matched.length) parts.push(`its stated need mentions ${s.matched.slice(0, 3).join(", ")}`);
    parts.push(s.fits ? `about ${Math.round(s.room).toLocaleString("en-US")} lbs of room this week` : `only about ${Math.round(s.room).toLocaleString("en-US")} lbs of room this week`);
    const reason = parts.join("; ");
    return {
      providerId: s.c.id,
      fit: s.fits && s.matched.length ? "strong" : s.fits ? "reasonable" : "weak",
      reason: reason.charAt(0).toUpperCase() + reason.slice(1) + ".",
    };
  });

  const top = scored[0];
  const cautions: string[] = [];
  if (hurry) cautions.push("Little time is left before this food should be delivered; check the drive time.");
  if (!top.fits) cautions.push("The top choice may go over its weekly capacity.");

  return {
    ok: true,
    suggestions,
    caution: cautions.join(" "),
    containsPreparedFood: prepared,
    droppedByRules: 0,
    model: "sample-rules",
    usage: { inputTokens: 0, outputTokens: 0 },
  };
}
