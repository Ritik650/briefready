# How BriefReady is built

One Next.js app. No database, no login, no queue. The engine in `src/lib` is plain TypeScript with no server code, so the same file runs on the server, in the browser and in the tests.

## One message, start to finish

1. **Browser** posts the text to `/api/review`. The limit is 8,000 characters. Longer text is refused with the exact overshoot, never cut.
2. **`readChat`** looks for a chat: WhatsApp on Android, iPhone and the web, Telegram, or "Name: text" on every line. The user confirms who the client is. All other lines are blanked with spaces, so every position in the text stays true.
3. **`hideContacts`** masks phone numbers and emails with the same number of characters, for the same reason.
4. **`readWithGemini`** sends the masked text and a fixed JSON shape. Gemini returns a list of `{ field, quote, value, stance }`. Zod checks the shape again.
5. **`check`** finds each quote in the original and decides the label. This is the core of the product. When a quote is too short to settle anything, it reads the sentence around it. Hindi goes through the phrase book first.
6. **`review`** moves words that the AI filed under the wrong decision. "WooCommerce" goes from functions to platform, "load fast" to the finish line. It splits a list where the doubt begins: in "gallery, contact form, and maybe a blog" only the blog is Unclear. And it sees when the client takes something back: after "We need a login. … Actually no login", the last words count.
7. **`propose`** runs keyword rules on every message, not only when the AI fails. What the AI missed comes back as Unclear, not Missing.
8. **`complete`** walks through the 12 decisions. Any with no point becomes Missing. Then `askAll` fills fixed question templates with the client's phrase and ranks them by what a wrong guess costs.
9. **Browser** turns the result into an editable brief, checklist and questions, and saves them in `localStorage`.

## A voice note or a picture

1. **Browser** makes a picture smaller if it needs to, and posts the file to `/api/open`. The limit is 3 MB, and 3 minutes for a recording made on the page.
2. **`readTwice`** sends the file to two Gemini models at the same time. Each one writes down what it hears or sees, on its own: the sentences with their second, or the messages with their side, name, time and place in the picture.
3. **`doubts`** lines up both texts word by word. Spelling does not count, because nobody spells Hinglish the same way. "25 hazaar", "25k" and "25,000" are the same, and so are "12 March" and "March 12th". A different number, date, "no", "maybe" or "later" is a doubt, and so is a long stretch that only one of them has.
4. **`layOutMedia`** makes a normal message or chat out of it. From here on it goes the way of every other message.
5. **`unsettle`** runs after the quote check. A point with a doubt inside becomes Unclear: "Heard in two ways: “15 February” and “50 February”. Listen at 0:07". The user listens or looks, and taps what is right.

The file itself stays in the browser (IndexedDB). It is there so that a point can play the second where it was said, or put a frame around the message on the picture.

If only one model can read the file, there is nothing to compare, and the page says so.

## The reply

A reply can be typed or tapped. The browser sends a typed reply to the same route, with the questions that were asked. `followUp` then runs in the browser:

1. **`splitAnswers`** matches answers with questions: by number, by the copied question, or line by line.
2. **`answerPoint`** reads each answer together with its question. "me" is a full answer to "Who will write the text?", "ok" is none. Words that clearly speak of another question go there, because people skip a number.
3. Everything else in the reply is read like a first message.
4. **`settle`** puts each new point into the brief. The newest words win, and the old ones stay visible beside them. The user's own edits, ticks and added lines are kept. One Undo brings the old brief back.

A chat uses the same `answerPoint` for "How many pages?" and "5". A "yes" confirms the freelancer's words, and the screen shows both sides.

## The client's link

1. **`makeLink`** takes the ticked questions. Each of our own questions knows its kind, such as "date" or "who writes the text", and `options.ts` holds the ready answers for each kind. A question that you edited gets an empty box, because our answers may not fit it.
2. **`sheetUrl`** packs the questions behind the `#` of the address. Our own sentences become one sign each, so five questions fit in about 300 characters.
3. **`AnswerPage`** unpacks them on the client's phone. "By Friday" comes with the days it can mean, worked out in `when.ts`.
4. The answers go back as a WhatsApp message that a person can read. A link in it holds the number of each tapped answer. Opening it, or pasting the whole message, does the same thing.
   For "modern" and other words that look different in every head, the page shows six small websites (`StylePicture.tsx`), and the client points at one.
5. **`tapPoints`** gives each tapped answer its one meaning. Only typed words are read by the AI and the rules. The questions in the text are blanked, so our own words never count as the client's.

### In the client's language

`tongue-table.ts` holds every sentence, question, ready answer, title and test of the client's pages in six more languages. It is only loaded when somebody picks one of them. `tongue.ts` finds our own sentence again, whether the link started in English or in Hinglish, and gives it in the picked language. Words that a person wrote are never translated.

A ready answer travels as its number, so the freelancer gets the same answer as before, in the words of the link. The letter also says which language the page was in, and the history of the project shows it. The table was made with AI, and tests check what a machine can check: nothing is missing, every line is in its own script, and every gap for a name or a number is there. If the sentences are good, only a native speaker can say.

### The same answers, by themselves

1. A link also carries a random key (`newKey`), behind the `#` like everything else.
2. **`post`** locks the answers on the client's phone with that key (AES-GCM, from the browser itself) and hands them to `/api/letter`. The name of the letter box is a SHA-256 of the key, so the server cannot work out the key from it.
3. The route keeps the letter in the host's cache, reads it back before it says "sent", and forgets it when it is picked up, or after 12 hours. It takes only text in the locked form, at most 16 KB each, and 30 letters per visitor in 10 minutes.
4. **`listen`** looks into the letter boxes while the app is open: every 4 seconds at first, then every 20, never while the page is hidden, and at once when you come back to it. One request covers up to 12 links.
5. **`Arrived`** says what came. Nothing changes until you open it. Then it takes the same way as the link in the WhatsApp message.

If any of this fails, the client's page says so, and WhatsApp is still there.

The brief remembers its links, so answers find their questions even when the questions have changed since. A client can open the link again: the same answer changes nothing, and a new one takes the place of the old one. After the client's yes, answers from the link are compared with the brief first, like any other message.

## The client's yes

1. **`makePact`** takes the brief as it stands: what will be made, the client's own words, what is not included, what the user added, and what is still open. It goes into a link, behind the `#`, like the questions.
2. **`AgreePage`** shows it on the client's phone. They can change a line, add what is missing, or say yes with their name.
3. Changes come back as answers and go through the same checks as typed words.
4. A yes comes back as a message with the whole agreed text, the name, the date and a check code. The code is the first 60 bits of a SHA-256 of the words. `takeYes` works it out again from the brief that the user sent. If one word differs, the yes does not count.
5. Both sides keep that message in their chat. `/agree` without a link checks any copy against its code, in the browser.

The code shows that a copy was changed. It does not prove who said yes, and it is not a legal signature.

**Done when.** `finish.ts` holds 26 small tests, such as "a test order arrives" for "order online". It picks one by the words of the point. No AI is asked, and a point that fits none of them gets no test. The user can change the words. A test is a part of the agreed text, so it is covered by the check code. A brief without tests reads exactly as before, so an old yes still fits.

**The last yes.** `makeFinal` sends the checklist when the work is done. "Not yet" with a few words opens that point again, and everything else is ticked. A yes without any "Not yet" gets a date and a code, worked out from the list. `takeCheck` compares it with the list that was sent, like `takeYes` does.

Extra work goes the same way. `makeExtra` puts the new points, a price and a new date on the client's page. Only their yes brings it into the brief. If the brief changed in the meantime, the answer is not used, and the page says why.

## Both sides on one screen

`Phone.tsx` shows the client's real page in a frame beside the brief. It is the same page that a client opens, with the same link. Inside the frame, "Send" does not open WhatsApp and does not use the server. It puts the answer into the letter box of this browser, and the brief picks it up. `tour.ts` looks at the brief and says what comes next, so there is no script that could run out of step. Only our own site may show these pages in a frame (`frame-ancestors 'self'`).

## Clear words, two jobs

`twoways.ts` looks at the confirmed wishes only. It knows five pairs of a small and a big job behind the same words, and the words that settle which one it is. It changes no label. It offers a question with two ready answers, or points at the question that asks for it already. The first run over the 250 labelled posts showed three chats that were none ("AI chat", "we chat to discuss"), a booking site that existed already, and a wish for "more bookings". These are excluded now, and 9 posts are left.

## Asking the conversation

`asked.ts` answers "Who sends the photos?" without the AI. It takes the question apart: which of the 12 decisions it is about, which other words are in it, and if there is a number. Then it shows the points of the brief and the places in the conversation, with who wrote them and when. "Live by 25 January, ok?" comes with the "haan" that followed. When a decision is missing, it says that nobody has mentioned it. When a number differs, it says that nothing says exactly this.

## After the client's yes

The user can also mark the yes with "The client said yes", when it came by phone. Either way the exact text of the brief and the date are kept. Edit a line, and the page says that the yes no longer covers it.

From then on `checkLater` runs a message through the same steps as a reply, but only shows the result. `settle` knows if a point is new, changes something or repeats it: "live by 15 Feb" repeats "15 February 2027", and "customers can order cakes online" repeats "customers should be able to order cakes online". `later.ts` sorts the points, looks for "same price", lists every part of the message that matched nothing, and writes the answer.

Two readers look at every message, and they may disagree. When the keyword rules see a request that the AI did not list, it is shown as Not clear. The app never drops it.

### "But we agreed on that!"

`claim.ts` works without the AI. It knows the usual ways to say it, such as "as I told you", "you promised", "pehle hi bola tha" and "baat hui thi". It takes these words away, and looks for what is left in every earlier message, in both languages: Hindi goes through the phrase book first, and "blog" also finds "articles". Numbers, dates and prices are compared by their value. Then it gives one of five answers:

| What it finds | What it says |
|---|---|
| All of it in a confirmed point of the agreed brief | They are right |
| The client's own earlier words | They did say this before, with the day, and whether the brief has it |
| Your question and their answer | You asked them about this, and they answered: "abhi nahi, shayad baad me" |
| Your own words | You wrote this yourself, so they have a point |
| Nothing | None of the earlier messages says this. Was it on a call? |

When only a part of the words is there, it shows the closest place and says that it is only the closest. "Show it" marks the words in the conversation, and a voice note plays from that second.

## Projects

- **`shelf.ts`** gives every project its own place in `localStorage`. The open one stays where it always was, and the others wait. An answer that arrives for a project that is not open opens that project.
- **`history.ts`** compares the brief before and after each step, and writes down what happened. Nobody has to keep a log.
- **`project.ts`** writes one web page with the brief, the words, the sound and the pictures inside. It also holds the project itself, so BriefReady can open it again. A checksum stands beside it. If the file was changed, it is not opened. Everything in it is escaped, so no client can put code into it.
- **`price.ts`** works out a price from days of work and the price of one day, and moves the agreed date by those days.
- **`real.ts`** holds five counts from the 250 labelled requests. A test counts them again from the label files.

## Files

| File | Job |
|---|---|
| `src/lib/check.ts` | The quote check. Start here |
| `src/lib/review.ts` | Joins AI and rules, finds clashes and gaps |
| `src/lib/hindi.ts` | The phrase book: Hindi and Hinglish to rough English, with positions mapped back |
| `src/lib/chat.ts` | Finds the messages and the people in a pasted chat |
| `src/lib/answers.ts` | Reads a short answer together with its question |
| `src/lib/reply.ts` | Brings a reply or a chat into the review |
| `src/lib/options.ts` | The ready answers for each kind of question |
| `src/lib/link.ts` | Packs questions and answers into links, and reads them back |
| `src/lib/twice.ts` | Compares what two models heard or read |
| `src/lib/media.ts` | Turns a voice note or a picture into a message, and knows the second and the place of every quote |
| `src/lib/store.ts` | Keeps the files in the browser |
| `src/lib/agree.ts`, `code.ts` | The client's yes, the price for extra work, and the check code |
| `src/lib/finish.ts` | When a point is finished: 26 small tests, in two languages |
| `src/lib/when.ts` | The days that "by Friday" or "before Diwali" can mean |
| `src/lib/later.ts` | Sorts a message after the yes, and writes the answer |
| `src/lib/claim.ts` | Looks up "we agreed on that" in the whole conversation |
| `src/lib/asked.ts` | Answers a question with the words of the conversation |
| `src/lib/twoways.ts` | Clear words that are two different jobs |
| `src/lib/tongue.ts`, `tongue-table.ts` | The client's pages in eight languages |
| `src/lib/tour.ts` | What comes next when one person plays both sides |
| `src/lib/relay.ts` | Locks the answers on the way back, and picks them up |
| `src/lib/shelf.ts`, `project.ts`, `history.ts` | Several projects, one project as one file, and what happened when |
| `src/lib/price.ts`, `real.ts` | A price from days of work, and the counts from 250 real requests |
| `src/lib/file.ts` | Opens an exported chat, a Word file or a PDF in the browser |
| `src/lib/rules.ts` | The keyword reader |
| `src/lib/decisions.ts` | The 12 decisions, and when a phrase settles one |
| `src/lib/vague.ts` | Finds words that settle nothing: "modern", "fast", "ASAP", "attract customers" |
| `src/lib/words.ts` | The word lists: vague words, doubt, refusals, and which language a line is in |
| `src/lib/text.ts` | Finding quotes, clauses, hiding contacts |
| `src/lib/questions.ts` | Question templates in English and Hinglish, and their order |
| `src/lib/brief.ts` | Brief, checklist, edit rule, copied text |
| `src/lib/draft.ts` | Everything on screen, saved in the browser |
| `src/lib/gemini.ts` | The only file that talks to the AI |
| `src/app/api` | `review` does the work, `open` reads a voice note or a picture, `letter` passes on locked answers, `status` says which reader is on |
| `src/components` | The screens |

## Main decisions

**The AI never decides a label.** A model asked "is this confirmed?" will sometimes say yes to its own guess. Here it can only point at words, and code can check words.

**The AI's own wording is never shown.** The screen, the brief and the checklist use the client's phrase. A paraphrase cannot slip in, because there is no place for one.

**"Not" and "maybe" are read from the clause, not the quote.** AI quotes are often too short: "a blog" from "Maybe a blog later". The check reads up to seven words back and three forward, inside the same clause, and widens the quote when it finds one.

**Two models listen.** The quote check asks if the words are in the message. For a voice note, the message is what an AI wrote down. When it writes "50 February" for "15 February", the quote check is happy and wrong. So two models write it down, and where they differ nothing is Confirmed.

**Hindi gets the same checks, not a second set.** The checks know English, so a Hindi clause is first turned into rough English: "login nahi chahiye" becomes "login not needed". Nobody sees that English. It only feeds the checks, and every position maps back to the client's own words. In Hindi the "no" stands at the end of the clause, so the check looks further ahead there and ties it to the words before it.

**Two readers must agree on a yes.** Gemini also says if the client wants something, refuses it or is unsure. When our code reads a yes and the AI heard anything else, the point is Unclear.

**What we cannot read, we do not confirm.** The first live test showed "login nahi chahiye" as Confirmed, because the "not" check knew English only. Hindi now has its phrase book. Marathi, Tamil and other languages stay Unclear, with a note to check them.

**Questions are templates.** They are predictable, quick, and cannot contain a guess. The price is less variety.

**Two Gemini models.** Google counts the free quota for each model on its own. When the first model is slow, down or out of quota, the second one gets the same message, and the first good answer wins. `GEMINI_MODEL` and `GEMINI_BACKUP_MODEL` change them.

**Rules and AI together.** Rules alone miss indirect wording. AI alone skips things and sometimes breaks. Together, a gap has to get past both.

**No database, also for the links.** Client messages are private, so a link carries the questions, the answers or the brief itself. The price: links are long, and there is no sync between devices. A project moves as one file.

**A server that cannot read.** Live answers usually mean a database with everybody's briefs in it. We did not want to hold them. So the client's phone locks the answers, the key never reaches us, and what we pass on is noise. We first tried a public relay (ntfy.sh). It refused to take messages from our own internet connection in India, so we use the cache of our own host.

**A ready answer is not read by the AI.** We wrote it, so we know what it means. That makes the usual round instant, free, and the same every time.

**A tap needs no translation.** We could have let an AI translate the client's answers. Then every answer would be a guess again. So the languages are fixed tables, and an answer is a number.

**After the yes, nothing changes by itself.** A tool that quietly adds "also a login" to the brief would do the damage it should prevent.

## When something fails

| What happens | What the user sees |
|---|---|
| No key or a wrong key | Keyword rules, with a notice |
| The quota of one Gemini model is used up | The other model reads the message. If both are used up, keyword rules with a notice |
| Gemini has not answered after 1.8 seconds | The other model starts too, and the first good answer wins |
| Gemini takes over 14 seconds, is down, or answers in the wrong shape three times | Keyword rules with a notice, and "Try the AI again" |
| The connection died without the browser knowing, as on weak mobile networks | The page sends a ping along with the message. No ping back in 1.5 seconds, and it asks again over a new connection |
| Our server does not answer in 8 seconds | The same rules run in the browser, with a notice. The same goes for a reply |
| A link was cut off, or its answers belong to a brief that is not in this browser | The page says which of the two it is, and what to do |
| The locked answers cannot be delivered, or nobody picks them up in 12 hours | The client's page says to press send in WhatsApp. That message holds everything |
| This browser has no room for one more project | The page says so, and the open one stays |
| A project file was changed, or is another web page | It is not opened, and the page says why |
| The client's phone closes the page while WhatsApp is open | The answers are still there. They are kept in the client's own browser |
| A PDF is a scan without text | The page says so, and asks to type or paste the words |
| Only one of the two models can read a voice note or a picture | The text is used, and the page says that nothing was compared |
| No model can read it, or the AI is off | The page says so, and asks to type or paste the words |
| The words of an agreed copy were changed | The yes does not count, and the page says why |
| We guess the wrong person as the client | The page asks "Who is the client?" before the review, and the answer can be changed |
| More than 60 AI calls in 10 minutes from one visitor. A voice note or a picture counts as two | Keyword rules, with a notice. A file has to wait |
| Text over 8,000 characters | How many characters to trim |
| The message gives orders to the AI | It is read as ordinary text. Even if the AI obeys, the check still needs the client's words |
| The browser cannot save | A warning to copy the brief before closing |
| The browser blocks copying | The text opens in a box to copy by hand |

## Privacy and security

- The page says where the text goes before it is sent.
- Phone numbers and emails are masked before the AI call. Names and addresses are not.
- The client's link holds the questions, your name and your WhatsApp number if you typed them. They stand behind the `#`, which browsers do not send. Anyone who has the link can read them.
- Chat, Word and PDF files are opened in the browser and never uploaded.
- Voice notes and pictures go through our server to Google's Gemini. We cannot hide phone numbers or names in them, and the page says so. We do not keep them.
- Messages are not stored or logged. Only the reason for an AI failure is logged.
- Answers that come back by themselves are locked on the client's phone. The key stands behind the `#` of their link and never reaches a server. Whoever has the link can also read the letter, as with the WhatsApp message.
- A project file holds the whole conversation, with names and sound. The app says so. Share it with care.
- The seven examples are our own. Gemini reads each of them once a day and that reading is kept, so an example opens fast. Nothing that a visitor adds is kept.
- Each answer carries a `server-timing` header with the AI's time, the model and the number of tries, so slow reviews can be traced without seeing the text.
- The key stays on the server and travels in a header, not in the address.
- On Gemini's free tier, Google may use the text to improve its products. The page says so, unless `GEMINI_PAID=true` is set for a paid key.

## Accessibility

Each label has a word, a sign and a colour. Highlights differ by underline as well as colour. Everything works by keyboard. axe-core reports no problems on the paste screen, the chat, the reply box, the result of a reply, the link box, the client's pages, the check on later messages, a claim, the list of projects, an answer that arrived, a question to the conversation, both sides on one screen, the client's page in Tamil, a voice note, a picture and all four tabs, on desktop and phone sizes. We have not tested with a screen reader yet.
