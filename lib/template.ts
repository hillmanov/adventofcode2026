export const dayTemplate = `import { inputPath, readContents, readLines } from "../utils/io";

async function part1(): Promise<number> {
  const input = await getInput();
  return 0;
}

async function part2(): Promise<number> {
  const input = await getInput();
  return 0;
}

async function getInput(): Promise<string[]> {
  return readLines(inputPath(import.meta.dir));
}

// Fill these in once accepted, so the runner can flag regressions.
const part1Answer = null;
const part2Answer = null;

export {
  part1,
  part2,
  part1Answer,
  part2Answer,
}
`;
