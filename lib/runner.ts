import path from "path";
import { existsSync } from "fs";
import { performance } from "perf_hooks";
import { table, type TableUserConfig, type SpanningCellConfig } from "table";
import { $ } from "bun";
import { README, dayDir } from "./config";
import { existingDays } from "./days";

export type TimingStrategy = "min" | "max" | "average" | "median";
export const TIMING_STRATEGIES: TimingStrategy[] = ["min", "max", "average", "median"];

export type RunOptions = {
  day?: number | null;
  part?: 1 | 2 | null;
  iterations?: number;
  timing?: TimingStrategy;
  example?: boolean;
  /** Redraw the table after each day (used for full runs). */
  live?: boolean;
};

type PartResult = {
  ran: boolean;
  value: unknown;
  /** The first run: includes JIT compilation and cold caches. */
  time: number;
  /** Runs 2..n combined with the timing strategy; NaN with a single iteration. */
  warm: number;
  expected: unknown;
  correct: boolean | null;
  error?: string;
  /** The thrown value, kept so the full stack can be printed after the table. */
  thrown?: unknown;
};

type DayResult = { day: number; parts: [PartResult, PartResult] };

function getTiming(runtimes: number[], strategy: TimingStrategy): number {
  switch (strategy) {
    case "max":
      return Math.max(...runtimes);
    case "average":
      return runtimes.reduce((a, b) => a + b, 0) / runtimes.length;
    case "median": {
      const sorted = [...runtimes].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    }
    default:
      return Math.min(...runtimes);
  }
}

async function runPart(
  fn: unknown,
  expected: unknown,
  iterations: number,
  strategy: TimingStrategy,
  example: boolean,
): Promise<PartResult> {
  const result: PartResult = { ran: false, value: null, time: NaN, warm: NaN, expected, correct: null };
  if (typeof fn !== "function") return result;
  result.ran = true;
  const runtimes: number[] = [];
  try {
    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      result.value = await fn();
      runtimes.push(performance.now() - start);
    }
    result.time = runtimes[0];
    if (runtimes.length > 1) result.warm = getTiming(runtimes.slice(1), strategy);
    // Recorded answers belong to the real input, so don't compare in example mode.
    if (!example && expected !== null && expected !== undefined) {
      result.correct = result.value === expected;
    }
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err);
    result.thrown = err;
    result.correct = false;
  }
  return result;
}

async function runDay(day: number, opts: Required<Omit<RunOptions, "day" | "live">>): Promise<DayResult> {
  const dir = dayDir(day);
  const buildFile = path.join(dir, "build.js");
  if (existsSync(buildFile)) {
    console.log(`Building native module: ${buildFile}`);
    await $`bun ${buildFile}`.cwd(dir);
  }
  const mod = await import(path.join(dir, "index.ts"));
  const { iterations, timing, example } = opts;
  const p1 = !opts.part || opts.part === 1;
  const p2 = !opts.part || opts.part === 2;
  return {
    day,
    parts: [
      await runPart(p1 ? mod.part1 : null, mod.part1Answer, iterations, timing, example),
      await runPart(p2 ? mod.part2 : null, mod.part2Answer, iterations, timing, example),
    ],
  };
}

function answerCell(p: PartResult): string {
  if (!p.ran) return "–";
  if (p.error) return `💥 ${p.error}`;
  const icon = p.correct === null ? "❓" : p.correct ? "✅" : "❌";
  const expected = p.correct === false ? ` (expected: ${p.expected})` : "";
  return `${icon} ${p.value}${expected}`;
}

const ms = (t: number) => (Number.isNaN(t) ? "N/A" : `${t.toFixed(3)} ms`);
const ok = (p: PartResult) => p.ran && !p.error;
const coldTime = (p: PartResult) => (ok(p) ? p.time : 0);
const warmTime = (p: PartResult) => (ok(p) ? p.warm : 0);

/**
 * `warmLabel` adds Warm and Total Warm columns (runs 2..n), titled with the
 * timing strategy. Leave it out for single runs, where there is no warm time.
 * Warm totals add up each part's warm time.
 */
export function timingsTable(results: DayResult[], warmLabel?: string): string {
  type Row = { row: string[]; type: "header" | "day" | "part2" | "total" };
  const warm = Boolean(warmLabel);
  const warmCell = (p: PartResult) => (warm ? [ok(p) ? ms(p.warm) : ""] : []);
  const sum = (ps: PartResult[]) => [ms(ps.reduce((t, p) => t + coldTime(p), 0)), ...(warm ? [ms(ps.reduce((t, p) => t + warmTime(p), 0))] : [])];

  const header = [
    "Day", "Part", "Answer", "Cold (ms)",
    ...(warm ? [`Warm ${warmLabel} (ms)`] : []),
    "Total Cold (ms)",
    ...(warm ? [`Total Warm ${warmLabel} (ms)`] : []),
  ];
  const totalCols = warm ? 2 : 1;
  const firstTotal = header.length - totalCols;
  const blankTotals = Array(totalCols).fill("");

  const data: Row[] = [{ row: header, type: "header" }];
  for (const { day, parts } of results) {
    const [a, b] = parts;
    data.push({ row: [`Day ${day}`, "Part 1", answerCell(a), a.ran ? ms(a.time) : "", ...warmCell(a), ...sum(parts)], type: "day" });
    data.push({ row: ["", "Part 2", answerCell(b), b.ran ? ms(b.time) : "", ...warmCell(b), ...blankTotals], type: "part2" });
  }
  const all = results.flatMap((r) => r.parts);
  data.push({ row: ["Total", ...Array(firstTotal - 1).fill(""), ...sum(all)], type: "total" });

  const config: TableUserConfig = {
    columns: [
      { alignment: "center", width: 6 },
      { alignment: "left" },
      { alignment: "right", width: 40, wrapWord: true },
      { alignment: "right" },
      ...(warm ? [{ alignment: "right" as const }] : []),
      ...Array(totalCols).fill({ alignment: "center" as const }),
    ],
    spanningCells: data.flatMap((r, row): SpanningCellConfig[] => {
      if (r.type === "day") {
        return [
          { col: 0, row, rowSpan: 2, verticalAlignment: "middle" },
          ...Array.from({ length: totalCols }, (_, i): SpanningCellConfig => ({
            col: firstTotal + i, row, rowSpan: 2, verticalAlignment: "middle",
          })),
        ];
      }
      if (r.type === "total") return [{ col: 0, row, colSpan: firstTotal, alignment: "right" }];
      return [];
    }),
  };
  return table(data.map((d) => d.row), config);
}

/** Runs the requested day(s), prints a table, and returns it. */
export async function run(opts: RunOptions = {}): Promise<{ table: string; results: DayResult[] }> {
  const days = opts.day ? [opts.day] : existingDays();
  const resolved = {
    part: opts.part ?? null,
    iterations: Math.max(1, opts.iterations ?? 1),
    timing: opts.timing ?? "median",
    example: opts.example ?? false,
  };
  if (resolved.example) process.env.AOC_EXAMPLE = "1";
  else delete process.env.AOC_EXAMPLE;

  const warmLabel = resolved.iterations > 1 ? resolved.timing : undefined;
  const results: DayResult[] = [];
  const loadErrors: { day: number; err: unknown }[] = [];
  for (const day of days) {
    if (!existsSync(path.join(dayDir(day), "index.ts"))) {
      console.error(`Day ${day} has no index.ts. Start it first.`);
      continue;
    }
    try {
      results.push(await runDay(day, resolved));
    } catch (err) {
      loadErrors.push({ day, err });
    }
    if (opts.live) {
      console.clear();
      console.log(timingsTable(results, warmLabel));
      printErrors(results, loadErrors);
    }
  }
  const out = results.length ? timingsTable(results, warmLabel) : "";
  if (!opts.live) {
    if (out) console.log(out);
    printErrors(results, loadErrors);
  }
  if (loadErrors.length || results.some((r) => r.parts.some((p) => p.thrown !== undefined))) {
    process.exitCode = 1;
  }
  return { table: out, results };
}

/** Print each error in full (message, code frame, stack) below the table. */
function printErrors(results: DayResult[], loadErrors: { day: number; err: unknown }[]) {
  const show = (title: string, err: unknown) => {
    console.error(`\n💥 ${title}`);
    console.error(Bun.inspect(err, { colors: process.stderr.isTTY }));
  };
  for (const { day, err } of loadErrors) show(`Day ${day} failed to load`, err);
  for (const { day, parts } of results) {
    parts.forEach((p, i) => {
      if (p.thrown !== undefined) show(`Day ${day} part ${i + 1}`, p.thrown);
    });
  }
}

/** Replace the Timings section of README.md. */
export async function updateReadme(tableText: string) {
  if (!tableText) return;
  const file = Bun.file(README);
  const content = (await file.exists()) ? await file.text() : "## Timings\n";
  const replaced = /## Timings[\s\S]*$/.test(content)
    ? content.replace(/## Timings[\s\S]*$/, `## Timings\n\n\`\`\`\n${tableText}\`\`\`\n`)
    : `${content.trimEnd()}\n\n## Timings\n\n\`\`\`\n${tableText}\`\`\`\n`;
  await Bun.write(README, replaced);
}
