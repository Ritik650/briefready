import type { Metadata } from "next";
import { AgreePage } from "@/components/AgreePage";

export const metadata: Metadata = {
  title: "Your project brief",
  description: "Read it once, change what is not right, or say yes. No sign-in.",
  robots: { index: false },
};
export default function Page() { return <AgreePage />; }
