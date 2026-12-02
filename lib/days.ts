import { existsSync, mkdirSync, readdirSync, writeFileSync } from "fs";
import path from "path";
import { MAX_DAY, ROOT, dayDir, dayDirName } from "./config";
import { dayTemplate } from "./template";
import { fetchInput, readSession } from "./aocClient";

/** Day numbers that have a dayNN folder, sorted. */
export function existingDays(): number[] {
  return readdirSync(ROOT, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^day\d+$/.test(e.name))
    .map((e) => Number(e.name.slice(3)))
    .filter((d) => d >= 1 && d <= MAX_DAY)
    .sort((a, b) => a - b);
}

export const hasInput = (day: number) => existsSync(path.join(dayDir(day), "input.txt"));

export function parseDay(value: string | undefined): number | null {
  if (value === undefined) return null;
  const day = Number(value);
  return Number.isInteger(day) && day >= 1 && day <= MAX_DAY ? day : null;
}

export type ScaffoldResult = { created: string[]; skipped: string[] };

/** Create dayNN/ with index.ts and an empty example.txt. Never overwrites. */
export function scaffoldDay(day: number): ScaffoldResult {
  const dir = dayDir(day);
  const result: ScaffoldResult = { created: [], skipped: [] };
  if (!existsSync(dir)) mkdirSync(dir);

  const files: [string, string][] = [
    ["index.ts", dayTemplate],
    ["example.txt", ""],
  ];
  for (const [name, content] of files) {
    const rel = path.join(dayDirName(day), name);
    if (existsSync(path.join(dir, name))) {
      result.skipped.push(rel);
    } else {
      writeFileSync(path.join(dir, name), content);
      result.created.push(rel);
    }
  }
  return result;
}

/** Download input.txt. Skips when it already exists unless force is set. */
export async function downloadInput(day: number, force = false): Promise<"downloaded" | "exists"> {
  const file = path.join(dayDir(day), "input.txt");
  if (existsSync(file) && !force) return "exists";
  const session = readSession();
  if (!session) throw new Error("No session cookie saved. Run `bun aoc session` to add one.");
  if (!existsSync(dayDir(day))) mkdirSync(dayDir(day));
  writeFileSync(file, await fetchInput(day, session));
  return "downloaded";
}
