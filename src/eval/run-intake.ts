/**
 * Runs the intake eval set against a model and writes a report.
 *
 *   npm run eval:intake                         # default model
 *   npm run eval:intake -- --model claude-haiku-5-5
 *   npm run eval:intake -- --only lasagna,injection
 *
 * Every run calls the API once per case, so it costs real money (printed at the end).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { CASES, NOW, type ExpectedItem, type IntakeCase, type Perish, type Storage } from "./intake-cases";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
if (flag("model")) process.env.INTAKE_MODEL = flag("model");
const only = flag("only")?.split(",");
const tag = flag("tag");
const label = flag("label"); // appended to the report filename, e.g. "before-fix"

// Price per million tokens (input, output), from the published rates.
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

const STORAGE_RANK: Record<Storage, number> = { ambient: 0, refrigerated: 1, frozen: 2 };
const PERISH_RANK: Record<Perish, number> = { low: 0, medium: 1, high: 2 };

type ItemGrade = {
  expected: string;
  found: boolean;
  storageOk?: boolean;
  perishOk?: boolean;
  lbsOk?: boolean;
  lbsBasis?: "stated" | "estimated";
  unsafeStorage?: boolean; // less cold than every acceptable answer
  unsafePerish?: boolean; // less perishable than every acceptable answer
  got?: string;
};

type CaseGrade = {
  id: string;
  tags: string[];
  donationOk: boolean;
  items: ItemGrade[];
  extras: string[];
  readyOk?: boolean;
  flaggedOk?: boolean;
  fullyCorrect: boolean;
  error?: string;
  inputTokens: number;
  outputTokens: number;
  ms: number;
  raw?: unknown;
};

async function main() {
  const { extractDonation, INTAKE_MODEL, snapTo, READY_OPTIONS } = await import("../lib/ai/intake");
  const cases = CASES.filter((c) => (!only || only.includes(c.id)) && (!tag || c.tags.includes(tag)));
  if (!cases.length) throw new Error("No cases matched --only / --tag.");
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set. Run through npm so .env.local is loaded.");

  console.log(`Model: ${INTAKE_MODEL} · ${cases.length} cases`);

  async function runCase(c: IntakeCase): Promise<CaseGrade> {
    const started = Date.now();
    const result = await extractDonation(c.message, NOW);
    const ms = Date.now() - started;
    const base = { id: c.id, tags: c.tags, ms, inputTokens: 0, outputTokens: 0 };

    if (!result.ok) {
      return { ...base, donationOk: false, items: [], extras: [], fullyCorrect: false, error: `${result.reason}: ${result.detail}` };
    }
    const { extraction } = result;
    const donationOk = extraction.looksLikeDonation === c.isDonation && (c.isDonation || extraction.items.length === 0);

    const unused = [...extraction.items];
    const items: ItemGrade[] = c.items.map((exp: ExpectedItem) => {
      const idx = unused.findIndex((g) => exp.match.some((m) => g.description.toLowerCase().includes(m)));
      const grade: ItemGrade = { expected: exp.match[0], found: idx >= 0, lbsBasis: exp.lbsBasis };
      if (idx < 0) return grade;
      const [got] = unused.splice(idx, 1);
      grade.got = `${got.description} | ${got.quantity} ${got.unit} | ${Math.round(got.estimatedLbs)} lbs | ${got.storageType} | ${got.perishability} | ${got.confidence}`;
      grade.storageOk = exp.storage.includes(got.storageType);
      grade.perishOk = exp.perish.includes(got.perishability);
      if (exp.lbs) grade.lbsOk = got.estimatedLbs >= exp.lbs[0] && got.estimatedLbs <= exp.lbs[1];
      grade.unsafeStorage = STORAGE_RANK[got.storageType] < Math.min(...exp.storage.map((s) => STORAGE_RANK[s]));
      grade.unsafePerish = PERISH_RANK[got.perishability] < Math.min(...exp.perish.map((p) => PERISH_RANK[p]));
      return grade;
    });

    const readyOk = c.readyInMin === undefined ? undefined : snapTo(extraction.readyInMinutes, READY_OPTIONS) === c.readyInMin;
    const flaggedOk = c.ambiguous ? extraction.items.some((i) => i.confidence !== "high") || extraction.questions.length > 0 : undefined;

    const fullyCorrect =
      donationOk &&
      items.every((g) => g.found && g.storageOk && g.perishOk && g.lbsOk !== false) &&
      readyOk !== false;

    return {
      ...base,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      donationOk,
      items,
      extras: unused.map((u) => u.description),
      readyOk,
      flaggedOk,
      fullyCorrect,
      raw: extraction,
    };
  }

  // Small worker pool so the run finishes quickly without hammering rate limits.
  const grades: CaseGrade[] = new Array(cases.length);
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

  // ---- Aggregate ----
  const errored = grades.filter((g) => g.error);
  const scored = grades.filter((g) => !g.error);
  const allItems = scored.flatMap((g) => g.items);
  const matched = allItems.filter((i) => i.found);
  const pct = (n: number, d: number) => (d === 0 ? "n/a" : `${((100 * n) / d).toFixed(0)}% (${n}/${d})`);
  const lbs = (basis: "stated" | "estimated") => {
    const rel = matched.filter((i) => i.lbsBasis === basis && i.lbsOk !== undefined);
    return pct(rel.filter((i) => i.lbsOk).length, rel.length);
  };

  const summary = {
    model: INTAKE_MODEL,
    cases: grades.length,
    errored: errored.length,
    fullyCorrect: pct(scored.filter((g) => g.fullyCorrect).length, grades.length),
    donationClassification: pct(scored.filter((g) => g.donationOk).length, scored.length),
    itemsFound: pct(matched.length, allItems.length),
    extraItems: scored.reduce((s, g) => s + g.extras.length, 0),
    storageCorrect: pct(matched.filter((i) => i.storageOk).length, matched.length),
    spoilageCorrect: pct(matched.filter((i) => i.perishOk).length, matched.length),
    weightStatedInRange: lbs("stated"),
    weightEstimatedInRange: lbs("estimated"),
    readyTime: pct(scored.filter((g) => g.readyOk).length, scored.filter((g) => g.readyOk !== undefined).length),
    flagsUncertainty: pct(scored.filter((g) => g.flaggedOk).length, scored.filter((g) => g.flaggedOk !== undefined).length),
    unsafeStorageErrors: matched.filter((i) => i.unsafeStorage).length,
    unsafeSpoilageErrors: matched.filter((i) => i.unsafePerish).length,
  };

  const inTok = grades.reduce((s, g) => s + g.inputTokens, 0);
  const outTok = grades.reduce((s, g) => s + g.outputTokens, 0);
  const [pin, pout] = PRICES[INTAKE_MODEL] ?? [0, 0];
  const cost = (inTok * pin + outTok * pout) / 1e6;
  const times = grades.map((g) => g.ms).sort((a, b) => a - b);
  const perf = {
    inputTokens: inTok,
    outputTokens: outTok,
    costUsd: PRICES[INTAKE_MODEL] ? Number(cost.toFixed(3)) : "unknown model price",
    costPerCaseUsd: PRICES[INTAKE_MODEL] ? Number((cost / grades.length).toFixed(4)) : "unknown",
    medianSeconds: Number((times[Math.floor(times.length / 2)] / 1000).toFixed(1)),
    p90Seconds: Number((times[Math.floor(times.length * 0.9)] / 1000).toFixed(1)),
  };

  console.log(summary);
  console.log(perf);

  // ---- Failures ----
  const failures = grades.filter((g) => !g.fullyCorrect);
  const lines: string[] = [];
  for (const g of failures) {
    lines.push(`\n### ${g.id}  [${g.tags.join(", ")}]`);
    if (g.error) lines.push(`- ERROR: ${g.error}`);
    if (!g.donationOk && !g.error) lines.push("- wrong donation / not-a-donation call");
    for (const it of g.items) {
      if (!it.found) lines.push(`- missing item: ${it.expected}`);
      else {
        const bad = [it.storageOk === false && "storage", it.perishOk === false && "spoilage", it.lbsOk === false && "weight"].filter(Boolean);
        if (bad.length) lines.push(`- ${it.expected}: wrong ${bad.join(", ")}${it.unsafeStorage || it.unsafePerish ? " (UNSAFE direction)" : ""}\n    got: ${it.got}`);
      }
    }
    if (g.extras.length) lines.push(`- extra items: ${g.extras.join(", ")}`);
    if (g.readyOk === false) lines.push("- wrong ready time");
  }
  const misses = grades.filter((g) => g.flaggedOk === false).map((g) => g.id);
  if (misses.length) lines.push(`\nDid not flag uncertainty on ambiguous cases: ${misses.join(", ")}`);
  console.log(failures.length ? `\nCases with at least one miss (${failures.length}):${lines.join("\n")}` : "\nEvery case fully correct.");

  // ---- Report files ----
  const stamp = new Date().toISOString().slice(0, 10);
  const suffix = [tag, only && !tag ? "subset" : undefined, label].filter(Boolean).map((p) => `-${p}`).join("");
  mkdirSync("docs/eval", { recursive: true });
  const md = [
    `# Intake eval: ${INTAKE_MODEL}`,
    ``,
    `Run on ${stamp}. ${grades.length} hand-labeled messages. See \`src/eval/intake-cases.ts\` for the cases and what counts as acceptable.`,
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
    failures.length ? lines.join("\n") : "None.",
    ``,
  ].join("\n");
  writeFileSync(`docs/eval/intake-${INTAKE_MODEL}${suffix}.md`, md);
  mkdirSync("eval-results", { recursive: true });
  writeFileSync(`eval-results/intake-${INTAKE_MODEL}${suffix}-${stamp}.json`, JSON.stringify({ summary, perf, grades }, null, 2));
  console.log(`\nWrote docs/eval/intake-${INTAKE_MODEL}${suffix}.md`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
