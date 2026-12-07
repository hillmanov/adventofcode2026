import { inputPath, readLines } from "../utils/io";

const useExample = false;

async function part1(): Promise<number> {
  const barcodes = await getInput();

  let steps = 0;
  barcodes.forEach(line => {
    const barcode = line.split('');
    let found = false;
    for (let modTest = 0; modTest < barcode.length; modTest++) {
      let minimalPattern = new Array(modTest).fill('?');
      for (let index = 0; index < barcode.length; index++) {
        const letter = barcode[index];
        if (letter !== '?') {
          minimalPattern[(index % modTest) || 0] = letter;
        }
      };
      if (fuzzyCompare(minimalPattern, barcode)) { 
        steps += (minimalPattern.length || 1);
        found = true;
        break;
      }
    }
    if (!found) {
      steps += barcode.length;
    }
  });

  return steps;
}

async function part2(): Promise<number> {
  const barcodes = await getInput();
  const barcode = barcodes.join('').split('');;

  let steps = 0;
  for (let modTest = 0; modTest < barcode.length; modTest++) {
    let minimalPattern = new Array(modTest).fill('?');
    for (let index = 0; index < barcode.length; index++) {
      const letter = barcode[index];
      if (letter !== '?') {
          minimalPattern[(index % modTest) || 0] = letter;
      }
    };
    if (fuzzyCompare(minimalPattern, barcode)) { 
      steps = minimalPattern.length || 1;
      break;
    }
  }
  return steps;
}

async function getInput(): Promise<string[]> {
  return (await readLines(inputPath(import.meta.dir, useExample)));
}


function fuzzyCompare(test: string[], pattern: string[]): boolean {
  for (let i = 0; i < pattern.length; i++) {
    if (test[i % test.length] !== pattern[i] && pattern[i] !== '?') {
      return false;
    }
  }
  return true;
}

const part1Answer = 8046;
const part2Answer = 1855;

export {
  part1,
  part2,
  part1Answer,
  part2Answer,
  useExample,
}
