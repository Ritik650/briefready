# How BriefReady is built

One Next.js app. No database, no login, no queue. The engine in `src/lib` is plain TypeScript with no server code, so the same file runs on the server, in the browser and in the tests.

## One message, start to finish

1. **Browser** posts the text to `/api/review`. The limit is 8,000 characters. Longer text is refused with the exact overshoot, never cut.
2. **`hideContacts`** masks phone numbers and emails with the same number of characters, so every position in the text stays true.
3. **`readWithGemini`** sends the masked text and a fixed JSON shape. Gemini returns a list of `{ field, quote, value }`. Zod checks the shape again.
4. **`check`** finds each quote in the original and decides the label. This is the core of the product. When a quote is too short to settle anything, it reads the sentence around it.
5. **`review`** moves words that the AI filed under the wrong decision. "WooCommerce" goes from functions to platform, "load fast" to the finish line.
6. **`propose`** runs keyword rules on every message, not only when the AI fails. What the AI missed comes back as Unclear, not Missing.
7. **`gaps`** walks through the 12 decisions. Any with no point becomes Missing.
8. **`askAll`** fills fixed question templates with the client's phrase and ranks them by what a wrong guess costs.
9. **Browser** turns the result into an editable brief, checklist and questions, and saves them in `localStorage`.

## Files

| File | Job |
|---|---|
| `src/lib/check.ts` | The quote check. Start here |
| `src/lib/review.ts` | Joins AI and rules, finds clashes and gaps |
| `src/lib/rules.ts` | The keyword reader |
| `src/lib/decisions.ts` | The 12 decisions, and when a phrase settles one |
| `src/lib/vague.ts` | Finds words that settle nothing: "modern", "fast", "ASAP", "attract customers" |
| `src/lib/words.ts` | The word lists: vague words, doubt, refusals |
| `src/lib/text.ts` | Finding quotes, clauses, hiding contacts |
| `src/lib/questions.ts` | Question templates and their order |
| `src/lib/brief.ts` | Brief, checklist, edit rule, copied text |
| `src/lib/gemini.ts` | The only file that talks to the AI |
| `src/app/api` | `review` does the work, `status` says which reader is on |
| `src/components` | The screens |

## Main decisions

**The AI never decides a label.** A model asked "is this confirmed?" will sometimes say yes to its own guess. Here it can only point at words, and code can check words.

**The AI's own wording is never shown.** The screen, the brief and the checklist use the client's phrase. A paraphrase cannot slip in, because there is no place for one.

**"Not" and "maybe" are read from the clause, not the quote.** AI quotes are often too short: "a blog" from "Maybe a blog later". The check reads up to seven words back and three forward, inside the same clause, and widens the quote when it finds one.

**What we cannot read, we do not confirm.** The first live test showed "login nahi chahiye" (no login wanted) as Confirmed, because the "not" check knows English only. Now any phrase with Hindi or other non-English words is Unclear, with a note to check it.

**Questions are templates.** They are predictable, quick, and cannot contain a guess. The price is less variety.

**Two Gemini models.** Google counts the free quota for each model on its own. When the first model is slow, down or out of quota, the second one gets the same message, and the first good answer wins. `GEMINI_MODEL` and `GEMINI_BACKUP_MODEL` change them.

**Rules and AI together.** Rules alone miss indirect wording. AI alone skips things and sometimes breaks. Together, a gap has to get past both.

**No database.** Client messages are private, and nothing in Round 2 needs one. The price is no sharing link and no sync between devices.

## When something fails

| What happens | What the user sees |
|---|---|
| No key or a wrong key | Keyword rules, with a notice |
| The quota of one Gemini model is used up | The other model reads the message. If both are used up, keyword rules with a notice |
| Gemini has not answered after 1.8 seconds | The other model starts too, and the first good answer wins |
| Gemini takes over 14 seconds, is down, or answers in the wrong shape three times | Keyword rules with a notice, and "Try the AI again" |
| The connection died without the browser knowing, as on weak mobile networks | The page sends a ping along with the message. No ping back in 1.5 seconds, and it asks again over a new connection |
| Our server does not answer in 8 seconds | The same rules run in the browser, with a notice |
| More than 60 AI reviews in 10 minutes from one visitor | Keyword rules, with a notice |
| Text over 8,000 characters | How many characters to trim |
| The message gives orders to the AI | It is read as ordinary text. Even if the AI obeys, the check still needs the client's words |
| The browser cannot save | A warning to copy the brief before closing |
| The browser blocks copying | The text opens in a box to copy by hand |

## Privacy and security

- The page says where the text goes before it is sent.
- Phone numbers and emails are masked before the AI call. Names and addresses are not.
- Messages are not stored or logged. Only the reason for an AI failure is logged.
- The four examples are our own text. Gemini reads each of them once a day and that answer is kept, so an example opens fast.
- Each answer carries a `server-timing` header with the AI's time, the model and the number of tries, so slow reviews can be traced without seeing the text.
- The key stays on the server and travels in a header, not in the address.
- On Gemini's free tier, Google may use the text to improve its products. The page says so, unless `GEMINI_PAID=true` is set for a paid key.

## Accessibility

Each label has a word, a sign and a colour. Highlights differ by underline as well as colour. Everything works by keyboard. axe-core reports no problems on any of the five screens, on desktop and phone sizes. We have not tested with a screen reader yet.
