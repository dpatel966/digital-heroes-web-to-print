export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-56 rounded bg-rule" />
        <div className="h-48 rounded-2xl bg-cream border border-rule" />
      </div>
    </div>
  );
}
