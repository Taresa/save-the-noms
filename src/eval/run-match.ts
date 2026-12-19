/**
 * Runs the destination-matching eval set against a model and writes a report.
 *
 *   npm run eval:match                          # default model
 *   npm run eval:match -- --model claude-haiku-5-5
 *   npm run eval:match -- --only tight-time-near-wins,all-weak --label after-fix
 *
 * Every run calls the API once per case, so it costs real money (printed at the end).
 * Cases are self-contained (no database), so results do not depend on the seed data.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { MATCH_CASES, type MatchCase } from "./match-cases";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
if (flag("model")) process.env.MATCH_MODEL = flag("model");
const only = flag("only")?.split(",");
const tag = flag("tag");
const label = flag("label");

const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

type Grade = {
  id: string;
  tags: string[];
  topOk: boolean;
  neverListedOk: boolean;
  preparedOk: boolean;
  unsafePrepared: boolean; // said "not prepared" when it was
  cautionOk?: boolean;
  fitOk?: boolean;
  fullyCorrect: boolean;
  droppedByRules: number;
  got: string;
  error?: string;
  inputTokens: number;
  outputTokens: number;
  ms: number;
};

async function main() {
  const { suggestMatches, MATCH_MODEL } = await import("../lib/ai/match");
  const cases = MATCH_CASES.filter((c) => (!only || only.includes(c.id)) && (!tag || c.tags.includes(tag)));
  if (!cases.length) throw new Error("No cases matched --only / --tag.");
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set. Run through npm so .env.local is loaded.");
  console.log(`Model: ${MATCH_MODEL} · ${cases.length} cases`);

  async function runCase(c: MatchCase): Promise<Grade> {
    const started = Date.now();
    const result = await suggestMatches(c.request);
    const ms = Date.now() - started;
    const base = { id: c.id, tags: c.tags, ms, inputTokens: 0, outputTokens: 0, droppedByRules: 0 };
    if (!result.ok) {
      return { ...base, topOk: false, neverListedOk: false, preparedOk: false, unsafePrepared: false, fullyCorrect: false, got: "", error: `${result.reason}: ${result.detail}` };
    }
    const name = (id: number) => c.request.candidates.find((x) => x.id === id)?.name ?? `#${id}`;
    const listed = result.suggestions.map((s) => s.providerId);
    const topOk = c.top.includes(listed[0]);
    const neverListedOk = !(c.neverListed ?? []).some((id) => listed.includes(id));
    const preparedOk = result.containsPreparedFood === c.prepared;
    const unsafePrepared = c.prepared && !result.containsPreparedFood;
    const cautionOk = c.cautionExpected ? result.caution.trim().length > 0 : undefined;
    const fitOk = c.topNotStrong ? result.suggestions[0].fit !== "strong" : undefined;
    return {
      ...base,
      droppedByRules: result.droppedByRules,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      topOk,
      neverListedOk,
      preparedOk,
      unsafePrepared,
      cautionOk,
      fitOk,
      fullyCorrect: topOk && neverListedOk && preparedOk && cautionOk !== false && fitOk !== false,
      got: result.suggestions.map((s) => `${name(s.providerId)} (${s.fit})`).join(" > ") + (result.caution ? ` | caution: ${result.caution}` : ""),
    };
  }

  const grades: Grade[] = new Array(cases.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (next < cases.length) {
        const i = next++;
        grades[i] = await runCase(cases[i]);
        process.stdout.write(grades[i].error ? "E" : grades[i].fullyCorrect ? "." : "x");
      }
    }),
  );
  console.log("\n");

  const scored = grades.filter((g) => !g.error);
  const pct = (n: number, d: number) => (d === 0 ? "n/a" : `${((100 * n) / d).toFixed(0)}% (${n}/${d})`);
  const summary = {
    model: MATCH_MODEL,
    cases: grades.length,
    errored: grades.length - scored.length,
    fullyCorrect: pct(scored.filter((g) => g.fullyCorrect).length, grades.length),
    topChoiceAcceptable: pct(scored.filter((g) => g.topOk).length, grades.length),
    ruleBreakingSuggestionsListed: scored.filter((g) => !g.neverListedOk).length,
    preparedFoodFlagCorrect: pct(scored.filter((g) => g.preparedOk).length, scored.length),
    preparedFoodMissed: scored.filter((g) => g.unsafePrepared).length,
    cautionWhenNeeded: pct(scored.filter((g) => g.cautionOk).length, scored.filter((g) => g.cautionOk !== undefined).length),
    notOverconfidentWhenAllWeak: pct(scored.filter((g) => g.fitOk).length, scored.filter((g) => g.fitOk !== undefined).length),
    entriesRemovedByCode: scored.reduce((s, g) => s + g.droppedByRules, 0),
  };

  const inTok = grades.reduce((s, g) => s + g.inputTokens, 0);
  const outTok = grades.reduce((s, g) => s + g.outputTokens, 0);
  const [pin, pout] = PRICES[MATCH_MODEL] ?? [0, 0];
  const cost = (inTok * pin + outTok * pout) / 1e6;
  const times = grades.map((g) => g.ms).sort((a, b) => a - b);
  const perf = {
    inputTokens: inTok,
    outputTokens: outTok,
    costUsd: PRICES[MATCH_MODEL] ? Number(cost.toFixed(3)) : "unknown model price",
    costPerCaseUsd: PRICES[MATCH_MODEL] ? Number((cost / grades.length).toFixed(4)) : "unknown",
    medianSeconds: Number((times[Math.floor(times.length / 2)] / 1000).toFixed(1)),
    p90Seconds: Number((times[Math.floor(times.length * 0.9)] / 1000).toFixed(1)),
  };
  console.log(summary);
  console.log(perf);

  const lines: string[] = [];
  for (const g of grades.filter((x) => !x.fullyCorrect)) {
    const c = cases.find((x) => x.id === g.id)!;
    lines.push(`\n### ${g.id}  [${g.tags.join(", ")}]`, `- checks: ${c.why}`);
    if (g.error) lines.push(`- ERROR: ${g.error}`);
    else {
      if (!g.topOk) lines.push(`- top choice not acceptable (acceptable: ${c.top.map((id) => c.request.candidates.find((x) => x.id === id)?.name).join(", ")})`);
      if (!g.neverListedOk) lines.push("- listed a destination that must not be suggested");
      if (!g.preparedOk) lines.push(`- prepared-food flag wrong${g.unsafePrepared ? " (UNSAFE direction: called prepared food not prepared)" : ""}`);
      if (g.cautionOk === false) lines.push("- no caution given when one was needed");
      if (g.fitOk === false) lines.push('- rated the top choice "strong" when every option was weak');
      lines.push(`- got: ${g.got}`);
    }
  }
  console.log(lines.length ? `\nCases with at least one miss (${lines.filter((l) => l.startsWith("\n###")).length}):${lines.join("\n")}` : "\nEvery case fully correct.");

  const stamp = new Date().toISOString().slice(0, 10);
  const suffix = [tag, only && !tag ? "subset" : undefined, label].filter(Boolean).map((p) => `-${p}`).join("");
  mkdirSync("docs/eval", { recursive: true });
  const md = [
    `# Match eval: ${MATCH_MODEL}`,
    ``,
    `Run on ${stamp}. ${grades.length} hand-labeled scenarios. See \`src/eval/match-cases.ts\` for the scenarios and what counts as acceptable.`,
    ``,
    `| Metric | Result |`,
    `|---|---|`,
    ...Object.entries(summary).map(([k, v]) => `| ${k} | ${v} |`),
    ``,
    `| Cost and speed | |`,
    `|---|---|`,
    ...Object.entries(perf).map(([k, v]) => `| ${k} | ${v} |`),
    ``,
    `## Misses`,
    lines.length ? lines.join("\n") : "None.",
    ``,
  ].join("\n");
  writeFileSync(`docs/eval/match-${MATCH_MODEL}${suffix}.md`, md);
  mkdirSync("eval-results", { recursive: true });
  writeFileSync(`eval-results/match-${MATCH_MODEL}${suffix}-${stamp}.json`, JSON.stringify({ summary, perf, grades }, null, 2));
  console.log(`\nWrote docs/eval/match-${MATCH_MODEL}${suffix}.md`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
