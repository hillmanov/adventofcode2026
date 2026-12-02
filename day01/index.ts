import _ from 'lodash';
import { inputPath, readLines } from "../utils/io";

async function part1(): Promise<number> {
  const input = await getInput();
  const counts = _.countBy(input);
  const mostCommon = _.takeRight(_.orderBy(_.uniq(input), a => counts[a]), 3);
  return mostCommon.reduce((p, c) => p * c, 1);
}

async function part2(): Promise<number> {
  const input = await getInput();
  const counts = _.countBy(input);
  const mostCommon = _.take(_.orderBy(_.uniq(input), a => counts[a], 'asc'), 3);
  return mostCommon.reduce((p, c) => p * c, 1);
}

async function getInput(): Promise<number[]> {
  return _.map(await readLines(inputPath(import.meta.dir)), _.parseInt);
}

const part1Answer = 485695285;
const part2Answer = 104035328;

export {
  part1,
  part2,
  part1Answer,
  part2Answer,
}
