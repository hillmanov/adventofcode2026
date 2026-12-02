// Old entry point, kept so `bun runner.ts [--day 3] [--part 1]` still works.
// Prefer `bun aoc run ...` (or just `bun aoc` for the menu).
import { parseArgs } from "util";
const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    day: { type: "string" },
    part: { type: "string" },
    iterations: { type: "string" },
    timing: { type: "string" },
    example: { type: "boolean" },
  },
});
const args = ["run", values.day ?? "all"];
if (values.day && values.part) args.push(values.part);
if (values.iterations) args.push("--iterations", values.iterations);
if (values.timing) args.push("--timing", values.timing);
if (values.example) args.push("--example");
Bun.argv.splice(2, Bun.argv.length, ...args);
await import("./aoc.ts");
