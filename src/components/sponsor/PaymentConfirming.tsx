"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * Shown when a payer returns from Paystack (the callback carries ?reference /
 * ?trxref) but the funding link hasn't flipped to "paid" yet — settlement is
 * webhook-driven and can lag the redirect by a few seconds.
 *
 * It deliberately replaces the pay form so the payer can't be nudged into
 * paying a second time during that window, and re-fetches the page a few times
 * so the confirmed state appears on its own without a manual refresh.
 */
export default function PaymentConfirming() {
  const router = useRouter();
  const [waited, setWaited] = useState(false);

  useEffect(() => {
    // Refresh at a widening cadence; most webhooks land within a few seconds.
    const delays = [2500, 3500, 5000];
    const timers = delays.map((d) =>
      setTimeout(() => router.refresh(), d),
    );
    const giveUp = setTimeout(() => setWaited(true), delays.reduce((a, b) => a + b, 0) + 500);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(giveUp);
    };
  }, [router]);

  return (
    <div className="rounded-2xl border border-wm-green/10 bg-wm-mint-soft px-5 py-6 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-wm-green/10">
        <Loader2 size={20} className="animate-spin text-wm-green" />
      </div>
      <h2 className="font-display text-xl text-wm-green">Confirming your payment…</h2>
      <p className="mt-2 font-body text-sm text-wm-green/70">
        Thanks! We&apos;re just confirming it with the bank — this usually takes a
        few seconds. You don&apos;t need to pay again.
      </p>
      {waited && (
        <button
          type="button"
          onClick={() => router.refresh()}
          className="mt-4 rounded-full bg-wm-green px-5 py-2.5 font-body text-sm font-semibold text-white hover:opacity-90"
        >
          Check again
        </button>
      )}
    </div>
  );
}
