# BriefReady

**Try it:** https://briefready-alpha-red.vercel.app (no login, five examples ready to press)

Paste a client's message or a whole WhatsApp chat, in English, Hindi or Hinglish. BriefReady shows what is **confirmed**, what is **unclear** and what is **missing**, each with the client's exact words. It drafts a brief you can edit, a deliverables checklist, and the questions to send back.

It stays with the project after that. Your client answers by tapping on a link, and the brief updates itself. Once they say yes, every later message is checked for extra work.

"Build a modern website quickly" confirms one thing: it is a website. BriefReady says so, instead of inventing the pages, the features and the date.

![A message is reviewed, the client taps the answers on a phone, the brief updates, and a later message is found to ask for two things beyond the agreed brief](docs/round.gif)

## Try this in three minutes

1. Press **Bakery website**. Five questions are ready.
2. Press **Send as a link**, then **See what they see**. This is your client's page. Tap a few answers and press **Put these answers in my brief**.
3. In **Draft brief**, press **The client said yes**. Then press **Check a later message** and paste: `Looks great! Can we also add a login for regular customers? Same budget please.`
4. Open **Try to fool the check**, play the AI, and claim something the client never said.

For a chat, press **WhatsApp chat in Hinglish**. "haan" confirms the date and the price, because the app reads it together with the question before it.

No account is needed. Your draft stays in your browser.

## How it works

The AI only *suggests*: "this phrase is about the deadline". Plain code decides the label. No quote, no claim.

```mermaid
flowchart LR
  A[Message, chat or reply] --> B[Keep the client's lines,<br>hide phone numbers and emails]
  B --> C[Gemini suggests<br>decision + exact quote]
  B --> D[Keyword rules]
  C --> E{Quote check}
  D --> E
  E --> F[Confirmed]
  E --> G[Unclear]
  E --> H[Refused, never shown as fact]
  F & G --> I[Gap check on 12 decisions]
  I --> J[Missing]
  F & G & J --> K[Brief, checklist, questions]
  K -- link --> L[The client taps answers]
  L -. their words .-> A
  K --> M[The client says yes]
  M --> N[Later messages:<br>agreed, changed or new]
```

| Check | Example | Result |
|---|---|---|
| Are the words in the message? | AI quotes "budget is 20,000", the client never wrote it | Refused |
| Did the client write them? | AI quotes "9 pages" from your own line in the chat | Refused |
| Did the quote hide a "maybe"? | AI quotes "a blog" from "Maybe a blog later" | Unclear |
| Did the quote hide a "not"? | AI quotes "login" from "login nahi chahiye" (no login wanted) | Not needed |
| Do the words settle the decision? | "ASAP" as a deadline | Unclear: no date given |
| Was a number added? | AI reads "Five pages" as 8 | Unclear |
| Do both readers agree? | Our code reads a yes, the AI heard a doubt | Unclear |
| Can we read the language? | A line in Marathi or Tamil | Unclear: please check this one yourself |
| Did the AI skip something? | AI says nothing about pages, a keyword search finds "5 pages" | Unclear, never Missing |

A short answer is read with its question. "me" settles "Who gives the final yes?", and "yes" settles nothing when the question was "20k or 25k?".

**The client's link** holds the questions behind the `#`, a part of an address that browsers never send to a server. So there is no account and no database, and we store nothing. A ready answer has one fixed meaning and needs no AI. Typed words go through the same nine checks.

**After the yes**, a message no longer changes the brief by itself. Each point is sorted into New, Changed, Not clear or In the brief, "same budget please" is pointed out, and a polite answer is ready to send. What the app cannot match is handed to you to read, so extra work never passes without a word.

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
| `npm test` | Unit tests. In one of them an AI lies 4,000 times, and nothing it made up may appear |
| `npm run build && npm run e2e` | Browser tests on desktop and phone sizes, with the AI lying, silent, down and broken |
| `npm run eval` | Scores the reader on 200 real client requests. See [eval/README.md](eval/README.md) |
| `npx tsx eval/later.ts` | Scores the check on later messages |

## Results

**200 real requests in English** from Upwork, each labelled before BriefReady read it. These are first runs with Gemini, on the live site:

| Measure | Target | First 100 | Next 50 | Newest 50 |
|---|---|---|---|---|
| Points shown without the client's words | 0 | **0** of 664 | **0** of 386 | **0** of 388 |
| Stated points found | 90% | 81% | 78% | 78% |
| Stated points wrongly called Missing | 5% or less | 6% | 9% | 15% |
| Open decisions wrongly confirmed | none set | 6% | 3% | 3% |

The first target is met. The other two are not. Without the AI, the keyword rules found 65% in the first 100 and 57% in the newest 50.

**What the check adds.** The same 200 posts and the same Gemini answers, once shown as they are and once after our check:

| 200 posts | Gemini alone | With our check |
|---|---|---|
| Open decisions wrongly confirmed, of 712 | 82 (12%) | **23 (3%)** |
| Stated points wrongly called Missing, of 288 | 44 (15%) | **11 (4%)** |
| Stated points found, of 288 | 227 (79%) | **253 (88%)** |
| Points shown without the client's words | 10 of 1,315 | **0** of 1,579 |

The right column is today's version, after we fixed what these posts had shown. On the first runs, before those fixes, it was 34 wrongly confirmed and 27 wrongly Missing.

**51 messages after the client's yes**, for two projects, written and labelled before the app read them. 36 things in them go beyond the agreed brief:

| | Keyword rules only | With Gemini |
|---|---|---|
| Named by the app | 26 | **36** |
| Handed to a person to read | 9 | 0 |
| Missed without a word | 1 | **0** |
| False alarms in 17 messages that ask for nothing new | 8 | **1** |

These are first runs too. The keyword part had been fixed with these messages before Gemini read them, so other messages will do a little worse.

**30 messages in Hindi and Hinglish**, with 127 facts to read. We wrote and labelled them before the app could read Hindi, and ran them once on the live site:

| | Before | Now |
|---|---|---|
| Read right: a yes, a no or a maybe | 37 (29%) | **117 (92%)** |
| Too careful: Unclear although it was clear, or not found | 88 | 10 |
| Wrong: a no shown as a yes, or the other way round | 2 | **0** |

The Hindi and the later messages are our own, not from real clients, so real ones will score lower.

## What does not work yet

- Indirect wording in English job posts. About one stated point in five is not found in the same words, even with the AI on.
- Other languages. Marathi, Tamil and others are marked Unclear and never Confirmed.
- "By Friday" stays Unclear. The link offers the days it can mean, and the client taps the right one.
- Vague words come from a list, so an unusual one can slip through.
- Voice notes and pictures. A scanned PDF has no text to read.
- You mark the client's yes yourself. The client does not sign anything.
- The draft lives in one browser. The answers from the link have to come back to that browser.
- The limit on AI calls per visitor is kept in memory on each server, so it is approximate.

## Built with

| Part | Used |
|---|---|
| App | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Zod 4 |
| AI model | Google Gemini 3.5 Flash-Lite, with 3.1 Flash-Lite as the second runner, through the Gemini API |
| PDF files | pdf.js (Apache 2.0), loaded only when a PDF is opened. Files are read in the browser and never uploaded |
| Tests | Vitest, Playwright, axe-core |
| Hosting | Vercel |
| Fonts | Schibsted Grotesk and Source Serif 4 (SIL Open Font License) |
| Data | [Upwork job postings, 50k records](https://www.kaggle.com/datasets/asaniczka/upwork-job-postings-dataset-2024-50k-records) from Kaggle, for the audit and the test set only |

No template was used. The Hindi phrase book in `src/lib/hindi.ts` is our own.

## Team InnovAIT

Ritik Yadav (lead), Abhihar Singh Rathore, Dipankar Ghosh and Manish Bisla.

MIT licence.
