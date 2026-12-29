import { EXAMPLES } from "@/lib/examples";
import type { Field, Point, Proposal, Review } from "@/lib/types";

export const [BAKERY, ONE_LINE, COACHING, LOGO] = EXAMPLES.map((e) => e.text);
export const ai = (...points: [Field, string, string?][]): { proposals: Proposal[] } => ({ proposals: points.map(([field, quote, value]) => ({ field, quote, value, by: "ai" as const })) });
export const find = (r: Review, field: Field, label?: Point["label"]) => r.points.filter((p) => p.field === field && (!label || p.label === label));
export const quotes = (r: Review, field: Field, label?: Point["label"]) => find(r, field, label).flatMap((p) => p.quotes);
