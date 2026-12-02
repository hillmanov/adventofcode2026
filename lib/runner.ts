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
  time: number;
  expected: unknown;
  correct: boolean | null;
  error?: string;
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
  const result: PartResult = { ran: false, value: null, time: NaN, expected, correct: null };
  if (typeof fn !== "function") return result;
  result.ran = true;
  const runtimes: number[] = [];
  try {
    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      result.value = await fn();
      runtimes.push(performance.now() - start);
    }
    result.time = getTiming(runtimes, strategy);
    // Recorded answers belong to the real input, so don't compare in example mode.
    if (!example && expected !== null && expected !== undefined) {
      result.correct = result.value === expected;
    }
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err);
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
const partTime = (p: PartResult) => (p.ran && !p.error ? p.time : 0);

export function timingsTable(results: DayResult[]): string {
  type Row = { row: string[]; type: "header" | "day" | "part2" | "total" };
  const data: Row[] = [{ row: ["Day", "Part", "Answer", "Time (ms)", "Total Time (ms)"], type: "header" }];

  for (const { day, parts: [a, b] } of results) {
    data.push({ row: [`Day ${day}`, "Part 1", answerCell(a), a.ran ? ms(a.time) : "", ms(partTime(a) + partTime(b))], type: "day" });
    data.push({ row: ["", "Part 2", answerCell(b), b.ran ? ms(b.time) : "", ""], type: "part2" });
  }
  const total = results.reduce((acc, r) => acc + partTime(r.parts[0]) + partTime(r.parts[1]), 0);
  data.push({ row: ["Total", "", "", "", ms(total)], type: "total" });

  const config: TableUserConfig = {
    columns: [
      { alignment: "center", width: 6 },
      { alignment: "left" },
      { alignment: "right", width: 40, wrapWord: true },
      { alignment: "right" },
      { alignment: "center" },
    ],
    spanningCells: data.flatMap((r, row): SpanningCellConfig[] => {
      if (r.type === "day") {
        return [
          { col: 0, row, rowSpan: 2, verticalAlignment: "middle" },
          { col: 4, row, rowSpan: 2, verticalAlignment: "middle" },
        ];
      }
      if (r.type === "total") return [{ col: 0, row, colSpan: 4, alignment: "right" }];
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
    timing: opts.timing ?? "min",
    example: opts.example ?? false,
  };
  if (resolved.example) process.env.AOC_EXAMPLE = "1";
  else delete process.env.AOC_EXAMPLE;

  const results: DayResult[] = [];
  for (const day of days) {
    if (!existsSync(path.join(dayDir(day), "index.ts"))) {
      console.error(`Day ${day} has no index.ts. Start it first.`);
      continue;
    }
    try {
      results.push(await runDay(day, resolved));
    } catch (err) {
      console.error(`Error loading day ${day}:`, err);
    }
    if (opts.live) {
      console.clear();
      console.log(timingsTable(results));
    }
  }
  if (results.length === 0) return { table: "", results };
  const out = timingsTable(results);
  if (!opts.live) console.log(out);
  return { table: out, results };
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
