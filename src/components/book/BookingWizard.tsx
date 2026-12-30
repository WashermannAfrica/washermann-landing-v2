"use client";

import { useState } from "react";
import { Loader2, Truck, Repeat, PackageCheck, Copy, Check } from "lucide-react";
import AddressSearch, { type SelectedAddress } from "./AddressSearch";
import UpsellCard from "./UpsellCard";
import { isValidNigerianPhone, normalizeNigerianPhone } from "@/lib/phone";
import {
  createGuestBooking,
  createCustomerBooking,
  createPaymentLink,
  CHOICE_TO_FLOW,
  FLOW_LABEL,
  CUSTOMER_SERVICE_LABEL,
  nairaFmt,
  ApiError,
  type GuestChoice,
  type CustomerService,
  type CreatedLeg,
} from "@/lib/guest";
import { PORTAL_SIGNUP_URL } from "@/lib/site";

const field =
  "w-full rounded-2xl bg-wm-gray px-4 py-3 font-body text-sm text-wm-green outline-none border border-transparent focus:border-wm-green/30";
const labelCls = "font-body text-sm font-semibold text-wm-green";
const primaryBtn =
  "w-full rounded-full bg-wm-mint-btn px-6 py-3.5 font-body text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

interface BookingWizardProps {
  /** Called when the API reports the session is no longer valid (401). */
  onSessionExpired: () => void;
}

type Mode = "customer" | "vendor";

// Vendor/shop-operator choices (unchanged): the person booking is a laundry.
const VENDOR_CHOICES: { value: GuestChoice; label: string; hint: string }[] = [
  { value: "delivery", label: "Deliver clean laundry", hint: "From your shop → your customer" },
  { value: "pickup", label: "Collect dirty laundry", hint: "From your customer → your shop" },
];

// Customer choices: the person booking wants their own laundry moved.
const CUSTOMER_CHOICES: {
  value: CustomerService;
  label: string;
  hint: string;
  roundTrip?: boolean;
}[] = [
  { value: "collect", label: "Collect clean laundry", hint: "A washerman has it → bring it to me" },
  { value: "send", label: "Send laundry out", hint: "Take my laundry → to a washerman" },
  { value: "round_trip", label: "Round trip", hint: "To a washerman now, back when it's ready", roundTrip: true },
];

export default function BookingWizard({ onSessionExpired }: BookingWizardProps) {
  const [mode, setMode] = useState<Mode>("customer");

  // Vendor-mode state
  const [choice, setChoice] = useState<GuestChoice>("delivery");
  const [shop, setShop] = useState<SelectedAddress | null>(null);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientAddr, setRecipientAddr] = useState<SelectedAddress | null>(null);

  // Customer-mode state
  const [custService, setCustService] = useState<CustomerService>("collect");
  const [custAddr, setCustAddr] = useState<SelectedAddress | null>(null);
  const [washName, setWashName] = useState("");
  const [washPhone, setWashPhone] = useState("");
  const [washAddr, setWashAddr] = useState<SelectedAddress | null>(null);

  // Shared
  const [scheduledAt, setScheduledAt] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedLeg | null>(null);
  const [createdLabel, setCreatedLabel] = useState<string>("");
  const [createdRoundTrip, setCreatedRoundTrip] = useState(false);
  const [copied, setCopied] = useState(false);

  const recipientPhoneValid = isValidNigerianPhone(recipientPhone);
  const washPhoneValid = isValidNigerianPhone(washPhone);

  const canSubmit =
    mode === "customer"
      ? !!custAddr && !!washAddr && washName.trim().length > 0 && washPhoneValid
      : !!shop && !!recipientAddr && recipientName.trim().length > 0 && recipientPhoneValid;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "customer") {
        if (!custAddr || !washAddr) return;
        const washE164 = normalizeNigerianPhone(washPhone);
        if (!washE164) {
          setError("Enter a valid phone number for the washerman.");
          setBusy(false);
          return;
        }
        const leg = await createCustomerBooking({
          service: custService,
          onPlatform: false,
          vendorName: washName.trim(),
          vendorPhone: washE164,
          vendorAddress: washAddr.address,
          vendorLatitude: washAddr.latitude,
          vendorLongitude: washAddr.longitude,
          customerAddress: custAddr.address,
          customerLatitude: custAddr.latitude,
          customerLongitude: custAddr.longitude,
          scheduledPickupAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
          note: note.trim() || undefined,
        });
        setCreatedLabel(CUSTOMER_SERVICE_LABEL[custService]);
        setCreatedRoundTrip(custService === "round_trip");
        setCreated(leg);
      } else {
        if (!shop || !recipientAddr) return;
        const recipientE164 = normalizeNigerianPhone(recipientPhone);
        if (!recipientE164) {
          setError("Enter a valid customer phone number.");
          setBusy(false);
          return;
        }
        const leg = await createGuestBooking({
          flow: CHOICE_TO_FLOW[choice],
          shopAddress: shop.address,
          shopLatitude: shop.latitude,
          shopLongitude: shop.longitude,
          recipient: {
            name: recipientName.trim(),
            phone: recipientE164,
            address: recipientAddr.address,
            latitude: recipientAddr.latitude,
            longitude: recipientAddr.longitude,
          },
          scheduledPickupAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
          note: note.trim() || undefined,
        });
        setCreatedLabel(FLOW_LABEL[CHOICE_TO_FLOW[choice]]);
        setCreatedRoundTrip(false);
        setCreated(leg);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    if (!created || busy) return;
    setBusy(true);
    setError(null);
    try {
      const url = await createPaymentLink(created.id);
      window.location.href = url;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setError((err as Error).message);
      setBusy(false);
    }
  }

  // ── Created: show the summary + proceed to payment ──
  if (created) {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl bg-wm-mint-soft p-5 text-center">
          <PackageCheck className="mx-auto text-wm-mint-btn" size={32} />
          <h2 className="mt-2 font-display text-2xl text-wm-green">Booking created</h2>
          <p className="mt-1 font-body text-sm text-wm-green/70">
            Pay to dispatch a rider. Your clothes move once payment is confirmed.
          </p>
        </div>

        <div className="rounded-2xl border border-wm-green/10 bg-white p-5">
          <Row label="Service" value={createdLabel || FLOW_LABEL[created.flow]} />
          <Row label="Reference" value={created.reference} />
          {created.trackingToken && (
            <div className="flex items-center justify-between py-2">
              <span className="font-body text-sm text-wm-green/70">Tracking code</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(created.trackingToken as string);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="inline-flex items-center gap-1.5 font-body text-sm font-semibold text-wm-green"
              >
                {created.trackingToken}
                {copied ? <Check size={13} className="text-wm-mint-btn" /> : <Copy size={13} />}
              </button>
            </div>
          )}
          <div className="mt-2 flex items-end justify-between border-t border-wm-green/10 pt-3">
            <span className="font-body text-sm text-wm-green/70">Amount</span>
            <span className="font-display text-2xl text-wm-green">
              {nairaFmt(created.nairaEquivalent)}
            </span>
          </div>
        </div>

        {createdRoundTrip && (
          <p className="rounded-xl border border-wm-green/10 bg-wm-mint-soft px-4 py-3 font-body text-xs text-wm-green/80">
            This pays for the trip to the washerman. The return trip is arranged in the Washermann
            app once your clothes are ready.
          </p>
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-body text-sm text-red-700">
            {error}
          </p>
        )}

        <button onClick={pay} disabled={busy} className={primaryBtn}>
          {busy ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 size={16} className="animate-spin" /> Opening secure checkout…
            </span>
          ) : (
            `Pay ${nairaFmt(created.nairaEquivalent)}`
          )}
        </button>

        {created.trackingToken && (
          <p className="text-center font-body text-xs text-wm-green/60">
            <a href={`/track/${created.trackingToken}`} className="underline">
              Track this booking
            </a>{" "}
            with code <span className="font-semibold text-wm-green">{created.trackingToken}</span>
          </p>
        )}

        <UpsellCard
          id="post-booking"
          title="Save time next time"
          body="Create a free account to manage pickups from any device, skip re-entering your number, and get the Washermann app."
          cta="Create an account"
          href={PORTAL_SIGNUP_URL}
        />
      </div>
    );
  }

  // ── Form ──
  return (
    <form onSubmit={submit} className="space-y-5">
      {/* Who is booking: a customer moving their own laundry, or a laundry business. */}
      <div className="space-y-2">
        <span className={labelCls}>Who is this for?</span>
        <div className="grid grid-cols-2 gap-2">
          {([
            { value: "customer" as Mode, label: "Myself", hint: "Move my own laundry" },
            { value: "vendor" as Mode, label: "My laundry business", hint: "Serve my customers" },
          ]).map((m) => {
            const active = mode === m.value;
            return (
              <button
                type="button"
                key={m.value}
                onClick={() => {
                  setMode(m.value);
                  setError(null);
                }}
                aria-pressed={active}
                className={`rounded-2xl border p-3 text-left transition-colors ${
                  active
                    ? "border-wm-mint-btn bg-wm-mint-soft"
                    : "border-wm-green/10 bg-white hover:border-wm-green/30"
                }`}
              >
                <span className="block font-body text-sm font-semibold text-wm-green">{m.label}</span>
                <span className="block font-body text-xs text-wm-green/60">{m.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      {mode === "customer" ? (
        <>
          <div className="space-y-2">
            <span className={labelCls}>What do you need?</span>
            <div className="grid gap-2">
              {CUSTOMER_CHOICES.map((c) => {
                const active = custService === c.value;
                return (
                  <button
                    type="button"
                    key={c.value}
                    onClick={() => setCustService(c.value)}
                    aria-pressed={active}
                    className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                      active
                        ? "border-wm-mint-btn bg-wm-mint-soft"
                        : "border-wm-green/10 bg-white hover:border-wm-green/30"
                    }`}
                  >
                    {c.roundTrip ? (
                      <Repeat size={18} className="mt-0.5 shrink-0 text-wm-mint-btn" />
                    ) : (
                      <Truck size={18} className="mt-0.5 shrink-0 text-wm-mint-btn" />
                    )}
                    <span>
                      <span className="block font-body text-sm font-semibold text-wm-green">{c.label}</span>
                      <span className="block font-body text-xs text-wm-green/60">{c.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <AddressSearch
            id="cust-address"
            label="Your address"
            required
            value={custAddr}
            onChange={setCustAddr}
            placeholder="Where we pick up from / deliver to you"
          />

          <div className="rounded-2xl border border-wm-green/10 p-4">
            <p className="mb-3 font-body text-sm font-semibold text-wm-green">The washerman</p>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="w-name" className={labelCls}>
                  Name <span className="text-wm-pink">*</span>
                </label>
                <input
                  id="w-name"
                  value={washName}
                  onChange={(e) => setWashName(e.target.value)}
                  placeholder="Washerman or laundry name"
                  className={field}
                  maxLength={160}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="w-phone" className={labelCls}>
                  Phone <span className="text-wm-pink">*</span>
                </label>
                <input
                  id="w-phone"
                  type="tel"
                  inputMode="tel"
                  value={washPhone}
                  onChange={(e) => setWashPhone(e.target.value)}
                  placeholder="0803 123 4567"
                  className={field}
                />
              </div>
              <AddressSearch
                id="w-address"
                label="Washerman address"
                required
                value={washAddr}
                onChange={setWashAddr}
                proximity={custAddr ? { latitude: custAddr.latitude, longitude: custAddr.longitude } : undefined}
              />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="space-y-2">
            <span className={labelCls}>What do you need?</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {VENDOR_CHOICES.map((c) => {
                const active = choice === c.value;
                return (
                  <button
                    type="button"
                    key={c.value}
                    onClick={() => setChoice(c.value)}
                    aria-pressed={active}
                    className={`rounded-2xl border p-4 text-left transition-colors ${
                      active
                        ? "border-wm-mint-btn bg-wm-mint-soft"
                        : "border-wm-green/10 bg-white hover:border-wm-green/30"
                    }`}
                  >
                    <Truck size={18} className="text-wm-mint-btn" />
                    <span className="mt-2 block font-body text-sm font-semibold text-wm-green">
                      {c.label}
                    </span>
                    <span className="block font-body text-xs text-wm-green/60">{c.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AddressSearch
            id="shop-address"
            label="Your shop / pickup point"
            required
            value={shop}
            onChange={setShop}
            placeholder="Where your laundry business is"
          />

          <div className="rounded-2xl border border-wm-green/10 p-4">
            <p className="mb-3 font-body text-sm font-semibold text-wm-green">Your customer</p>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="r-name" className={labelCls}>
                  Name <span className="text-wm-pink">*</span>
                </label>
                <input
                  id="r-name"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Customer's name"
                  className={field}
                  maxLength={160}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="r-phone" className={labelCls}>
                  Phone <span className="text-wm-pink">*</span>
                </label>
                <input
                  id="r-phone"
                  type="tel"
                  inputMode="tel"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="0803 123 4567"
                  className={field}
                />
              </div>
              <AddressSearch
                id="r-address"
                label="Customer address"
                required
                value={recipientAddr}
                onChange={setRecipientAddr}
                proximity={shop ? { latitude: shop.latitude, longitude: shop.longitude } : undefined}
              />
            </div>
          </div>
        </>
      )}

      <div className="space-y-1.5">
        <label htmlFor="sched" className={labelCls}>
          Preferred time <span className="font-normal text-wm-green/50">(optional)</span>
        </label>
        <input
          id="sched"
          type="datetime-local"
          value={scheduledAt}
          onChange={(e) => setScheduledAt(e.target.value)}
          className={field}
        />
        <p className="font-body text-xs text-wm-green/50">Leave blank to dispatch as soon as possible.</p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="note" className={labelCls}>
          Note for the rider <span className="font-normal text-wm-green/50">(optional)</span>
        </label>
        <textarea
          id="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Landmarks, gate code, instructions…"
          className={`${field} min-h-[72px] resize-y`}
          maxLength={1000}
        />
      </div>

      {error && (
        <p role="alert" aria-live="assertive" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-body text-sm text-red-700">
          {error}
        </p>
      )}

      <button type="submit" disabled={busy || !canSubmit} className={primaryBtn}>
        {busy ? (
          <span className="inline-flex items-center gap-2">
            <Loader2 size={16} className="animate-spin" /> Creating booking…
          </span>
        ) : (
          "Review & book"
        )}
      </button>
      <p className="text-center font-body text-xs text-wm-green/50">
        You&apos;ll see the price before you pay.
      </p>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2">
      <span className="font-body text-sm text-wm-green/70">{label}</span>
      <span className="font-body text-sm font-semibold text-wm-green">{value}</span>
    </div>
  );
}
