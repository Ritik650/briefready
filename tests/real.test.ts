import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { compared, comparedText, REAL } from "@/lib/real";
import { review } from "@/lib/review";
import { BAKERY, LOGO, ONE_LINE } from "./helpers";

const FILES = ["audit_127_posts", "second_audit", "third_audit", "fourth_audit"], NAMES = ["pages", "functions", "content", "deadline", "definition_of_done"];
/** The label files, read with a few lines, because a note can hold a comma. */
const cells = (line: string) => [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, ""));

describe("numbers from 250 real requests", () => {
  it("are what the label files say", () => {
    const settled = Object.fromEntries(NAMES.map((n) => [n, 0])), spread = [0, 0, 0, 0, 0, 0];
    let total = 0;
    for (const f of FILES) {
      const [head, ...rows] = fs.readFileSync(`eval/${f}.csv`, "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/), at = cells(head);
      for (const r of rows.map(cells).filter((r) => r[at.indexOf("used")] === "yes")) {
        const yes = NAMES.filter((n) => r[at.indexOf(n)] === "yes");
        yes.forEach((n) => settled[n]++); spread[yes.length]++; total++;
      }
    }
    const { definition_of_done: done, ...others } = settled;
    expect({ total, settled: { ...others, done }, spread }).toEqual(REAL);
  });
  it("compares a message with them", () => {
    const one = compared(review(ONE_LINE, null))!, bakery = compared(review(BAKERY, null))!;
    expect(one.settled).toBe(0);
    expect(comparedText(one)).toBe("None of the 5 points we count is settled here. 51 of 250 real requests start the same way.");
    expect(one.open.map((o) => [o.field, o.percent])).toEqual([["deadline", 84], ["done", 83], ["content", 76], ["pages", 68], ["functions", 47]]);
    expect(comparedText(bakery)).toBe("3 of the 5 points we count are settled here. 84% of real requests settle fewer.");
    expect(bakery.open.map((o) => o.field)).toEqual(["deadline", "done"]);
  });
  it("stays silent about logos and videos, which we did not count", () => expect(compared(review(LOGO, null))).toBeNull());
});
