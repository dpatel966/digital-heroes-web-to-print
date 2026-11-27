import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="rounded-2xl border border-rule bg-cream p-10 space-y-4">
        <span className="font-mono text-xs uppercase text-forest">404 · Not Found</span>
        <h1 className="font-display text-3xl font-bold">Page not found</h1>
        <p className="text-sm text-obsidian/70">
          The requested print division, product, or order route does not exist.
        </p>
        <Link
          href="/"
          className="inline-flex rounded-lg bg-copper-bright px-5 py-2.5 text-sm font-semibold text-white"
        >
          Return to Storefront
        </Link>
      </div>
    </div>
  );
}
