# BriefReady

**Try it:** https://briefready-alpha-red.vercel.app (no login, seven examples ready to press)

Paste a client's message or a whole WhatsApp chat, or add a voice note or a screenshot, in English, Hindi or Hinglish. BriefReady shows what is **confirmed**, what is **unclear** and what is **missing**, each with the client's exact words. You get a draft brief to edit, a deliverables checklist, and the questions to send back.

It stays with the project, from the first message to the last yes:

- Your client **answers by tapping** on a link, in one of **eight languages**. For "modern" they point at a picture. The answers appear in your brief by themselves.
- Clear words can still be **two different jobs**. "Order online" can be a message to you, or a shop with a cart. The app says so, and offers the question.
- Every point can say when it is finished: "Order cakes online, **done when** a test order arrives".
- They **say yes on their own phone**, and you both keep the same dated copy.
- Every **later message is checked** against that brief. "But we agreed on that!" is looked up in the chat, with the day it was said. Extra work gets a price before it starts.
- When the work is done, they **check it point by point** and say the last yes.
- The whole project fits in **one file** that opens without internet, with the client's voice in it.

"Build a modern website quickly" confirms one thing: it is a website. BriefReady says so, instead of inventing the pages, the features and the date.

![The client's phone stands beside the brief. They tap the answers, say yes, ask for more, get a price, and check the finished work](docs/both.gif)

## Try this in three minutes

1. On a computer, press **See the whole way in a minute**. You play both sides: your client's phone on the left, your brief on the right.
2. Press **New message**, then **Voice note in Hinglish**. Press ▶ beside a point, and you hear the client say it.
3. Press **Ask what was said**, and type `Do they pay online?` You get their words and the time, or hear that nobody said it.
4. Open **How the AI was checked**, play the AI, and claim something the client never said.
5. Paste a message from a client of your own.

**Screenshot of a chat** puts a frame around the message that every point comes from.

On a phone, press **Bakery website**, **Send as a link** and **See what they see** to get the client's page.

No account is needed. Your projects stay in your browser.

## How it works

The AI only *suggests*: "this phrase is about the deadline". Plain code decides the label. No quote, no claim.

```mermaid
flowchart LR
  V[Voice note or picture] --> W[Two AI models read it,<br>each on its own]
  W -- the text, and where they differ --> B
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
  L -. "their words, locked<br>on the way back" .-> A
  K -- link --> M[The client says yes]
  M --> N[Later messages:<br>agreed, changed or new]
  N -- price --> M
  N --> O[The last yes:<br>every point checked]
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
| Did both models hear the same? | One hears "15 February" in a voice note, the other "50 February" | Unclear: listen at 0:07 |
| Can we read the language? | A line in Marathi or Tamil | Unclear: please check this one yourself |
| Did the AI skip something? | AI says nothing about pages, a keyword search finds "5 pages" | Unclear, never Missing |

A short answer is read with its question. "me" settles "Who gives the final yes?", and "yes" settles nothing when the question was "20k or 25k?".

**Voice notes and pictures.** A wrong word in the text would pass every other check, because then the quote is "in the message". So two models read each file on their own, and our code compares them word by word. A different number, date, "no" or "maybe" can never be Confirmed. You listen or look, and tap what is right. The file stays in your browser.

**Clear words, two jobs.** "Book a class online" is Confirmed, and it stays so. But it can be a form that sends you a request, or a calendar with your free times. The app knows five of these pairs: orders, bookings, payments, chats and tracking. It stays silent when the client has already said which one.

**Eight languages for the client.** They pick English, Hinglish, Hindi, Marathi, Bengali, Tamil, Telugu or Gujarati on their page. A tap travels as a number, so you read the same answer whatever they read. No AI translates anything while they answer. The six new languages were made with AI beforehand and are not yet checked by native speakers, and the page says so.

**The client's links** hold the questions, or the brief, behind the `#`. Browsers never send that part of an address to a server. So there is no account and no database. A tapped answer has one fixed meaning and needs no AI. Typed words go through the same ten checks.

**The way back.** The answers open in WhatsApp as a message, and they also come back by themselves. They are locked on the client's phone (AES-GCM) with a key that stands only in the link. Our server passes on something that it cannot read, and forgets it when it is picked up, or after 12 hours. You can switch this off, and then only WhatsApp is used.

**Done when.** 83% of the 250 real requests do not say when the work is finished. **Add the tests** gives each point a small one that anybody can try. They come from a fixed list, so no AI makes one up, and you can change every word. Where the list has nothing, the box stays empty. The client says yes to the points with their tests, and has them in hand for the last check.

**The client's yes** is a message with the agreed brief, a name, the date and a check code. The code is worked out from the words. Change one word, and it no longer fits. Anyone can check a copy at [/agree](https://briefready-alpha-red.vercel.app/agree). It is a record that both sides hold, not a legal signature.

**After the yes**, a message no longer changes the brief by itself. Each point is sorted into New, Changed, Not clear or In the brief, "same budget please" is pointed out, and a polite answer is ready to send. What the app cannot match is handed to you to read. With one more click, the client gets your price and new date for the extra work and says yes or no. Type the days and your day price, and both are worked out.

**"But we agreed on that!"** The app looks through the whole conversation. It shows who said it, when, and plays it if it was a voice note. It also tells you when your client is right, and when you promised it yourself. If nobody wrote it, it says so, and asks if it was on a call.

**Ask what was said.** "Who sends the photos?" gets the client's own words with the day and the time, or "Nobody has mentioned this yet". It never writes an answer of its own, and no AI is asked. Another number does not pass: ask for 40k when they said 30k, and it says that nothing says exactly this.

**The last yes.** The client gets your checklist when the work is done. They press "Not yet" where something is missing, and that stands at its point in your list. When everything works, their yes gets a date and a check code like the first one.

**Your projects.** Each one has its place in this browser, with a list of what happened when. **Save as one file** puts the brief, the conversation, the voice notes and the pictures into one web page. It opens without internet, and it checks by itself that no word of the agreed copy was changed. Add the file on another device, and you go on there.

**Compared with real clients.** Below the missing points you see how this message compares with 250 real requests. 84% of them give no clear date.

If the AI is off, slow, down or answers nonsense, keyword rules read the message alone and the page says so. If our server is down, they run in the browser. Voice notes and pictures need the AI.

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
| `npm run eval` | Scores the reader on 250 real client requests. See [eval/README.md](eval/README.md) |
| `npx tsx eval/media.ts voice` | Scores the 20 voice notes, with the answers of the live site. Also `pictures`. No key needed |
| `npx tsx eval/later.ts --ai` | Scores the check on later messages, with the answers Gemini gave. No key needed |
| `npx tsx eval/claims.ts -v` | Scores the look-up for "we agreed on that". No key needed |

## Results

**250 real requests in English** from Upwork, each labelled before BriefReady read it. These are first runs with Gemini, on the live site:

| Measure | Target | First 100 | Second 50 | Third 50 | Fourth 50 |
|---|---|---|---|---|---|
| Points shown without the client's words | 0 | **0** of 664 | **0** of 386 | **0** of 388 | **0** of 382 |
| Stated points found | 90% | 81% | 78% | 78% | 81% |
| Stated points wrongly called Missing | 5% or less | 6% | 9% | 15% | 9% |
| Open decisions wrongly confirmed | none set | 6% | 3% | 3% | 5% |

The first target is met. The other two are not. Without the AI, the keyword rules found 65% in the first 100 and 54% in the fourth 50.

**What the check adds.** The fourth 50 were new to our code. Here are the same Gemini answers, once shown as they are and once after our check:

| 50 posts our code had never seen | Gemini alone | With our check |
|---|---|---|
| Phrases shown that the client never wrote | 4 of 312 | **0** of 382 |
| Open decisions wrongly confirmed, of 181 | 16 (9%) | **9 (5%)** |
| Stated points wrongly called Missing, of 69 | 9 (13%) | **6 (9%)** |
| Stated points found, of 69 | 56 (81%) | 56 (81%) |

Today's version does better on all 250: 98 wrongly confirmed become 31, and 53 wrongly Missing become 14. It was fixed with these posts, so the table above is the fair one.

**20 voice notes and 20 pictures**, in English and Hinglish, with facts that we wrote down before anything read them. First runs on the live site:

| | Voice notes, 73 facts | Pictures, 77 facts |
|---|---|---|
| Read right: a yes, a no or a maybe | **68 (93%)** | **67 (87%)** |
| Too careful: Unclear although it was clear, or not found | 5 | 9 |
| Wrong | **0** | 1 |
| Usual time to read a file | 3.6 s | 4.6 s |

After the fixes we ran the voice notes once more on the live site: 72 of 73, nothing wrong. We know these files now, so the first runs are the fair figures. The voices are computer voices and the pictures are drawn by us. A real voice in a noisy shop will score lower.

**51 messages after the client's yes**, for two projects, written and labelled before the app read them. 36 things in them go beyond the agreed brief:

| | Keyword rules only | With Gemini |
|---|---|---|
| Named by the app | 26 | **36** |
| Handed to a person to read | 9 | 0 |
| Missed without a word | 1 | **0** |
| False alarms in 17 messages that ask for nothing new | 8 | **1** |

These are first runs too. The keyword part had been fixed with these messages before Gemini read them, so other messages will do a little worse. We also made the AI skip each request in turn, or say nothing at all. None is lost, and a test keeps it that way. Trying it by hand still showed a gap: after a yes to "pay when they collect it", a request for online payment was called agreed. That is fixed, and 36 pairs of an answer and a later message are tests now.

**30 messages in Hindi and Hinglish**, with 127 facts to read. We wrote and labelled them before the app could read Hindi, and ran them once on the live site:

| | Before | Now |
|---|---|---|
| Read right: a yes, a no or a maybe | 37 (29%) | **117 (92%)** |
| Too careful: Unclear although it was clear, or not found | 88 | 10 |
| Wrong: a no shown as a yes, or the other way round | 2 | **0** |

**40 messages in which a client claims something**, such as "you promised a WhatsApp button", in English, Hindi and Hinglish. We labelled them before the look-up read them. The first run named the right place in 30. In five of the ten misses the client was right, and the app showed the old message without saying so. After the fixes it is 39. With what Gemini answered on the live site it is 38. In none of the 40 does it say that something was written when it was not.

The Hindi, the later messages and the claims are our own, not from real clients, so real ones will score lower.

## What does not work yet

- Indirect wording in English job posts. About one stated point in five is not found in the same words, even with the AI on.
- Messages in other languages. A line in Marathi or Tamil is marked Unclear and never Confirmed. The client's page speaks these languages, but what they type there is shown as they wrote it, for you to check.
- The translations of the client's page were made with AI. A native speaker has not read them yet.
- "Two different jobs" knows five kinds of wishes. In the 250 English posts it spoke up in 9, so most messages do not get it.
- "Done when" knows 26 kinds of points. In the 250 English posts it has a test for 476 of 886 points. You write the others yourself.
- "Ask what was said" looks for words, not for meaning. It can miss a wish that was put in quite other words.
- Both sides on one screen need a wide screen. On a phone, the client's page opens in a new tab.
- "By Friday" stays Unclear. The link offers the days it can mean, and the client taps the right one.
- Vague words come from a list, so an unusual one can slip through.
- Real recordings. Loud places, several people at once and strong accents are not tested yet.
- Scanned PDFs. A picture of the page works.
- A project lives in one browser. To go on elsewhere, save it as one file and add it there. There is no shared account for a team.
- Answers come back by themselves only to the browser that made the link, and they wait 12 hours at most. The WhatsApp message has them for good.
- "We agreed on that" is looked up in what you pasted. A phone call leaves no trace there.
- The file with the whole project was tested in Chrome only. A phone's file preview may show it without the ▶ buttons.
- The numbers from 250 real requests come from English job posts of 2024. Indian clients on WhatsApp may forget other things.
- The client's yes is a name on a page. We do not check who wrote it. The last yes is the client's own check, and nobody looks at the website itself.
- The limit on AI calls per visitor is kept in memory on each server, so it is approximate.

## What comes next

1. **Check the finished website against the brief.** Paste its address, and every agreed point is looked up there. No tick without a proof that you can open.
2. **Listen during a call.** The 12 decisions are ticked while you talk, and before you hang up you see what is still open.
3. **Straight from WhatsApp.** BriefReady in the share list of an Android phone, for a voice note, a picture or a whole chat.

## Built with

| Part | Used |
|---|---|
| App | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Zod 4 |
| AI model | Google Gemini 3.5 Flash-Lite and 3.1 Flash-Lite through the Gemini API. For text, the second steps in when the first is slow. For voice notes and pictures, both read |
| PDF files | pdf.js (Apache 2.0), loaded only when a PDF is opened. PDF, Word and chat files are read in the browser and never uploaded |
| Tests | Vitest, Playwright, axe-core |
| Hosting | Vercel. Its cache holds the locked answers until they are picked up (`@vercel/functions`) |
| Fonts | Schibsted Grotesk and Source Serif 4 (SIL Open Font License) |
| Voices | Kokoro 82M (Apache 2.0) speaks the example and the 20 test notes. The app does not use it |
| Data | [Upwork job postings, 50k records](https://www.kaggle.com/datasets/asaniczka/upwork-job-postings-dataset-2024-50k-records) from Kaggle, for the audit and the test set only |

No template was used. The Hindi phrase book in `src/lib/hindi.ts` is our own.

## Team InnovAIT

Ritik Yadav (lead), Abhihar Singh Rathore, Dipankar Ghosh and Manish Bisla.

MIT licence.
