# How BriefReady was tested

Two questions: does it find what the client said, and does it ever claim something the client did not say? We checked with 250 real requests in English, 50 messages in Hindi and Hinglish, 20 voice notes, 20 pictures, 51 messages after the client's yes and 40 claims that something was agreed. Each one was labelled before BriefReady read it.

## Run it yourself

1. Download `upwork-jobs.csv` from [Kaggle](https://www.kaggle.com/datasets/asaniczka/upwork-job-postings-dataset-2024-50k-records) into this folder.
2. `cd eval && python reproduce.py upwork-jobs.csv` redraws the samples, prints the audit figures and writes `posts.json`. That file holds other people's posts, so it is not in the repo.
3. `npm run eval` scores the keyword rules on the first 100 requests. Add `--ai` for Gemini, `--second`, `--third` or `--fourth` for the 50 newer requests in each, or `--limit 10` for a quick try.

## What is counted in the English requests

The labels cover five decisions: pages, functions, content, deadline and definition of done. The four samples hold 128, 81, 79 and 69 phrases that settle one.

- **Found:** the app shows a point on that decision with the same words, as Confirmed or Unclear.
- **Wrongly Missing:** the app says nothing was said, but something was.
- **Wrongly Confirmed:** the app confirms something on a decision that the labels call open.

"Found" is strict. "Business Directory" does not count when the label is "Implement a directory for businesses", although both say the same thing.

## First runs with Gemini

Each sample was read once, through the live site, on 29, 30 and 31 December 2026.

| Found | First 100 | Second 50 | Third 50 | Fourth 50 |
|---|---|---|---|---|
| Pages | 23 of 27 | 18 of 20 | 14 of 16 | 15 of 16 |
| Functions | 31 of 43 | 24 of 33 | 29 of 33 | 20 of 24 |
| Content | 18 of 20 | 8 of 11 | 11 of 14 | 12 of 16 |
| Deadline | 20 of 20 | 8 of 9 | 5 of 5 | 7 of 7 |
| Definition of done | 12 of 18 | 5 of 8 | 3 of 11 | 2 of 6 |
| **All** | **104 of 128 (81%)** | **63 of 81 (78%)** | **62 of 79 (78%)** | **56 of 69 (81%)** |

| Wrongly called Missing | First 100 | Second 50 | Third 50 | Fourth 50 |
|---|---|---|---|---|
| Pages | 3 | 1 | 1 | 0 |
| Functions | 2 | 0 | 2 | 1 |
| Content | 0 | 3 | 3 | 2 |
| Deadline | 0 | 1 | 0 | 0 |
| Definition of done | 3 | 2 | 6 | 3 |
| **All** | **8 of 128 (6%)** | **7 of 81 (9%)** | **12 of 79 (15%)** | **6 of 69 (9%)** |

| | First 100 | Second 50 | Third 50 | Fourth 50 |
|---|---|---|---|---|
| Wrongly Confirmed | 24 of 372 (6%) | 5 of 169 (3%) | 5 of 171 (3%) | 9 of 181 (5%) |
| Points shown without the client's words | 0 of 664 | 0 of 386 | 0 of 388 | 0 of 382 |

**The fourth 50 are the fairest test of this version.** We labelled them after everything else was built, committed the labels, and then ran them. Calls that timed out or hit the free limit were sent again: four in the second sample, two in the third, one in the fourth.

**What the third 50 showed.** Nine of the 12 wrongly Missing points were about content or the definition of done. Five of these nine came from clients with a finished design ("from Figma to Webflow"). The app asked them for the text and the finish line as if they had said nothing.

**What the fourth 50 showed.** The finished designs are read now, except one ("have already been completed"). Three of the six wrongly Missing points are copies of another site ("clone it from another site"). The app asked these clients how they will know that it is finished.

## After the fixes

| Sample | Found | Wrongly Missing | Wrongly Confirmed |
|---|---|---|---|
| First 100 | 81% → 89% | 6% → 2% | 6% → 5% |
| Second 50 | 78% → 90% | 9% → 1% | 3% → 1% |
| Third 50 | 78% → 85% | 15% → 8% | 3% → 1% |
| Fourth 50 | 81% → 84% | 9% → 6% | 5% → 4% |
| **All 250** | **80% → 87%** | **9% → 4%** | **5% → 3%** |

The first two samples were read again by Gemini with today's prompt. For the other two we used the answers from the first run. **We know all these requests now, so this table shows that the fixes work. It does not show how the app does on new requests.** For that, use the first runs.

What we fixed: finished designs, copies of another site, quotes in text that lost its line breaks, lists the AI joined from separate lines, quotes too short to settle anything ("product photos" from "I will send product photos"), hopes and empty phrases filed as functions ("attract customers", "clear navigation"), pages named by what they are for, and "I want to update it myself".

## The same answers without our check

What if Gemini's answers were shown as they are? The model, the prompt and the answers are the same. "Alone" files each phrase where Gemini put it, and calls it Confirmed unless Gemini said that the client is unsure.

On the fourth 50, which our code had never seen, first run:

| | Gemini alone | With our check |
|---|---|---|
| Phrases that are not in the request, even with other capitals or punctuation | 4 of 312 | 0 of 382 |
| Wrongly Confirmed, of 181 | 16 | 9 |
| Wrongly Missing, of 69 | 9 | 6 |
| Found, of 69 | 56 | 56 |

On all samples, with today's code, which knows these requests:

| Sample | Wrongly Confirmed: alone → with the check | Wrongly Missing | Found |
|---|---|---|---|
| First 100 | 56 → 19 of 372 | 17 → 3 of 128 | 102 → 114 |
| Second 50 | 11 → 2 of 169 | 11 → 1 of 81 | 65 → 73 |
| Third 50 | 15 → 2 of 171 | 16 → 6 of 79 | 60 → 67 |
| Fourth 50 | 16 → 8 of 181 | 9 → 4 of 69 | 56 → 58 |
| **All 250** | **98 → 31 of 893** | **53 → 14 of 357** | **283 → 312** |

## Later messages

`later.json` holds 51 messages that a client could send after saying yes, for a bakery and a coaching centre, in English and Hinglish. We labelled what goes beyond the agreed brief, committed the labels, and then ran the check once. `npx tsx eval/later.ts --ai` does the counting with the answers Gemini gave, which are in `later-answers.json`.

| First run | Bakery, 30 messages, rules only | Coaching, 21 messages, rules only | Both, with Gemini |
|---|---|---|---|
| Things beyond the brief | 22 | 14 | 36 |
| Named by the app | 16 | 10 | 36 |
| Handed to a person to read | 6 | 3 | 0 |
| Missed without a word | 0 | 1 | 0 |
| Messages that ask for nothing new | 10 | 7 | 17 |
| False alarms | 6 | 2 | 1 |

We fixed the rules after the first column and again after the second. Gemini read each message once after that, on 31 December 2026. With today's rules alone the result is 28 named, 8 handed over, 0 missed and 0 false alarms. We know these messages now, so others will do worse.

**When the AI skips something.** We took Gemini's real answers and removed each of the 36 requests in turn. Four were lost without a word, because only the keyword rules had seen them and the app kept quiet about it. Now 26 are named, 10 are handed over and none is lost. The same holds when the AI says nothing at all. `tests/later.test.ts` checks both.

**What these messages did not show.** On the live site we tapped "pay when they collect it", said yes to the brief, and asked for online payment. The app called it agreed, because both speak of paying. A later "I will write it myself" after "you write the text" was not pointed out either. Both are fixed. 36 pairs of a tapped answer and a later message are tests now, 26 that go beyond the brief and 10 that do not. A plain "ok" even stopped the check. `tests/odd.test.ts` now sends 83 odd little messages through every step.

## "But we agreed on that!"

40 messages for three projects, in English, Hindi and Hinglish. In 32 of them the client says that something was agreed, promised or said before. Eight only sound like it, or ask for something new. We wrote down what is true before the look-up read them: it is in the agreed brief, they wrote it, we asked and they answered, the freelancer wrote it, or nobody did.

| | First run | Now |
|---|---|---|
| Right verdict and right place | **30 of 40** | 39 of 40 |
| Said that something was written when it was not | **0** | 0 |

The table is for the keyword rules alone: `npx tsx eval/claims.ts -v`. After the fixes we also let Gemini read the three projects and the 40 messages on the live site, once: `npx tsx eval/claims.ts --ai -v`. That gives 38 of 40, and again nothing was called written when it was not. In the two others the point also stands in the agreed brief, so the app says "they are right" and our label names only the message. In five of the ten misses the client was right, and the app showed the old message without saying so. Two were Hinglish claims with a small word that the phrase book did not know. One was "Remember to send me the invoice", which claims nothing. The one that is left is "You said Google Maps is free": our label says that the freelancer wrote it, and the app says "they are right", because it also stands in the agreed brief.

## Voice notes and pictures

`voice/` holds 20 voice notes and `pictures/` 20 pictures, in English and Hinglish: 16 chats in light and dark mode, 2 emails and 2 notes. `facts.json` in each folder says what is in them. We committed the files with their facts first, and ran them after that, once, on the live site, on 31 December 2026. The commits are in [pull request 14](https://github.com/Ritik650/briefready/pull/14). `answers.json` is what the site gave back, so `npx tsx eval/media.ts voice` and `npx tsx eval/media.ts pictures` count again without a key.

| First run | Voice notes | Pictures |
|---|---|---|
| Facts | 73 | 77 |
| Right: shown as the yes, no or maybe it is | 68 (93%) | 67 (87%) |
| Unclear although it was clear | 3 | 6 |
| Not found | 2 | 3 |
| Wrong | 0 | 1 |
| Time to read a file, middle and longest | 3.6 s, 9.9 s | 4.6 s, 22.7 s |

The wrong one: "modern" stood inside a confirmed phrase, "ek modern website". Now only "website" is confirmed. The two models disagreed once on a date in the voice notes, and that was a false alarm: "March 12" against "12 March". Both are fixed. With today's code the same answers give 70 of 73 and 72 of 77, and nothing wrong. We also changed how we ask the AI for a voice note, and ran all 20 once more on the live site that evening: 72 of 73, nothing wrong, and no disagreement between the two models (`answers-second-run.json`). We know these files now, so the first runs are the fair figures.

**What this test does not show.** The voices come from a computer (Kokoro, with a little noise added and saved the way WhatsApp saves a voice note). The pictures are drawn by our own script and do not copy the look of a real app. Real voices, loud places and photos of a screen are harder. One word in a picture was misread ("bhejegj" for "bhejegi"), and nothing warned about it, because the comparison lets one wrong letter pass as spelling. Two models can also make the same mistake. That is why each point has a play button or a frame on the picture.

## Keyword rules only

This is what a user gets when the AI is down.

| Sample | Found, first run | Found, now | Wrongly Missing, first run | Wrongly Missing, now |
|---|---|---|---|---|
| First 100 | 65% | 70% | 24% | 18% |
| Second 50 | 64% | 75% | 20% | 10% |
| Third 50 | 57% | 65% | 28% | 18% |
| Fourth 50 | 54% | 57% | 22% | 19% |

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
- The Hindi, the later messages, the voice notes and the pictures were written with the assistant too. They are not from real clients, so real ones will score lower.
- The English posts are job ads from February 2024. The dataset lost its line breaks, so sentences are glued together ("SmallDuration: Under 1 month").
- Most of the wrongly Confirmed points are "responsive" and "SEO". The client did write them, but the labels do not count them as something the site must do.
- In the first sample we had fixed a few keyword rules before Gemini read it. After the first run of the rules we also corrected the scorer: "landing page" in the title and "landing page" in the text now count as the same words. All figures here use the corrected scorer.

## Files

| File | What it is |
|---|---|
| `audit_127_posts.csv`, `phrase_positions.csv` | First sample: 127 posts read, 100 used, and where each of the 128 phrases sits |
| `second_audit.csv`, `second_positions.csv` | Second sample: 59 posts read, 50 used |
| `third_audit.csv`, `third_positions.csv` | Third sample: 67 posts read, 50 used |
| `fourth_audit.csv`, `fourth_positions.csv` | Fourth sample: 69 posts read, 50 used |
| `reproduce.py` | Redraws all four from the public dataset |
| `run.ts`, `score.ts` | Reads the posts, and scores the result |
| `later.json`, `later-answers.json`, `later.ts` | The messages after the yes with their labels, what Gemini said about them, and their scorer |
| `claims.json`, `claims-answers.json`, `claims.ts` | The claims with their labels, what Gemini said about them, and their scorer |
| `voice/`, `pictures/`, `media.ts` | The voice notes and pictures with their facts, what the live site made of them, and their scorer |
| `hindi.json`, `hindi-score.mjs` | The Hindi and Hinglish messages with their labels, and their scorer |
