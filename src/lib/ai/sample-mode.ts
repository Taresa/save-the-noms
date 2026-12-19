/**
 * Sample mode: when there is no API key (or AI_MODE=sample), the AI buttons return results made by plain code
 * instead of a model, and the screen says so. This keeps a public demo usable without spending anyone's API credit.
 * Sample results are never written to ai_suggestions, so they don't count in acceptance-rate numbers.
 */
export function sampleModeForced(): boolean {
  return !process.env.ANTHROPIC_API_KEY || process.env.AI_MODE === "sample";
}
