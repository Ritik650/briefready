import type { Metadata } from "next";
import { AnswerPage } from "@/components/AnswerPage";

export const metadata: Metadata = {
  title: "A few quick questions about your project",
  description: "Tap your answers. No sign-in.",
  robots: { index: false },
};
export default function Page() { return <AnswerPage />; }
