import path from "path";

export const YEAR = 2026;
export const ROOT = path.resolve(import.meta.dir, "..");
export const SESSION_FILE = path.join(ROOT, ".session");
export const README = path.join(ROOT, "README.md");
export const MAX_DAY = 25;
// AoC asks automated tools to identify themselves. Kept generic on purpose.
export const USER_AGENT = "personal-aoc-scripts (bun)";

export const dayDirName = (day: number) => `day${String(day).padStart(2, "0")}`;
export const dayDir = (day: number) => path.join(ROOT, dayDirName(day));
export const puzzleUrl = (day: number) => `https://adventofcode.com/${YEAR}/day/${day}`;

/** Puzzles unlock at midnight US Eastern, which is 05:00 UTC in December. */
export const unlockTime = (day: number) => new Date(Date.UTC(YEAR, 11, day, 5));
export const isUnlocked = (day: number, now = new Date()) => now >= unlockTime(day);

/** Highest day unlocked so far, or 0 if the event has not started. */
export function latestUnlockedDay(now = new Date()): number {
  let day = 0;
  while (day < MAX_DAY && isUnlocked(day + 1, now)) day++;
  return day;
}
