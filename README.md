# BriefReady

**Try it:** https://briefready-alpha-red.vercel.app (no login, four examples ready to press)

Paste a client's message. BriefReady shows what is **confirmed**, what is **unclear** and what is **missing**, each with the client's exact words. It then drafts a brief you can edit, a deliverables checklist, and the questions to send back.

"Build a modern website quickly" confirms one thing: it is a website. BriefReady says so, instead of inventing the pages, the features and the date.

![The review screen: the client's message with highlights on the left, confirmed and unclear points on the right](docs/review.png)

*Here a stand-in AI was told to lie. It dropped the client's "maybe" and "don't", and made up a budget. The code caught each one.*

## Use it

1. Paste a message, or pick one of the four examples, and press **Review message**.
2. Click any point to see where the client said it.
3. Edit the brief. Lines you write are marked "Added by you", so they never pass as the client's words.
4. Copy the questions, the checklist or the full brief.

No account is needed. Your draft stays in your browser.

## How it works

The AI only *suggests*: "this phrase is about the deadline". Plain code decides the label. No quote, no claim.

```mermaid
flowchart LR
  A[Client's message] --> B[Hide phone numbers<br>and emails]
  B --> C[Gemini suggests<br>decision + exact quote]
  A --> D[Keyword rules]
  C --> E{Quote check}
  D --> E
  E --> F[Confirmed]
  E --> G[Unclear]
  E --> H[Refused, never shown as fact]
  F & G --> I[Gap check on 12 decisions]
  I --> J[Missing]
  F & G & J --> K[Brief, checklist, questions]
```

| Check | Example | Result |
|---|---|---|
| Are the words in the message? | AI quotes "budget is 20,000", the client never wrote it | Refused |
| Did the quote hide a "maybe"? | AI quotes "a blog" from "Maybe a blog later" | Unclear |
| Did the quote hide a "not"? | AI quotes "need a login" from "We don't need a login" | Not needed |
| Do the words settle the decision? | "ASAP" as a deadline | Unclear: no date given |
| Was a number added? | AI reads "Five pages" as 8 | Unclear |
| Can we read the language? | "login nahi chahiye" (no login wanted) | Unclear: please check this one yourself |
| Did the AI skip something? | AI says nothing about pages, a keyword search finds "5 pages" | Unclear, never Missing |

If the AI is off, slow, down or answers nonsense, the same rules read the message alone and the page says so. If our server is down, they run in the browser.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it

Needs Node 22 or newer.

```bash
npm install
cp .env.example .env.local   # add a Gemini key, or leave it empty to use keyword rules only
npm run dev                  # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests. One of them feeds the check 4,000 answers from an AI that lies |
| `npm run build && npm run e2e` | Browser tests on desktop and phone sizes, with the AI lying, silent, down and broken |
| `npm run eval` | Scores the reader on 150 real client requests. See [eval/README.md](eval/README.md) |

## Results so far

Real requests from Upwork, labelled before BriefReady read them. These are first runs, on the live site when Gemini is on:

| Measure | Target | Keyword rules only, 100 requests | With Gemini, the same 100 | With Gemini, 50 new ones |
|---|---|---|---|---|
| Points shown without the client's words | 0 | **0** of 576 | **0** of 664 | **0** of 386 |
| Stated points found | 90% | 65% | 81% | 78% |
| Stated points wrongly called Missing | 5% or less | 24% | 6% | 9% |

The first target is met. The other two are not, even with the AI on. The 50 new requests are the fairest test, because we had fixed a few keyword rules with the first 100 before Gemini read them.

We then fixed what the misses showed. On the same answers from Gemini, today's version finds 85% of the stated points and calls 5% Missing. We know these requests now, so that is not a fair test.

A review took Gemini 2.7 seconds in the middle case and 7.5 seconds at most, over the 50.

## What does not work yet

- Indirect wording. About one stated point in five is not found in the same words, even with the AI on.
- Hindi and Hindi-English messages. The "maybe" and "not" checks know English only, so points in another language are marked Unclear and never Confirmed.
- Chat threads. It reads one message, and cannot tell who said what.
- "By Friday" is flagged as unclear. It is not turned into a date.
- Vague words come from a list, so an unusual one can slip through.
- The limit on AI calls per visitor is kept in memory on each server, so it is approximate.
- The draft lives in one browser. There is no sharing link.

## Built with

| Part | Used |
|---|---|
| App | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Zod 4 |
| AI model | Google Gemini 3.5 Flash-Lite, with 3.1 Flash-Lite as the second runner, through the Gemini API |
| Tests | Vitest, Playwright, axe-core |
| Hosting | Vercel |
| Fonts | Schibsted Grotesk and Source Serif 4 (SIL Open Font License) |
| Data | [Upwork job postings, 50k records](https://www.kaggle.com/datasets/asaniczka/upwork-job-postings-dataset-2024-50k-records) from Kaggle, for the audit and the test set only |

No template was used.

## Team InnovAIT

Ritik Yadav (lead), Abhihar Singh Rathore, Dipankar Ghosh and Manish Bisla.

MIT licence.
