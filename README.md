# BriefReady

**Try it:** https://briefready-alpha-red.vercel.app (no login, five examples ready to press)

Paste a client's message or a whole WhatsApp chat, in English, Hindi or Hinglish. BriefReady shows what is **confirmed**, what is **unclear** and what is **missing**, each with the client's exact words. It drafts a brief you can edit, a deliverables checklist, and the questions to send back. When the client answers, paste the reply and the brief updates itself.

"Build a modern website quickly" confirms one thing: it is a website. BriefReady says so, instead of inventing the pages, the features and the date.

![After the client's reply: five open points are settled, one page is new, and the old words stay next to the new ones](docs/reply.png)

*A Hinglish chat and the client's reply. These are Gemini's real answers from the live site, after our checks.*

## Try this in two minutes

1. Press **WhatsApp chat in Hinglish**. "haan" confirms the date and the price, because the app reads it together with the question before it.
2. Press **Paste their reply** and paste this:
   ```
   1. Text bhi main hi likhungi
   2. Main aur mere husband
   3. Black and gold, simple
   4. College girls aur working women
   5. Aap decide karo
   Ek Offers page bhi add kar dena
   ```
3. Open **How the AI was checked**, play the AI, and claim something the client never said.
4. In **Draft brief**, press **Copy for the client**: one message with what you understood and what is still open.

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
  K -. the client answers .-> A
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

## Results

**200 real requests in English** from Upwork, each labelled before BriefReady read it. These are first runs with Gemini, on the live site:

| Measure | Target | First 100 | Next 50 | Newest 50 |
|---|---|---|---|---|
| Points shown without the client's words | 0 | **0** of 664 | **0** of 386 | **0** of 388 |
| Stated points found | 90% | 81% | 78% | 78% |
| Stated points wrongly called Missing | 5% or less | 6% | 9% | 15% |
| Open decisions wrongly confirmed | none set | 6% | 3% | 3% |

The first target is met. The other two are not. Without the AI, the keyword rules found 65% in the first 100 and 57% in the newest 50.

The newest 50 showed a gap: clients who send a finished Figma design. BriefReady asked them for the text and the finish line as if they had said nothing. Now it asks if the text is in the design, and if the result must match it. After this and other fixes, the same 200 requests give 88% found, 4% wrongly Missing and 3% wrongly confirmed. We know these requests now, so that shows the fixes work, not how the app does on new ones.

**30 messages in Hindi and Hinglish**, with 127 facts to read. We wrote and labelled them before the app could read Hindi, and ran them once on the live site:

| | Before | Now |
|---|---|---|
| Read right: a yes, a no or a maybe | 37 (29%) | **117 (92%)** |
| Too careful: Unclear although it was clear, or not found | 88 | 10 |
| Wrong: a no shown as a yes, or the other way round | 2 | **0** |

These messages are our own, not from real clients, so real ones will score lower.

## What does not work yet

- Indirect wording in English job posts. About one stated point in five is not found in the same words, even with the AI on.
- Other languages. Marathi, Tamil and others are marked Unclear and never Confirmed.
- "By Friday" is flagged as unclear. It is not turned into a date.
- Vague words come from a list, so an unusual one can slip through.
- Voice notes and pictures. Only text can be pasted.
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

No template was used. The Hindi phrase book in `src/lib/hindi.ts` is our own.

## Team InnovAIT

Ritik Yadav (lead), Abhihar Singh Rathore, Dipankar Ghosh and Manish Bisla.

MIT licence.
