import _ from 'lodash';
import { inputPath, readContents } from "../utils/io";

const position: Record<string, number> = {
 'r':  0,
  'o': 1,
  'y': 2,
  'g': 3,
  'b': 4,
  'v': 5,
};

async function part1(): Promise<number> {
  const instructions = (await getInput()).split('');
  return getSteps(instructions);
}

async function part2(): Promise<number> {
  const optimalOrder = ['r', 'v', 'b', 'g', 'y', 'o'];
  const instructions = (await getInput()).split('');
  const sorted = _.orderBy(instructions, (i) => _.indexOf(optimalOrder, i));
  return getSteps(sorted);
}

function getSteps(instructions: string[]): number {
  let current = 'r';
  let steps = 0;

  instructions.forEach((i) => {
    const c = position[current];
    const n = position[i];
    let distance;

    if (n <= c) {
      distance = 6 - (c - n);
    } else {
      distance = n - c;
    }

    steps += distance;

    current = i;
  });
  return steps;
}

async function getInput(): Promise<string> {
  return readContents(inputPath(import.meta.dir))
}

const part1Answer = 3672;
const part2Answer = 5959;

export {
  part1,
  part2,
  part1Answer,
  part2Answer,
}
