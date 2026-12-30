import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TABLES } from "./locales";

const screens = readdirSync("src", { recursive: true }).map(String).filter((f) => f.endsWith(".tsx") && !f.includes(".test."));

describe("translated screens", () => {
  it("never compares a stored value with a translated word", () => {
    const bad = screens.filter((f) => /[!=]== (t|tr|tx)\("/.test(readFileSync("src/" + f, "utf8")));
    expect(bad).toEqual([]);
  });
  it("keeps every {place} of the English sentence", () => {
    const places = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const table of Object.values(TABLES)) for (const [english, said] of Object.entries(table)) expect(places(said), english).toBe(places(english));
  });
});

it("has every piece of screen text in every language", () => {
  const used = new Set(screens.flatMap((f) => [...readFileSync("src/" + f, "utf8").matchAll(/\b(?:t|tr|tx)\(("(?:[^"\\]|\\.)*")/g)].map((m) => JSON.parse(m[1]!) as string)));
  for (const [id, table] of Object.entries(TABLES)) expect([...used].filter((s) => !(s in table)), id).toEqual([]);
});
