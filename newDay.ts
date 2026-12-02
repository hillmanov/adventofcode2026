// Old entry point, kept so `bun newDay.ts 3` still works. Same as `bun aoc start 3`.
Bun.argv.splice(2, 0, "start");
await import("./aoc.ts");
