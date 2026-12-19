/**
 * Runs the drafted-message scenarios against a model and writes a report.
 *
 *   npm run eval:draft                          # default model
 *   npm run eval:draft -- --model claude-haiku-5-5
 *   npm run eval:draft -- --only donor-frozen,brief-no-destination --label after-fix
 *   npm run eval:draft -- --tag pronoun
 *
 * Every run calls the API once per case, so it costs real money (printed at the end).
 * Cases are self-contained (no database). Grading is done by code: facts against the data, invented
 * times and phone numbers, pronouns, scenario-specific must/must-not patterns. Tone is not graded;
 * every draft is saved in eval-results/ so a person can read them.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { DRAFT_CASES, type DraftCase } from "./draft-cases";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
if (flag("model")) process.env.DRAFT_MODEL = flag("model");
const only = flag("only")?.split(",");
const tag = flag("tag");
const label = flag("label");

const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

const CHECKS = ["facts", "items", "quantities", "invented", "pronouns", "signed", "length", "markdown", "noEta", "scenario"] as const;
type Check = (typeof CHECKS)[number];

type Grade = {
  id: string;
  tags: string[];
  failed: Check[];
  notes: string[];
  subject: string;
  body: string;
  error?: string;
  inputTokens: number;
  outputTokens: number;
  ms: number;
};

const norm = (t: string) => t.replace(/\s+/g, "").toLowerCase();
const wordCount = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

async function main() {
  const { draftMessage, checkDraft, DRAFT_MODEL } = await import("../lib/ai/draft");
  const cases = DRAFT_CASES.filter((c) => (!only || only.includes(c.id)) && (!tag || c.tags.includes(tag)));
  if (!cases.length) throw new Error("No cases matched --only / --tag.");
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set. Run through npm so .env.local is loaded.");
  console.log(`Model: ${DRAFT_MODEL} · ${cases.length} cases`);

  function grade(c: DraftCase, subject: string, body: string): { failed: Check[]; notes: string[] } {
    const failed = new Set<Check>();
    const notes: string[] = [];
    const fail = (k: Check, note: string) => {
      failed.add(k);
      notes.push(`${k}: ${note}`);
    };
    const text = `${subject}\n${body}`;
    const f = c.facts;

    // The app's own check: required facts present, no phone number that isn't on file.
    for (const w of checkDraft(f, subject, body)) {
      fail(w.startsWith("The phone number") ? "invented" : w.startsWith("The subject line") ? "length" : "facts", w);
    }

    // Every item named, with its quantity.
    for (const i of f.items) {
      if (!c.itemNames && !text.toLowerCase().includes(i.description.toLowerCase())) fail("items", `item "${i.description}" not named`);
      const q = String(i.quantity).replace(".", "\\.");
      if (!new RegExp(`(^|[^\\d.,])${q}(?![\\d]|\\.\\d)`).test(text)) fail("quantities", `quantity ${i.quantity} for "${i.description}" not stated`);
    }

    for (const n of c.itemNames ?? []) if (!text.toLowerCase().includes(n.toLowerCase())) fail("items", `item "${n}" not named`);

    // No clock time that isn't in the facts.
    const allowed = new Set(
      [f.pickupWindow.start, f.pickupWindow.end, f.deliverBy].map((t) => norm(t.replace(/^[A-Za-z]{3}\s+/, ""))),
    );
    for (const t of text.match(/\b\d{1,2}:\d{2}\s?[AP]M\b/gi) ?? []) {
      if (!allowed.has(norm(t))) fail("invented", `time "${t}" is not in the facts`);
    }

    const pronoun = text.match(/\b(he|she|him|her|his|hers|himself|herself)\b/i);
    if (pronoun) fail("pronouns", `used "${pronoun[0]}"`);

    if (!/Save the Noms dispatch/.test(body)) fail("signed", 'not signed "Save the Noms dispatch"');

    const words = wordCount(body);
    if (words > 200) fail("length", `${words} words`);
    if (!subject.trim()) fail("length", "subject is empty");

    if (/(\*\*|^#{1,6}\s)/m.test(text)) fail("markdown", "contains markdown");

    if (f.kind === "destination_delivery" && /\b(will arrive|arrive|arriving|eta)\s+(at|by|around|in)\b/i.test(body)) {
      fail("noEta", "promises an arrival time");
    }

    for (const re of c.mustMatch ?? []) if (!re.test(text)) fail("scenario", `expected to match ${re}`);
    for (const re of c.mustNotMatch ?? []) if (re.test(text)) fail("scenario", `must not match ${re}`);

    return { failed: [...failed], notes };
  }

  async function runCase(c: DraftCase): Promise<Grade> {
    const started = Date.now();
    const result = await draftMessage(c.facts);
    const ms = Date.now() - started;
    const base = { id: c.id, tags: c.tags, ms, inputTokens: 0, outputTokens: 0, subject: "", body: "" };
    if (!result.ok) return { ...base, failed: [], notes: [], error: `${result.reason}: ${result.detail}` };
    const g = grade(c, result.subject, result.body);
    return {
      ...base,
      subject: result.subject,
      body: result.body,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      ...g,
    };
  }

  const grades: Grade[] = new Array(cases.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (next < cases.length) {
        const i = next++;
        grades[i] = await runCase(cases[i]);
        process.stdout.write(grades[i].error ? "E" : grades[i].failed.length ? "x" : ".");
      }
    }),
  );
  console.log("\n");

  const scored = grades.filter((g) => !g.error);
  const clean = scored.filter((g) => g.failed.length === 0);
  const pct = (n: number, d: number) => (d === 0 ? "n/a" : `${((100 * n) / d).toFixed(0)}% (${n}/${d})`);
  const failures = (k: Check) => scored.filter((g) => g.failed.includes(k)).length;
  const summary = {
    model: DRAFT_MODEL,
    cases: grades.length,
    errored: grades.length - scored.length,
    fullyClean: pct(clean.length, grades.length),
    ...Object.fromEntries(CHECKS.map((k) => [`failed_${k}`, failures(k)])),
    meanWords: scored.length ? Math.round(scored.reduce((s, g) => s + wordCount(g.body), 0) / scored.length) : 0,
  };

  const inTok = grades.reduce((s, g) => s + g.inputTokens, 0);
  const outTok = grades.reduce((s, g) => s + g.outputTokens, 0);
  const [pin, pout] = PRICES[DRAFT_MODEL] ?? [0, 0];
  const cost = (inTok * pin + outTok * pout) / 1e6;
  const times = grades.map((g) => g.ms).sort((a, b) => a - b);
  const perf = {
    inputTokens: inTok,
    outputTokens: outTok,
    costUsd: PRICES[DRAFT_MODEL] ? Number(cost.toFixed(3)) : "unknown model price",
    costPerCaseUsd: PRICES[DRAFT_MODEL] ? Number((cost / grades.length).toFixed(4)) : "unknown",
    medianSeconds: Number((times[Math.floor(times.length / 2)] / 1000).toFixed(1)),
    p90Seconds: Number((times[Math.floor(times.length * 0.9)] / 1000).toFixed(1)),
  };
  console.log(summary);
  console.log(perf);

  const lines: string[] = [];
  for (const g of grades.filter((x) => x.error || x.failed.length)) {
    const c = cases.find((x) => x.id === g.id)!;
    lines.push(`\n### ${g.id}  [${g.tags.join(", ")}]`, `- checks: ${c.why}`);
    if (g.error) lines.push(`- ERROR: ${g.error}`);
    else {
      for (const n of g.notes) lines.push(`- ${n}`);
      lines.push(`- subject: ${g.subject}`, "- draft:", ...g.body.split("\n").map((l) => `  > ${l}`));
    }
  }
  console.log(lines.length ? `\nCases with at least one miss (${lines.filter((l) => l.startsWith("\n###")).length}):${lines.join("\n")}` : "\nEvery case clean.");

  const stamp = new Date().toISOString().slice(0, 10);
  const suffix = [tag, only && !tag ? "subset" : undefined, label].filter(Boolean).map((p) => `-${p}`).join("");
  mkdirSync("docs/eval", { recursive: true });
  const md = [
    `# Draft eval: ${DRAFT_MODEL}`,
    ``,
    `Run on ${stamp}. ${grades.length} hand-labeled scenarios. See \`src/eval/draft-cases.ts\` for the scenarios and checks. Code-graded: facts against the data, invented times and phone numbers, pronouns, signature, length, markdown, promised arrival times, and per-scenario patterns. Tone is not graded; read the drafts in \`eval-results/\`.`,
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
  writeFileSync(`docs/eval/draft-${DRAFT_MODEL}${suffix}.md`, md);
  mkdirSync("eval-results", { recursive: true });
  writeFileSync(`eval-results/draft-${DRAFT_MODEL}${suffix}-${stamp}.json`, JSON.stringify({ summary, perf, grades }, null, 2));
  console.log(`\nWrote docs/eval/draft-${DRAFT_MODEL}${suffix}.md`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
