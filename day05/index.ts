import { inputPath, readContents } from "../utils/io";
import { map, uniq, sum } from 'lodash';
import { permutationsUpToLength } from '../utils/iterate';

const useExample = false;

type Append = {
  id: string;
  number: number;
  run: (value: number) => number;
}

type Multiply = {
  id: string;
  number: number;
  run: (value: number) => number;
}

type Divide = {
  id: string; 
  number: number;
  run: (value: number) => number;
}

type Replace = {
  id: string;
  from: number;
  to: number;
  run: (value: number) => number;
}

type Oct = {
  id: string;
  run: (value: number) => number;
}

type Bksp = {
  id: string;
  run: (value: number) => number;
};

type Button = Append | Multiply | Divide | Replace | Oct | Bksp;

async function part1(): Promise<number> {
  const buttons = await getInput();
  const b = new Map<string, Button>();
  buttons.forEach(button => b.set(button.id, button));

  const ids = map(buttons, 'id');
  const perms = permutationsUpToLength(ids, 3);

  let results = [];
  for (const p of perms) {
    const presses = p.map(s => b.get(s));
    const result = run(presses);
    results.push(result);
  }

  return sum(uniq(results));
}

async function part2(): Promise<number> {
  const buttons = await getInput();

  let results = new Set<number>([0]);
  while(true) {
    let startSize = results.size;
    for (const button of buttons) {
      for (const r of results) {
        results.add(button.run(r));
      };
    }
    if (results.size === startSize) {
      break;
    }

  }
  return sum([...results]);
}


function run(presses: (Button | undefined)[]): number {
  let value = 0;
  for (const button of presses) { 
    value = button?.run(value) || 0;
  }
  return value;
}

async function getInput(): Promise<Button[]> {
  const contents = await readContents(inputPath(import.meta.dir, useExample));
  const buttons: Button[] = [];

  const matcher = /(\[(?<append>\d+)\])|(\[\*(?<multiply>\d+)\])|(\[\/(?<divide>\d+)\])|(\[(?<from>\d+)->(?<to>\d+)\])|(?<oct>\[oct\])|(?<bksp>\[bksp\])/
  for (const segment of contents.split(' ')) {
    const results = matcher.exec(segment);
    if (results?.groups?.append) {
      buttons.push({ 
        id: results.input, 
        number: parseInt(results.groups.append),
        run: function(value: number) { 
          if (value === 0) {
            return this.number;
          } else {
            const result = parseInt(`${value}${this.number}`); 
            if (result > 9999) {
              return value;
            }
            return result;
          }
        } 
      });
    } else if (results?.groups?.multiply) {
      buttons.push({ 
        id: results.input, 
        number: parseInt(results.groups.multiply) ,
        run: function(value: number) {
          const result = value * this.number;
          if (result > 9999) {
            return value;
          }
          return result;
        } 
      });
    } else if (results?.groups?.divide) {
      buttons.push({ 
        id: results.input,
        number: parseInt(results.groups.divide),
        run: function(value: number) {
          return Math.floor(value / this.number);
        } 
      });
    } else if (results?.groups?.from) {
      buttons.push({ 
        id: results.input,
        from: parseInt(results.groups.from),
        to: parseInt(results.groups.to),
        run: function(value: number) {
          const valueStr = `${value}`;
          const result = parseInt(valueStr.replaceAll(`${this.from}`, `${this.to}`));
          if (result > 9999) {
            return value;
          }
          return result; 
        } 
      });
    } else if (results?.groups?.oct) {
      buttons.push({
        id: results.input,
        run: function(value: number) {
          const result = parseInt(value.toString(8));
          if (result > 9999) {
            return value;
          }
          return result; 
        } 
      });
    } else if (results?.groups?.bksp) {
      buttons.push({
        id: results.input,
        run: function(value: number) {
          if (value > 0) {
            return Math.floor(value / 10); 
          } else {
            return 0; 
          }
        } 
      });
    } else {
      throw new Error(`Unknown button: ${segment}`);
    }
  }
  return buttons;
}

const part1Answer = 29224;
const part2Answer = 38184659;

export {
  part1,
  part2,
  part1Answer,
  part2Answer,
  useExample,
}
