# How BriefReady was tested

Two questions: does it find what the client said, and does it ever claim something the client did not say? We checked with 200 real requests in English and 50 messages in Hindi and Hinglish. Every request was labelled before BriefReady read it.

## Run it yourself

1. Download `upwork-jobs.csv` from [Kaggle](https://www.kaggle.com/datasets/asaniczka/upwork-job-postings-dataset-2024-50k-records) into this folder.
2. `cd eval && python reproduce.py upwork-jobs.csv` redraws the samples, prints the audit figures and writes `posts.json`. That file holds other people's posts, so it is not in the repo.
3. `npm run eval` scores the keyword rules on the first 100 requests. Add `--ai` for Gemini, `--second` or `--third` for the 50 newer requests in each, or `--limit 10` for a quick try.

## What is counted in the English requests

The labels cover five decisions: pages, functions, content, deadline and definition of done. The three samples hold 128, 81 and 79 phrases that settle one.

- **Found:** the app shows a point on that decision with the same words, as Confirmed or Unclear.
- **Wrongly Missing:** the app says nothing was said, but something was.
- **Wrongly Confirmed:** the app confirms something on a decision that the labels call open.

"Found" is strict. "Business Directory" does not count when the label is "Implement a directory for businesses", although both say the same thing.

## First runs with Gemini

Each sample was read once, through the live site, on 29 and 30 December 2026.

| Decision | First 100: stated | Found | Missing | Next 50: stated | Found | Missing | Newest 50: stated | Found | Missing |
|---|---|---|---|---|---|---|---|---|---|
| Pages | 27 | 85% | 11% | 20 | 90% | 5% | 16 | 88% | 6% |
| Functions | 43 | 72% | 5% | 33 | 73% | 0% | 33 | 88% | 6% |
| Content | 20 | 90% | 0% | 11 | 73% | 27% | 14 | 79% | 21% |
| Deadline | 20 | 100% | 0% | 9 | 89% | 11% | 5 | 100% | 0% |
| Definition of done | 18 | 67% | 17% | 8 | 63% | 25% | 11 | 27% | 55% |
| **All** | **128** | **81%** | **6%** | **81** | **78%** | **9%** | **79** | **78%** | **15%** |

Wrongly Confirmed: 24 of 372, 5 of 169 and 5 of 171. Points shown without the client's words: 0 of 664, 0 of 386 and 0 of 388.

**The newest 50 are the fairest test.** We labelled them after the Hindi, chat and reply features were built, and committed the labels first. Calls that timed out or hit the free limit were sent again: four in the second sample, two in the third.

**What the newest 50 showed.** Nine of the 12 wrongly Missing points were about content or the definition of done. Five of these nine came from clients with a finished design ("from Figma to Webflow"). The app asked them for the text and the finish line as if they had said nothing.

## After the fixes

| Sample | Found | Wrongly Missing | Wrongly Confirmed |
|---|---|---|---|
| First 100 | 81% → 89% | 6% → 2% | 6% → 5% |
| Next 50 | 78% → 90% | 9% → 1% | 3% → 1% |
| Newest 50 | 78% → 84% | 15% → 9% | 3% → 1% |
| **All 200** | **80% → 88%** | **9% → 4%** | **5% → 3%** |

The two older samples were read again by Gemini with today's prompt. For the newest 50 we used the answers from the first run. **We know all these requests now, so this table shows that the fixes work. It does not show how the app does on new requests.** For that, use the first runs.

What we fixed: finished designs, quotes in text that lost its line breaks, lists the AI joined from separate lines, quotes too short to settle anything ("product photos" from "I will send product photos"), hopes and empty phrases filed as functions ("attract customers", "clear navigation"), pages named by what they are for, and "I want to update it myself".

## The same answers without our check

What if Gemini's answers were shown as they are? The model, the prompt and the answers are the same for all 200 requests. "Alone" files each phrase where Gemini put it, and calls it Confirmed unless Gemini said that the client is unsure.

| Sample | Wrongly Confirmed: alone → with the check | Wrongly Missing | Found |
|---|---|---|---|
| First 100 | 56 → 19 of 372 | 17 → 3 of 128 | 102 → 114 |
| Next 50 | 11 → 2 of 169 | 11 → 1 of 81 | 65 → 73 |
| Newest 50 | 15 → 2 of 171 | 16 → 7 of 79 | 60 → 66 |
| **All 200** | **82 → 23 of 712** | **44 → 11 of 288** | **227 → 253** |

Alone, 10 of 1,315 phrases were not in the request word for word. The check shows 0 of 1,579. "With the check" is today's code, which knows these requests. On the first runs it wrongly confirmed 34 and wrongly called 27 Missing.

## Later messages

`later.json` holds 51 messages that a client could send after saying yes, for a bakery and a coaching centre, in English and Hinglish. We labelled what goes beyond the agreed brief, committed the labels, and then ran the check once. `npx tsx eval/later.ts` does the counting.

| First run | Bakery, 30 messages, rules only | Coaching, 21 messages, rules only | Both, with Gemini |
|---|---|---|---|
| Things beyond the brief | 22 | 14 | 36 |
| Named by the app | 16 | 10 | 36 |
| Handed to a person to read | 6 | 3 | 0 |
| Missed without a word | 0 | 1 | 0 |
| Messages that ask for nothing new | 10 | 7 | 17 |
| False alarms | 6 | 2 | 1 |

We fixed the rules after the first column and again after the second. Gemini read each message once after that, on 31 December 2026. With today's rules alone the result is 28 named, 8 handed over, 0 missed and 0 false alarms. We know these messages now, so others will do worse.

## Keyword rules only

This is what a user gets when the AI is down.

| Sample | Found, first run | Found, now | Wrongly Missing, first run | Wrongly Missing, now |
|---|---|---|---|---|
| First 100 | 65% | 70% | 24% | 18% |
| Next 50 | 64% | 75% | 20% | 10% |
| Newest 50 | 57% | 63% | 28% | 19% |

Points shown without the client's words: 0 every time.

## Hindi and Hinglish

`hindi.json` holds 50 messages with 213 facts. Each fact has the client's words and what they mean: a yes, a no or a maybe. We wrote and labelled them before BriefReady could read Hindi, used 20 to build it, and kept 30 aside. Those 30 were read once, through the live site, on 30 December 2026.

| 30 messages, 127 facts | Before | Now |
|---|---|---|
| Right: shown as the yes, no or maybe it is | 37 (29%) | 117 (92%) |
| Too careful: Unclear although it was clear, or not found | 88 | 10 |
| Wrong: a no shown as a yes, or the other way round | 2 | 0 |

Points shown without the client's words: 0 of 178. `hindi-score.mjs` does the counting. It is plain JavaScript, so it also runs in a browser console.

## What to keep in mind

- All labels were made with an AI assistant and checked by script for exact wording. No second person has checked them.
- The Hindi and the later messages were written with the assistant too. They are not from real clients, so real ones will score lower.
- The English posts are job ads from February 2024. The dataset lost its line breaks, so sentences are glued together ("SmallDuration: Under 1 month").
- Most of the wrongly Confirmed points are "responsive" and "SEO". The client did write them, but the labels do not count them as something the site must do.
- In the first sample we had fixed a few keyword rules before Gemini read it. After the first run of the rules we also corrected the scorer: "landing page" in the title and "landing page" in the text now count as the same words. All figures here use the corrected scorer.

## Files

| File | What it is |
|---|---|
| `audit_127_posts.csv`, `phrase_positions.csv` | First sample: 127 posts read, 100 used, and where each of the 128 phrases sits |
| `second_audit.csv`, `second_positions.csv` | Second sample: 59 posts read, 50 used |
| `third_audit.csv`, `third_positions.csv` | Third sample: 67 posts read, 50 used |
| `reproduce.py` | Redraws all three from the public dataset |
| `run.ts`, `score.ts` | Reads the posts, and scores the result |
| `later.json`, `later.ts` | The messages after the yes with their labels, and their scorer |
| `hindi.json`, `hindi-score.mjs` | The Hindi and Hinglish messages with their labels, and their scorer |
