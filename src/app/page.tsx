import { App } from "@/components/App";
import { aiIsOn, isPaid } from "@/lib/gemini";

// Read the key at request time, so the page always tells the truth about where the text goes.
export const dynamic = "force-dynamic";
export default function Page() { return <App ai={aiIsOn()} paid={isPaid()} />; }
