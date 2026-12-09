import { inputPath, readContents, readLines } from "../utils/io";

const useExample = false;

async function part1(): Promise<string> {
  const input = await getInput();

  let expanded = input.seed;
  let n = 0;
  while(expanded.length < input.start + input.length) {
    expanded = expanded + expanded.substring(n, (n + n) + 1).split('').reverse().join('');
    n++;
  }

  return expanded.substring(input.start - 1, (input.start - 1) + input.length);
}

async function part2(): Promise<number> {
  const input = await getInput();
  return 0;
}

async function getInput(): Promise<{seed: string, start: number, length: number}> {
  const lines = await readLines(inputPath(import.meta.dir, useExample));
  return {
    seed: lines[0].split(" ")[1].trim(),
    start: parseInt(lines[1].split(" ")[2].trim()),
    length: parseInt(lines[2].split(" ")[2].trim())
  }
}
const part1Answer = "vhmwnmfnvhmfctvh";
const part2Answer = null;

export {
  part1,
  part2,
  part1Answer,
  part2Answer,
  useExample,
}
