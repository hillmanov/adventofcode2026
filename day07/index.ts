import { inputPath, readLines } from "../utils/io";
import { DIRECTION, goAmount, encode, decode } from "../utils/grid"; 
import type { Point } from "../utils/grid";

const useExample = false;

async function part1(): Promise<string> {
  const rules = await getInput();

  let values = new Map<string, Point>();
  while(true) {
    for (const rule of rules) {
      if (rule.solved) continue;
      if (rule.type === "at") {
        values.set(rule.id, { row: rule.x, col: rule.y });
        rule.solved = true;
      } else if (rule.type === "from") {
        const from = values.get(rule.from);
        if (from !== undefined) {
          values.set(rule.id, {
            row: from.row + rule.x,
            col: from.col + rule.y
          });
          rule.solved = true;
        }
      } else if (rule.type === "between") {
        const from1 = values.get(rule.from1);
        const from2 = values.get(rule.from2);
        if (from1 !== undefined && from2 !== undefined) {
          const row = Math.floor((from1.row + from2.row) / 2);
          const col = Math.floor((from1.col + from2.col) / 2);
          values.set(rule.id, { row, col });
          rule.solved = true;
        }
      }

    }
    if (values.has('SHOVEL')) {
      return values.get('SHOVEL')!.row + "," + values.get('SHOVEL')!.col;
    }
  }
}

async function part2(): Promise<number> {
const rules = await getInput();

  let values = new Map<string, Point>();
  let prevSolved = null;
  let solved = 0;

  const variables = new Set<string>();
  for (const r of rules) {
    switch (r.type) {
      case "at":
        variables.add(r.id);
        break;
      case "from":
        variables.add(r.id);
        variables.add(r.from);
        break;
      case "between":
        variables.add(r.id);
        variables.add(r.from1);
        variables.add(r.from2);
        break;
    }
  }

  while(true) {
    solved = 0;
    for (const rule of rules) {
      if (rule.solved) continue;
      if (rule.type === "at") {
        values.set(rule.id, { row: rule.x, col: rule.y });
        variables.delete(rule.id);
        solved++;
      } else if (rule.type === "from") {
        const from = values.get(rule.from);
        if (from !== undefined) {
          values.set(rule.id, {
            row: from.row + rule.x,
            col: from.col + rule.y
          });
          rule.solved = true;
          solved++;
          variables.delete(rule.id);
        }
      } else if (rule.type === "between") {
        const from1 = values.get(rule.from1);
        const from2 = values.get(rule.from2);
        if (from1 !== undefined && from2 !== undefined) {
          const row = Math.floor((from1.row + from2.row) / 2);
          const col = Math.floor((from1.col + from2.col) / 2);
          values.set(rule.id, { row, col });
          rule.solved = true;
          solved++;
          variables.delete(rule.id);
        }
      }
    }

    if (prevSolved === solved) {
      console.log(`variables.size`, variables.size);
      break;
    }
      console.log(`variables.size`, variables.size);
      prevSolved = solved;
  }

  const points = new Set();

  for (const p of values.values()) {
    points.add(encode(p));
  }

  for (const p of values.values()) {
    let i = 0;
    while(true) {
      const [dUR, dDR, dDL, dUL] = [
        goAmount(p, DIRECTION.UR, i, i),
        goAmount(p, DIRECTION.DR, i, i),
        goAmount(p, DIRECTION.DL, i, i),
        goAmount(p, DIRECTION.UL, i, i)
      ];
      if (points.has(encode(dUR)) && points.has(encode(dDR)) && points.has(encode(dDL)) && points.has(encode(dUL))) {
        i+=3;
        continue
      } else {
        if (i >= 1) {
        }
        break;
      }
    }
  }

}

async function getInput(): Promise<any[]> {
  const lines = await readLines(inputPath(import.meta.dir, useExample));
  const isAtMatcher = /(?<id>\w+) is at (?<x>\d+),(?<y>\d+)/;
  const fromMatcher = /(?<id>\w+) is (?<x>[-\+\d]+),(?<y>[-\+\d]+) from (?<from>\w+)/;
  const isBetweenMatcher = /(?<id>\w+) is between (?<from1>\w+) and (?<from2>\w+)/;

  const rules = [];
  for (const line of lines) {
    if (isAtMatcher.test(line)) {
      const match = isAtMatcher.exec(line);
      rules.push({
        type: "at",
        id: match!.groups!.id,
        x: parseInt(match!.groups!.x),
        y: parseInt(match!.groups!.y),
      });
    } else if (fromMatcher.test(line)) {
      const match = fromMatcher.exec(line);
      rules.push({
        type: "from",
        id: match!.groups!.id,
        x: parseInt(match!.groups!.x),
        y: parseInt(match!.groups!.y),
        from: match!.groups!.from,
      });
    } else if (isBetweenMatcher.test(line)) {
      const match = isBetweenMatcher.exec(line);
      rules.push({
        type: "between",
        id: match!.groups!.id,
        from1: match!.groups!.from1,
        from2: match!.groups!.from2,
      });
    } else {
      console.log("No match:", line);
    }
  }

  return rules;
}

const part1Answer = '17193,13857';
const part2Answer = null;

export {
  part1,
  part2,
  part1Answer,
  part2Answer,
  useExample,
}
