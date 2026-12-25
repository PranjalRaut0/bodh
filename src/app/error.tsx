"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="wrap py-16">
      <h1 className="text-[2.25rem]">That did not load</h1>
      <p className="mt-3">Your work is safe. The connection to the server failed.</p>
      <button className="btn btn-solid mt-6" onClick={reset}>Try again</button>
    </main>
  );
}
