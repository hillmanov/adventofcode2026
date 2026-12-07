import { inputPath, readLines } from "../utils/io";
import { map, uniq } from 'lodash';

const useExample = false;

async function part1(): Promise<number> {
  const grid = await getInput();
  const corners: number[] = [];

  for (const [light, connections] of grid.entries()) {
    if (connections.length === 2) {
      corners.push(light);
    }
  }

  const distancesFromCorners = []
  for (const corner of corners) {
    distancesFromCorners.push(distances(grid, corner));
  }

  for (const [light, ] of grid.entries()) {
    const distances = map(distancesFromCorners, (d) => d.get(light));
    const unique = uniq(distances);
    if (unique.length === 1) {
      return light;
    }
  }

  return 0;
}

async function part2(): Promise<number> {
  const input = await getInput();
  return 0;
}


function distances(graph: Map<number, number[]>, start: number): Map<number, number> {
  const distances = new Map<number, number>([[start, 0]]);
  const queue = [start];

  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    const nextDistance = distances.get(node)! + 1; 

    for (const next of graph.get(node) ?? []) {
      if (!distances.has(next)) {
        distances.set(next, nextDistance);
        queue.push(next);
      }
    }
  }
  return distances;
}

async function getInput(): Promise<Map<number, number[]>> {
  const grid = new Map<number, number[]>();

  const lines = await readLines(inputPath(import.meta.dir, useExample));
  const link = (a: number, b: number) => {
    if (!grid.has(a)) {
      grid.set(a, []);
    }
    grid.get(a)!.push(b);
  }
  for (const line of lines) {
    const lights = line.split(/-|,/g).map(n =>parseInt(n));
    const node = lights[0];
    for (const connection of lights.slice(1)) {
      link(node, connection);
      link(connection, node);
    }
  }
  return grid;
}

const part1Answer = 1352;
const part2Answer = null;

export {
  part1,
  part2,
  part1Answer,
  part2Answer,
  useExample,
}
