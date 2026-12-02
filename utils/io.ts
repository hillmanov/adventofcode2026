import nodePath from "path";

/**
 * The input file for a day. Uses example.txt instead of input.txt when the
 * runner is in example mode (`bun aoc run 3 --example`).
 */
function inputPath(dayDir: string): string {
  return nodePath.join(dayDir, process.env.AOC_EXAMPLE ? "example.txt" : "input.txt");
}

async function readLines(path: string): Promise<string[]> {
  return (await readContents(path)).split("\n");
}

async function readContents(path: string): Promise<string> {
  const file = Bun.file(path);
  if (!(await file.exists())) {
    throw new Error(`missing ${nodePath.relative(process.cwd(), path)}`);
  }
  return (await file.text()).trim();
}

export {
  inputPath,
  readLines,
  readContents,
}
