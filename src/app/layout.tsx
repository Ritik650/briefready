import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/source-serif-4";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady: turn a vague request into a clear brief",
  description: "Paste a client’s message. See what is confirmed, what is unclear and what is missing, each with the client’s exact words, and copy the questions to send back.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
