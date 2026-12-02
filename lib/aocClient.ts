import { existsSync, readFileSync, writeFileSync } from "fs";
import { SESSION_FILE, USER_AGENT, YEAR, puzzleUrl } from "./config";

export function readSession(): string | null {
  if (!existsSync(SESSION_FILE)) return null;
  const s = readFileSync(SESSION_FILE, "utf-8").trim();
  return s || null;
}

export function saveSession(session: string) {
  // Accept a pasted "session=abc..." as well as the bare value.
  const value = session.trim().replace(/^session=/, "").replace(/;.*$/, "");
  writeFileSync(SESSION_FILE, value + "\n", { mode: 0o600 });
}

async function get(url: string, session: string) {
  return fetch(url, {
    headers: { Cookie: `session=${session}`, "User-Agent": USER_AGENT },
    redirect: "manual",
  });
}

/** True if AoC accepts the cookie. Uses last year's day 1 input, which always exists. */
export async function checkSession(session: string): Promise<boolean> {
  const res = await get(`https://adventofcode.com/${YEAR - 1}/day/1/input`, session);
  return res.status === 200;
}

export class AocError extends Error {}

export async function fetchInput(day: number, session: string): Promise<string> {
  const res = await get(`${puzzleUrl(day)}/input`, session);
  if (res.status === 200) return res.text();
  const body = (await res.text()).trim();
  if (res.status === 400) throw new AocError("AoC rejected the session cookie. It has probably expired.");
  if (res.status === 404) throw new AocError(`Day ${day} is not unlocked yet.`);
  throw new AocError(`AoC returned ${res.status}: ${body.slice(0, 200)}`);
}
