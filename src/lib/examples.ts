/** Messages a first-time visitor can try with one click. All five were written for this app. */
export const EXAMPLES: { name: string; text: string }[] = [
  {
    name: "Bakery website",
    text: "Hi! We need a modern website for our bakery in Pune. Five pages: Home, Menu, About, Gallery and Contact. Customers should be able to order cakes online. Maybe a blog later. We don't need a login. My sister will send the photos. Need it ASAP, the festival rush starts soon.",
  },
  {
    name: "WhatsApp chat in Hinglish",
    text: `[10:02 am, 28/12/2026] Priya Boutique: Hi, mujhe apne boutique ke liye ek modern website chahiye
[10:03 am, 28/12/2026] Rahul: Sure! Kaun kaun se pages chahiye?
[10:05 am, 28/12/2026] Priya Boutique: Home, Collection, About aur Contact. Login nahi chahiye
[10:06 am, 28/12/2026] Rahul: Customers online payment karenge?
[10:08 am, 28/12/2026] Priya Boutique: abhi nahi, shayad baad me. WhatsApp pe order aa jaye bas
[10:09 am, 28/12/2026] Rahul: Ok. Live by 25 January, 30k total, theek hai?
[10:11 am, 28/12/2026] Priya Boutique: haan
[10:12 am, 28/12/2026] Priya Boutique: photos main bhej dungi`,
  },
  { name: "One line", text: "Build a modern website quickly" },
  {
    name: "Coaching centre",
    text: "Hello, I run a coaching centre in Indore and need a new website, maybe an app later. It should look like Unacademy. Around 6 to 7 pages. Students should be able to see the timetable and pay fees online. We have a logo and some photos but no text yet. My budget is Rs 25,000. It must be live by 10 February 2027.\n\nMy partner says it has to be live by 1 February because admissions start then. No login please, parents get confused.\n\nCall me on 98765 43210 or mail admissions@example.com",
  },
  { name: "Cafe logo", text: "Can you make a simple logo for my cafe? Need it by Friday. Something classy, and we may want menu cards also." },
];
/** What the client of the first example writes after the yes. One wish was never settled, one is new. */
export const AFTER = "But we agreed on a blog! And can we add a gift card page? Same budget please.";
/** A voice note and a screenshot to try, written for this app. The voice is a computer voice. The server knows both files by their fingerprint and reads them once a day. */
export const EXAMPLE_MEDIA: Record<string, string> = { "voice-note.ogg": "a4522501707c3da9312e0f99680aa44fcf2f7cc1344ec1c7f39f01bcdb575c43", "screenshot.png": "505681a6cb9b18d592abbc6dfc88655fcf8288f0744fb8c0b109729274990a89" };
