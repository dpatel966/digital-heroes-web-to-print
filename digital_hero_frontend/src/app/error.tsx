'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="rounded-2xl border border-red-300 bg-red-50 p-8 space-y-4">
        <h1 className="font-display text-2xl font-bold text-red-900">Something went wrong</h1>
        <p className="text-sm text-red-800">{error.message || 'Unexpected rendering error'}</p>
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-obsidian px-5 py-2.5 text-sm font-semibold text-white"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}
