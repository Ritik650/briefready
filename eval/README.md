# Scoring BriefReady on real client requests

`npm run eval` reads real website requests and compares the result with labels made before BriefReady read them. There are two samples: 100 requests from Round 1 and 50 newer ones.

## Set up

1. Download `upwork-jobs.csv` from [Kaggle](https://www.kaggle.com/datasets/asaniczka/upwork-job-postings-dataset-2024-50k-records) into this folder.
2. `cd eval && python reproduce.py upwork-jobs.csv` redraws the sample, prints the audit figures and writes `posts.json`. That file holds other people's posts, so it is not in the repo.
3. `npm run eval` scores the keyword rules. `npm run eval -- --ai` scores Gemini with the quote check. Add `--second` for the 50 newer requests, or `--limit 10` for a quick try.

## What is counted

The labels cover five decisions: pages, functions, content, deadline and definition of done. The first sample has 128 phrases that settle one, the second has 81.

- **Found:** the app shows a point on that decision with the same words, as Confirmed or Unclear.
- **Wrongly Missing:** the app says nothing was said, but something was.
- **Wrongly Confirmed:** the app confirms something on a decision that the labels call open.

## Results with Gemini

First runs, through the live site on 29 December 2026.

| Decision | Stated, first 100 | Found | Wrongly Missing | Stated, new 50 | Found | Wrongly Missing |
|---|---|---|---|---|---|---|
| Pages | 27 | 85% | 11% | 20 | 90% | 5% |
| Functions | 43 | 72% | 5% | 33 | 73% | 0% |
| Content | 20 | 90% | 0% | 11 | 73% | 27% |
| Deadline | 20 | 100% | 0% | 9 | 89% | 11% |
| Definition of done | 18 | 67% | 17% | 8 | 63% | 25% |
| **All** | **128** | **81%** | **6%** | **81** | **78%** | **9%** |

Wrongly Confirmed: 24 of 372 and 5 of 169. Points shown without the client's words: 0 of 664 and 0 of 386.

**The 50 new requests are the fairest test.** We had fixed a few keyword rules with the first 100 before Gemini read them. The 50 were labelled first, then read once. Four of them hit the free limit on requests per minute and were read a minute later.

**What we fixed afterwards.** Quotes in text that lost its line breaks, lists the AI joined from separate lines, quotes too short to settle anything ("product photos" from "I will send product photos"), and words filed under the wrong decision ("attract customers" as a function). With the same answers from Gemini, today's version finds 178 of 209 (85%), calls 10 Missing (5%) and wrongly confirms 17 of 541 (3%). We know these requests now, so this shows that the fixes work, not how good the app is on new ones.

"Found" is strict. "Business Directory" does not count when the label is "Implement a directory for businesses", although both say the same thing.

## Results: keyword rules only

| Decision | Stated | Found, first run | Wrongly Missing, first run | Found, now | Wrongly Missing, now |
|---|---|---|---|---|---|
| Pages | 27 | 78% | 15% | 81% | 11% |
| Functions | 43 | 65% | 16% | 63% | 19% |
| Content | 20 | 45% | 50% | 50% | 45% |
| Deadline | 20 | 70% | 20% | 70% | 20% |
| Definition of done | 18 | 61% | 33% | 83% | 6% |
| **All** | **128** | **65%** | **24%** | **69%** | **20%** |

Wrongly Confirmed: 34 of 372 on the first run, 33 now. On the 50 new requests the rules found 64% on their first run and wrongly called 20% Missing. Points shown without the client's words: 0 every time.

**Only the first run is a fair test.** The rules were tuned on other posts from the same dataset, then scored once on these 100. We then looked at the misses and fixed some, so the "now" columns are no longer unseen data. After the first run we also corrected the scorer: "landing page" in the title and "landing page" in the text now count as the same words. The first-run figures above use the corrected scorer.

## What to keep in mind

- The dataset lost its line breaks, so sentences are glued together ("SmallDuration: Under 1 month"). Keyword rules suffer from that more than they would on a pasted message.
- Most of the wrongly Confirmed points are "responsive" and "SEO". The client did write them, but the labels do not count them as something the site must do.
- The labels were made with an AI assistant and checked by script for exact wording. A second person has not checked them.
- The posts are English job ads from February 2024. Chat messages from clients in India will differ.

## Files

| File | What it is |
|---|---|
| `audit_127_posts.csv` | The 127 posts we went through: 100 used, 27 left out with the reason |
| `phrase_positions.csv` | Where each of the 128 phrases sits |
| `second_audit.csv`, `second_positions.csv` | The same for the 50 newer requests. 59 posts read, 9 left out |
| `reproduce.py` | Redraws both samples from the public dataset |
| `run.ts`, `score.ts` | Reads the posts, and scores the result |
