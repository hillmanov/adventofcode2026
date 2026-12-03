import { inputPath, readLines } from "../utils/io";
import { walkGrid, type Point, valueAt, goAmount, DIRECTION } from '../utils/grid';

const useExample = false;

async function part1(): Promise<number> {
  const grid = await getInput();

  const treePoints: Point[] = [];
  const treePointsByRow: Record<number, Point[]> = {};

  walkGrid(grid, (v, p) => {
    if (v === '#') {
      treePoints.push(p);
      treePointsByRow[p.row] = [...(treePointsByRow[p.row] || []), p];
    }
  });

  let squares = 0;
  treePoints.forEach(cornerTL => {
    const rowTrees = treePointsByRow[cornerTL.row].filter(p => p.col > cornerTL.col);
    rowTrees.forEach(cornerTR => {
      const distance = cornerTR.col - cornerTL.col;
      const cornerBL = goAmount(cornerTL, DIRECTION.D, distance, 0);
      const cornerBR = goAmount(cornerTR, DIRECTION.D, distance, 0);
      if (valueAt(grid, cornerBL) === '#' && valueAt(grid, cornerBR) === '#') {
        squares++;
      }
    });
  });

  return squares;
}

async function part2(): Promise<number> {
const grid = await getInput();

  const treePoints: Point[] = [];

  walkGrid(grid, (v, p) => {
    if (v === '#') {
      treePoints.push(p);
    }
  });

  let squares = 0;
  treePoints.forEach(cornerTL => {
    const candidates = treePoints.filter(t => t.col > cornerTL.col && t.row >= cornerTL.row && (t.row - cornerTL.row <= cornerTL.col));
    for (const cornerTR of candidates) {
      const deltaRow = cornerTR.row - cornerTL.row;
      const deltaCol = cornerTR.col - cornerTL.col;

      const cornerBL = goAmount(cornerTL, DIRECTION.DL, deltaCol, deltaRow);
      const cornerBR = goAmount(cornerTR, DIRECTION.DL, deltaCol, deltaRow);

      if (valueAt(grid, cornerBL) === '#' && valueAt(grid, cornerBR) === '#') {
        squares++;
      }
    }
  });

  return squares;
}

async function getInput(): Promise<string[][]> {
  return (await readLines(inputPath(import.meta.dir, useExample))).map(line => line.split(''));
}

const part1Answer = 303;
const part2Answer = 1147;

export {
  part1,
  part2,
  part1Answer,
  part2Answer,
  useExample,
}
