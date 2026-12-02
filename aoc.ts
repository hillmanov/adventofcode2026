#!/usr/bin/env bun
/**
 * Advent of Code helper. Run `bun aoc` with no arguments for a menu,
 * or `bun aoc help` for the direct commands.
 */
import * as p from "@clack/prompts";
import { parseArgs } from "util";
import { $ } from "bun";
import path from "path";
import { watch as watch_ } from "fs";
import { MAX_DAY, ROOT, YEAR, dayDir, dayDirName, isUnlocked, latestUnlockedDay, puzzleUrl, unlockTime } from "./lib/config";
import { checkSession, readSession, saveSession, AocError } from "./lib/aocClient";
import { downloadInput, existingDays, hasInput, parseDay, scaffoldDay } from "./lib/days";
import { run, updateReadme, TIMING_STRATEGIES, type TimingStrategy } from "./lib/runner";

const HELP = `
Advent of Code ${YEAR}

  bun aoc                       Interactive menu (start here if unsure)

  bun aoc start [day]           Create dayNN/ and download its input
                                (day defaults to today's puzzle; waits for unlock if needed)
  bun aoc run <day> [part]      Run one day, or one part of it
  bun aoc run all               Run every day and update the README timings
  bun aoc watch <day> [part]    Re-run a day every time you save
  bun aoc input <day>           Re-download a day's input
  bun aoc open [day]            Open the puzzle page in the browser
  bun aoc session               Paste or check the session cookie

Run options:
  --example, -e                 Use dayNN/example.txt instead of input.txt
  --iterations, -n <count>      Run each part this many times. The first run is
                                shown as Cold; runs 2..n are combined into Warm
  --timing <min|max|average|median>   How to combine the warm runs (default: median)
`;

// ---------- shared actions ----------

function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}h ${m}m ${sec}s` : m ? `${m}m ${sec}s` : `${sec}s`;
}

/** The day you most likely want to work on next. */
function suggestedDay(): number {
  const unlocked = latestUnlockedDay();
  const started = new Set(existingDays());
  for (let d = 1; d <= unlocked; d++) if (!started.has(d)) return d;
  return Math.min(unlocked + 1, MAX_DAY);
}

async function waitForUnlock(day: number) {
  const s = p.spinner();
  s.start(`Waiting for day ${day} to unlock`);
  while (!isUnlocked(day)) {
    s.message(`Day ${day} unlocks in ${fmtDuration(unlockTime(day).getTime() - Date.now())}`);
    await Bun.sleep(1000);
  }
  // Give the AoC server a moment after midnight.
  await Bun.sleep(2000);
  s.stop(`Day ${day} is unlocked`);
}

async function ensureSession(interactive: boolean): Promise<boolean> {
  const session = readSession();
  if (session && (await checkSession(session))) return true;
  const why = session ? "The saved session cookie no longer works." : "No session cookie saved yet.";
  if (!interactive) {
    p.log.error(`${why} Run \`bun aoc session\` to add one.`);
    return false;
  }
  p.log.warn(why);
  return promptSession();
}

async function promptSession(): Promise<boolean> {
  p.note(
    [
      "1. Log in at https://adventofcode.com",
      "2. Open dev tools (F12) → Application/Storage → Cookies",
      "3. Copy the value of the cookie named `session`",
    ].join("\n"),
    "Getting your session cookie",
  );
  const value = await p.password({ message: "Paste the session cookie", mask: "•" });
  if (p.isCancel(value) || !value.trim()) return false;
  saveSession(value);
  const s = p.spinner();
  s.start("Checking it with adventofcode.com");
  const ok = await checkSession(readSession()!);
  if (ok) s.stop("Session saved and working");
  else s.error("Saved, but AoC didn't accept it. Double-check you copied the whole value.");
  return ok;
}

async function startDay(day: number, interactive: boolean) {
  const { created, skipped } = scaffoldDay(day);
  for (const f of created) p.log.success(`Created ${f}`);
  for (const f of skipped) p.log.info(`Kept existing ${f}`);

  if (hasInput(day)) {
    p.log.info(`${dayDirName(day)}/input.txt already downloaded`);
  } else {
    if (!isUnlocked(day)) {
      const wait = interactive
        ? await p.confirm({ message: `Day ${day} unlocks in ${fmtDuration(unlockTime(day).getTime() - Date.now())}. Wait for it?` })
        : true;
      if (p.isCancel(wait) || !wait) {
        p.log.info(`Skipped the input. Run \`bun aoc input ${day}\` once it unlocks.`);
        return;
      }
      await waitForUnlock(day);
    }
    if (!(await ensureSession(interactive))) return;
    await fetchInputFor(day, false);
  }
  p.log.info(`Puzzle: ${puzzleUrl(day)}`);
  p.log.info(`Code:   ${dayDirName(day)}/index.ts   Example input: ${dayDirName(day)}/example.txt`);
}

async function fetchInputFor(day: number, force: boolean) {
  const s = p.spinner();
  s.start(`Downloading day ${day} input`);
  try {
    const r = await downloadInput(day, force);
    s.stop(r === "exists" ? "Input already downloaded" : `Saved ${dayDirName(day)}/input.txt`);
  } catch (err) {
    s.error(err instanceof Error ? err.message : String(err));
    if (err instanceof AocError && /session/.test(err.message)) {
      p.log.info("Run `bun aoc session` to paste a new cookie.");
    }
  }
}

async function openPuzzle(day: number) {
  const url = puzzleUrl(day);
  try {
    await $`xdg-open ${url}`.quiet();
    p.log.success(`Opened ${url}`);
  } catch {
    p.log.info(url);
  }
}

/**
 * Re-run a day whenever anything in its folder (code, input.txt, example.txt)
 * or in utils/ changes. Each run is a fresh process so no module caching.
 */
async function watch(day: number, part: 1 | 2 | null, example: boolean) {
  const args = [import.meta.path, "run", String(day)];
  if (part) args.push(String(part));
  if (example) args.push("--example");

  let child: ReturnType<typeof Bun.spawn> | null = null;
  const rerun = () => {
    child?.kill();
    console.clear();
    console.log(`Watching ${dayDirName(day)}/ and utils/. Save to re-run, Ctrl+C to stop.\n`);
    child = Bun.spawn(["bun", ...args], { stdio: ["inherit", "inherit", "inherit"] });
  };

  let timer: Timer | undefined;
  const onChange = () => {
    clearTimeout(timer);
    timer = setTimeout(rerun, 100); // editors often write a file in several steps
  };
  const watchers = [watch_(dayDir(day), onChange), watch_(path.join(ROOT, "utils"), onChange)];

  rerun();
  await new Promise<void>((resolve) =>
    process.on("SIGINT", () => {
      child?.kill();
      watchers.forEach((w) => w.close());
      resolve();
    }),
  );
}

// ---------- interactive menu ----------

function cancelled<T>(v: T | symbol): v is symbol {
  if (p.isCancel(v)) {
    p.cancel("Bye!");
    process.exit(0);
  }
  return false;
}

async function pickDay(message: string, onlyExisting: boolean): Promise<number> {
  const days = onlyExisting ? existingDays() : Array.from({ length: MAX_DAY }, (_, i) => i + 1);
  const started = new Set(existingDays());
  const initial = onlyExisting ? days[days.length - 1] : suggestedDay();
  const day = await p.select({
    message,
    initialValue: initial,
    maxItems: 12,
    options: days.map((d) => ({
      value: d,
      label: `Day ${d}`,
      hint: [
        started.has(d) ? (hasInput(d) ? "started" : "started, no input") : "",
        !isUnlocked(d) ? `unlocks in ${fmtDuration(unlockTime(d).getTime() - Date.now())}` : "",
      ].filter(Boolean).join(", ") || undefined,
    })),
  });
  cancelled(day);
  return day as number;
}

async function pickPart(): Promise<1 | 2 | null> {
  const part = await p.select({
    message: "Which part?",
    options: [
      { value: 0, label: "Both" },
      { value: 1, label: "Part 1" },
      { value: 2, label: "Part 2" },
    ],
  });
  cancelled(part);
  return (part as number) === 0 ? null : (part as 1 | 2);
}

async function pickInput(): Promise<boolean> {
  const which = await p.select({
    message: "Which input?",
    options: [
      { value: false, label: "Real input", hint: "input.txt" },
      { value: true, label: "Example", hint: "example.txt" },
    ],
  });
  cancelled(which);
  return which as boolean;
}

async function interactive() {
  p.intro(`🎄 Advent of Code ${YEAR}`);
  const started = existingDays();
  const unlocked = latestUnlockedDay();
  if (unlocked === 0) {
    p.log.info(`Day 1 unlocks in ${fmtDuration(unlockTime(1).getTime() - Date.now())}.`);
  }

  const suggestion = suggestedDay();
  type Action = "start" | "run" | "watch" | "all" | "bench" | "input" | "open" | "session" | "help";
  const action = await p.select<Action>({
    message: "What do you want to do?",
    initialValue: started.includes(suggestion) || started.length === 0 ? (started.length ? "run" : "start") : "start",
    options: [
      { value: "start", label: "Start a day", hint: `folder + input, next up is day ${suggestion}` },
      ...(started.length
        ? [
            { value: "run" as const, label: "Run a day" },
            { value: "watch" as const, label: "Watch a day", hint: "re-runs on save" },
            { value: "all" as const, label: "Run everything", hint: "updates README timings" },
            { value: "bench" as const, label: "Benchmark a day", hint: "run many times" },
            { value: "input" as const, label: "Re-download an input" },
          ]
        : []),
      { value: "open", label: "Open a puzzle in the browser" },
      { value: "session", label: "Session cookie", hint: readSession() ? "saved" : "not set" },
      { value: "help", label: "Show the direct commands", hint: "to skip this menu next time" },
    ],
  });
  cancelled(action);

  switch (action) {
    case "start": {
      const day = await pickDay("Which day?", false);
      await startDay(day, true);
      const next = await p.confirm({ message: "Open the puzzle in the browser?" });
      if (!cancelled(next) && next) await openPuzzle(day);
      p.outro(`Next: \`bun aoc watch ${day}\` while you code`);
      return;
    }
    case "run": {
      const day = await pickDay("Which day?", true);
      const part = await pickPart();
      const example = await pickInput();
      p.outro(`Running day ${day}  (shortcut: bun aoc run ${day}${part ? ` ${part}` : ""}${example ? " -e" : ""})`);
      await run({ day, part, example });
      return;
    }
    case "watch": {
      const day = await pickDay("Which day?", true);
      const part = await pickPart();
      const example = await pickInput();
      p.outro(`shortcut: bun aoc watch ${day}${part ? ` ${part}` : ""}${example ? " -e" : ""}`);
      await watch(day, part, example);
      return;
    }
    case "all": {
      p.outro("Running every day (shortcut: bun aoc run all)");
      const { table } = await run({ live: true });
      if (!table) return console.log("No days started yet.");
      await updateReadme(table);
      console.log("README.md timings updated.");
      return;
    }
    case "bench": {
      const day = await pickDay("Which day?", true);
      const part = await pickPart();
      const n = await p.text({
        message: "How many iterations?",
        defaultValue: "10",
        placeholder: "10",
        validate: (v) => (!v || /^\d+$/.test(v) ? undefined : "Enter a whole number"),
      });
      cancelled(n);
      const timing = await p.select<TimingStrategy>({
        message: "Combine the warm runs how?",
        initialValue: "median",
        options: TIMING_STRATEGIES.map((t) => ({ value: t, label: t })),
      });
      cancelled(timing);
      const iterations = Number(n || 10);
      p.outro(`shortcut: bun aoc run ${day}${part ? ` ${part}` : ""} -n ${iterations} --timing ${String(timing)}`);
      await run({ day, part, iterations, timing: timing as TimingStrategy });
      return;
    }
    case "input": {
      const day = await pickDay("Which day?", true);
      if (!(await ensureSession(true))) return;
      await fetchInputFor(day, true);
      p.outro("Done");
      return;
    }
    case "open": {
      await openPuzzle(await pickDay("Which day?", false));
      p.outro("Done");
      return;
    }
    case "session": {
      const s = readSession();
      if (s) {
        const spin = p.spinner();
        spin.start("Checking the saved cookie");
        const ok = await checkSession(s);
        if (ok) spin.stop("The saved cookie works");
        else spin.error("The saved cookie no longer works");
        if (ok) {
          const replace = await p.confirm({ message: "Replace it anyway?", initialValue: false });
          if (cancelled(replace) || !replace) return p.outro("Done");
        }
      }
      await promptSession();
      p.outro("Done");
      return;
    }
    case "help":
      console.log(HELP);
      p.outro("Done");
      return;
  }
}

// ---------- direct commands ----------

function fail(msg: string): never {
  console.error(`${msg}\n${HELP}`);
  process.exit(1);
}

function requireDay(v: string | undefined, fallback?: number): number {
  if (v === undefined && fallback) return fallback;
  return parseDay(v) ?? fail(`Need a day number from 1 to ${MAX_DAY}${v ? `, got "${v}"` : ""}.`);
}

function parsePart(v: string | undefined): 1 | 2 | null {
  if (v === undefined) return null;
  if (v === "1" || v === "2") return Number(v) as 1 | 2;
  return fail(`Part must be 1 or 2, got "${v}".`);
}

async function main() {
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      example: { type: "boolean", short: "e" },
      iterations: { type: "string", short: "n" },
      timing: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
    allowPositionals: true,
    strict: false,
  });

  const [cmd, a, b] = positionals;
  if (values.help || cmd === "help") return console.log(HELP);
  if (!cmd) {
    if (!process.stdin.isTTY) return console.log(HELP);
    return interactive();
  }

  const timing = (values.timing as string | undefined) ?? "median";
  if (!TIMING_STRATEGIES.includes(timing as TimingStrategy)) fail(`Unknown timing "${timing}".`);
  const iterations = values.iterations ? Number(values.iterations) : 1;
  if (!Number.isInteger(iterations) || iterations < 1) fail("--iterations must be a positive whole number.");
  const example = Boolean(values.example);

  switch (cmd) {
    case "start":
    case "new":
      return startDay(requireDay(a, suggestedDay()), Boolean(process.stdin.isTTY));
    case "run":
      if (!a || a === "all") {
        const { table } = await run({ live: true, iterations, timing: timing as TimingStrategy, example });
        if (!table) return console.log("No days started yet. Try `bun aoc start`.");
        if (!example) {
          await updateReadme(table);
          console.log("README.md timings updated.");
        }
        return;
      }
      await run({ day: requireDay(a), part: parsePart(b), iterations, timing: timing as TimingStrategy, example });
      return;
    case "watch":
      await watch(requireDay(a), parsePart(b), example);
      return;
    case "input":
      return fetchInputFor(requireDay(a), true);
    case "open":
      return openPuzzle(requireDay(a, suggestedDay()));
    case "session":
      return promptSession().then(() => undefined);
    default:
      fail(`Unknown command "${cmd}".`);
  }
}

await main();
