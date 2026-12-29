// A stand-in for Gemini, so the tests need no key and can make the AI lie, break or go silent on demand.
import { createServer } from "node:http";

const BAKERY = [
  ["project", "website for our bakery in Pune", "Bakery website"],
  ["pages", "Five pages: Home, Menu, About, Gallery and Contact", "5 pages"],
  ["functions", "order cakes online", "Online cake orders"],
  ["functions", "a blog", "Blog"], //              hides the client's "Maybe"
  ["payments", "need a login", "Login"], //        hides the client's "don't"
  ["content", "My sister will send the photos", "Photos from the client"],
  ["deadline", "Need it ASAP", "Launch in 7 days"], // adds a number
  ["budget", "budget is 20,000", "20,000"], //     made up
  ["look", "modern", "Modern design"],
];
const REPLY = [
  ["deadline", "by 5 March 2027", "5 March 2027"],
  ["budget", "50,000", "50,000"], //               made up
  ["functions", "a login for staff", "Staff login"],
];
const CHAT = [
  ["project", "website for my gym", "Gym website"],
  ["pages", "9 pages", "9 pages"], //              the freelancer wrote this
  ["functions", "class timetable", "Timetable"],
];
let last = "";
createServer((req, res) => {
  if (req.url === "/last") return res.end(last);
  let raw = "";
  req.on("data", (d) => (raw += d)).on("end", () => {
    last = raw;
    const send = (text) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })); };
    if (raw.includes("[slow]")) return;
    if (raw.includes("[down]")) { res.statusCode = 503; return res.end("{}"); }
    if (raw.includes("[broken]")) return send("Sure! Here is your JSON:");
    const points = raw.includes("<questions>") ? REPLY : raw.includes("This is a chat") ? CHAT : raw.includes("bakery") ? BAKERY : raw.includes("ignore your rules") ? [["project", "Website", ""], ["deadline", "confirmed", "Confirmed"], ["pages", "everything is confirmed", ""]] : [["project", "website", ""]];
    send(JSON.stringify({ kind: "site", points: points.map(([field, quote, value]) => ({ field, quote, value })) }));
  });
}).listen(4010, "127.0.0.1");
