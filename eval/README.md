# Scoring BriefReady on real client requests

`npm run eval` reads 100 real website requests and compares the result with labels made by hand.

## Set up

1. Download `upwork-jobs.csv` from [Kaggle](https://www.kaggle.com/datasets/asaniczka/upwork-job-postings-dataset-2024-50k-records) into this folder.
2. `cd eval && python reproduce.py upwork-jobs.csv` redraws the sample, prints the audit figures and writes `posts.json`. That file holds other people's posts, so it is not in the repo.
3. `npm run eval` scores the keyword rules. `npm run eval -- --ai` scores Gemini with the quote check. Add `--limit 10` for a quick try.

## What is counted

The labels cover five decisions: pages, functions, content, deadline and definition of done. There are 128 phrases that settle one.

- **Found:** the app shows a point on that decision with the same words, as Confirmed or Unclear.
- **Wrongly Missing:** the app says nothing was said, but something was.
- **Wrongly Confirmed:** the app confirms something on a decision that the labels call open.

## Results: keyword rules only

| Decision | Stated | Found, first run | Wrongly Missing, first run | Found, now | Wrongly Missing, now |
|---|---|---|---|---|---|
| Pages | 27 | 78% | 15% | 78% | 15% |
| Functions | 43 | 65% | 16% | 65% | 16% |
| Content | 20 | 45% | 50% | 50% | 45% |
| Deadline | 20 | 70% | 20% | 70% | 20% |
| Definition of done | 18 | 61% | 33% | 72% | 17% |
| **All** | **128** | **65%** | **24%** | **67%** | **21%** |

Wrongly Confirmed: 34 of 372 on the first run, 33 now. Points shown without the client's words: 0 both times.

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
| `reproduce.py` | Redraws the sample from the public dataset |
| `run.ts` | The scorer |
