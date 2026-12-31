import type { ReactNode } from "react";

/** Six little websites, drawn for this app. A picture settles in one tap what "modern" leaves open. */
const PICTURES: ReactNode[] = [
  // Light and open, with one big photo
  <><rect width="168" height="112" fill="#fff" /><path d="M10 12h22M118 12h10M134 12h10M150 12h10" stroke="#9aa7bd" strokeWidth="3" /><rect x="10" y="24" width="148" height="50" rx="2" fill="#cfe0ee" /><path d="M10 74l38-26 26 16 30-24 54 34z" fill="#93b5cc" /><circle cx="134" cy="38" r="6" fill="#fff" /><path d="M10 88h74" stroke="#1c2333" strokeWidth="6" /><path d="M10 100h48" stroke="#b9c2d6" strokeWidth="3" /></>,
  // Dark, with strong colours
  <><rect width="168" height="112" fill="#12152b" /><path d="M10 12h20" stroke="#fff" strokeWidth="4" /><path d="M126 12h32" stroke="#5b6190" strokeWidth="3" /><path d="M10 38h92M10 54h64" stroke="#fff" strokeWidth="10" /><rect x="10" y="74" width="46" height="16" rx="8" fill="#ff4d6d" /><circle cx="134" cy="62" r="24" fill="#6a4dff" /><circle cx="120" cy="76" r="13" fill="#00d5b5" /></>,
  // Colourful and playful
  <><rect width="168" height="112" fill="#ffd53d" /><circle cx="24" cy="20" r="10" fill="#ff6b6b" /><rect x="96" y="12" width="26" height="14" rx="7" fill="#fff" /><rect x="128" y="12" width="30" height="14" rx="7" fill="#2f6bff" /><path d="M16 56q16-18 32 0t32 0" fill="none" stroke="#1c2333" strokeWidth="7" strokeLinecap="round" /><rect x="14" y="78" width="54" height="20" rx="10" fill="#ff6b6b" /><circle cx="126" cy="68" r="30" fill="#2fbf71" /><circle cx="116" cy="62" r="4" fill="#1c2333" /><circle cx="136" cy="62" r="4" fill="#1c2333" /><path d="M114 76q12 11 24 0" fill="none" stroke="#1c2333" strokeWidth="4" strokeLinecap="round" /></>,
  // Elegant, with classic letters
  <><rect width="168" height="112" fill="#f4f1f6" /><path d="M20 18h128M20 98h128" stroke="#8a7f99" strokeWidth="1" /><text x="84" y="64" textAnchor="middle" fontFamily="Georgia, serif" fontSize="44" fontStyle="italic" fill="#3d3150">Aa</text><path d="M56 78h56M66 87h36" stroke="#8a7f99" strokeWidth="2" /></>,
  // Many products with prices
  <><rect width="168" height="112" fill="#fff" /><rect width="168" height="16" fill="#2743c4" /><rect x="40" y="4" width="88" height="8" rx="2" fill="#fff" />{[0, 1, 2, 3].flatMap((x) => [0, 1].map((y) => <g key={`${x}${y}`} transform={`translate(${8 + x * 39} ${22 + y * 45})`}><rect width="34" height="24" rx="2" fill={["#ffd9b8", "#cde7d8", "#d9d4f7", "#f7d0da"][(x + y) % 4]} /><path d="M0 30h26" stroke="#9aa7bd" strokeWidth="3" /><path d="M0 37h14" stroke="#c0392b" strokeWidth="4" /></g>))}</>,
  // Plain, mostly text
  <><rect width="168" height="112" fill="#fff" /><path d="M34 18h62" stroke="#1c2333" strokeWidth="7" />{[34, 42, 50, 58, 72, 80, 88, 96].map((y, i) => <path key={y} d={`M34 ${y}h${[100, 94, 98, 60, 96, 100, 90, 44][i]}`} stroke="#aab4ca" strokeWidth="2.5" />)}</>,
];
export const StylePicture = ({ n }: { n: number }) => <svg aria-hidden viewBox="0 0 168 112" className="block h-auto w-full rounded-[5px] border border-line">{PICTURES[n]}</svg>;
