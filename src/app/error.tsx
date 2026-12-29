"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl font-bold">This page stopped working</h1>
      <p className="mt-3 text-soft">Your last brief is still saved in this browser. Reload the page to open it again.</p>
      <button className="btn btn-main mt-6" onClick={reset}>Reload</button>
    </main>
  );
}
