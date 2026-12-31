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
// Two models hear the same voice note. The second one hears another date and misses a "no".
const VOICE = [["0:00", "Hello, mujhe apne yoga studio ke liye ek website chahiye"], ["0:05", "4 page chahiye, Home, Classes, Fees aur Contact"], ["0:09", "Log online class book kar saken"], ["0:12", "Login nahi chahiye"], ["0:14", "Website 20 February tak live honi chahiye"]];
const VOICE_2 = [["0:00", "Hello mujhe apne yoga studio ke liye 1 website chaiye"], ["0:05", "chaar page chahiye home, classes, fees or contact"], ["0:09", "log online class book kar sake"], ["0:12", "login chahiye"], ["0:14", "website 21 February tak live honi chahiye"]];
const PICTURE = [["left", "10:02 am", "I need a website for my flower shop", [150, 30, 210, 700]], ["right", "10:04 am", "Sure. How many pages?", [220, 300, 280, 970]], ["left", "10:05 am", "5 pages. Home, Shop, About, Reviews and Contact", [290, 30, 370, 780]], ["right", "10:06 am", "Budget 25k, is that fine?", [380, 280, 440, 970]], ["left", "10:07 am", "yes", [450, 30, 500, 250]]];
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
    if (raw.includes("inlineData")) {
      const second = req.url.includes("3.1"), pieces = raw.includes("Write down this voice note") ? (second ? VOICE_2 : VOICE).map(([start, text]) => ({ start, text })) : PICTURE.map(([side, time, text, box]) => ({ side, name: "", time, text, box }));
      return send(JSON.stringify({ title: "Meera Florist", pieces: raw.includes("c2lsZW5jZQ") ? [] : pieces }));
    }
    const points = raw.includes("<questions>") ? REPLY : raw.includes("This is a chat") ? CHAT : raw.includes("bakery") ? BAKERY : raw.includes("ignore your rules") ? [["project", "Website", ""], ["deadline", "confirmed", "Confirmed"], ["pages", "everything is confirmed", ""]] : [["project", "website", ""]];
    send(JSON.stringify({ kind: "site", points: points.map(([field, quote, value]) => ({ field, quote, value })) }));
  });
}).listen(4010, "127.0.0.1");
