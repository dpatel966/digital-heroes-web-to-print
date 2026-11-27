import Link from 'next/link';
import { Mail, MapPin, Printer } from 'lucide-react';

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
      <div>
        <span className="font-mono text-xs uppercase text-forest">Print Operations Desk</span>
        <h1 className="mt-1 font-display text-3xl font-bold">Contact Digital Heroes Print House</h1>
        <p className="mt-2 text-sm text-obsidian/75">
          Need custom die shapes, enterprise event batches, or B2B organization onboarding? Configure
          your baseline spec instantly or reach our pre-press desk.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <div className="rounded-xl border border-rule bg-cream p-5 space-y-2">
          <Mail className="h-5 w-5 text-copper-bright" />
          <h2 className="font-display text-base font-bold">Pre-Press & Support</h2>
          <p className="font-mono text-xs text-obsidian/70">orders@digitalheroes.co.in</p>
        </div>
        <div className="rounded-xl border border-rule bg-cream p-5 space-y-2">
          <Printer className="h-5 w-5 text-forest" />
          <h2 className="font-display text-base font-bold">Production Hours</h2>
          <p className="font-mono text-xs text-obsidian/70">Mon–Sat · 09:00–19:00 IST</p>
        </div>
        <div className="rounded-xl border border-rule bg-cream p-5 space-y-2">
          <MapPin className="h-5 w-5 text-copper-bright" />
          <h2 className="font-display text-base font-bold">Dispatch Hub</h2>
          <p className="font-mono text-xs text-obsidian/70">Bengaluru · Pan-India Courier</p>
        </div>
      </div>

      <div className="rounded-2xl border border-rule bg-obsidian p-8 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold">Need an instant quote or custom batch?</h2>
          <p className="mt-1 text-xs text-stonebase/75">
            Save any configuration as a Quote inside the configurator without waiting for manual replies.
          </p>
        </div>
        <Link
          href="/products"
          className="rounded-lg bg-copper-bright px-5 py-2.5 text-sm font-semibold text-white hover:bg-copper"
        >
          Configure Product Now
        </Link>
      </div>
    </div>
  );
}
