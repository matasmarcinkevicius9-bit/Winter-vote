"use client";

/** Last-resort fallback: never show a blank "Application error" page. */
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <div className="card text-center">
        <p className="script text-4xl text-gold">Oups…</p>
        <h1 className="heading mt-2 text-2xl">Something went wrong</h1>
        <p className="mt-3 text-silver">Check your connection and try again. If you already submitted, your vote is safe.</p>
        <button className="btn mt-5" onClick={() => (reset(), location.reload())}>Try again</button>
      </div>
    </main>
  );
}
