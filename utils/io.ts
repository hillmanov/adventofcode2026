import nodePath from "path";

function inputPath(dayDir: string, useExample = false): string {
  const example = useExample || Boolean(process.env.AOC_EXAMPLE);
  return nodePath.join(dayDir, example ? "example.txt" : "input.txt");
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
