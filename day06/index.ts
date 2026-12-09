import { inputPath, readLines } from "../utils/io";
import { map, uniq, times } from 'lodash';
import { manhattanDistance, encode as e } from "../utils/grid";
import type Point from '../utils/grid';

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
  const grid = await getInput();
  const corners: number[] = [];
  const lightOneReferencePoint = { col: 47, row: 30 };
  // const lightTwoReferencePoint = { col: 29, row: 59 };
  // const lightThreeReferencePoint = { col: 56, row: 35 };

  for (const [light, connections] of grid.entries()) {
    if (connections.length === 2) {
      corners.push(light);
    }
  }

  const lightCoords: Map<number, Point> = new Map();
  
  let cornerTL, cornerTR, cornerBR, cornerBL: number;

  // Worked out on paper.
  cornerTL = corners[3]; // Closest to id 1
  cornerTR = corners[2]; // Closest to id 3
  cornerBR = corners[0]; // What was left
  cornerBL = corners[1]; // Closest to id 2

  lightCoords.set(cornerTL, { col: 0, row: 0 });
  lightCoords.set(cornerTR, { col: 40, row: 0 });
  lightCoords.set(cornerBR, { col: 40, row: 40 });
  lightCoords.set(cornerBL, { col: 0, row: 40 });

  const distancesFromCorners = []
  for (const corner of [cornerTL, cornerTR, cornerBR, cornerBL]) {
    distancesFromCorners.push(distances(grid, corner));
  }

  const lightDistancesFromCorners = new Map<string, number>();
  for (const light of grid.keys()) {
    const distances = map(distancesFromCorners, (d) => d.get(light));
    const key = distances.join(",");
    lightDistancesFromCorners.set(key, light);
  }

  const cornerPoints = [lightCoords.get(cornerTL)!, lightCoords.get(cornerTR)!, lightCoords.get(cornerBR)!, lightCoords.get(cornerBL)!]; 

  const pointToLight = new Map<number, number>();
  let adjustment = {row: 0, col: 0};
  for (let row = 0; row <= 40; row++) {
    for (let col = 0; col <=40; col++) {
      const point = {row, col};
      const distances = map(cornerPoints, (cornerPoint) => manhattanDistance(point, cornerPoint));
      const key = distances.join(",");
      const light = lightDistancesFromCorners.get(key);
      if (light) {
        pointToLight.set(e({row: row, col:col}), light);
      }
      if (light === 1) {
        adjustment = {row : lightOneReferencePoint.row - row, col: lightOneReferencePoint.col - col};
      }
      if (light === 2026) {
       return `${col + adjustment.col},${row + adjustment.row}`;
      }
    }
  }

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
const part2Answer = "34,55";

export {
  part1,
  part2,
  part1Answer,
  part2Answer,
  useExample,
}
