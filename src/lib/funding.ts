// Server-side fetcher for public order-funding ("sponsor my laundry") links.
// Never cached — a link's status flips to `paid`/`expired` and must reflect live state.
const API_BASE = process.env.API_URL || "http://localhost:3000/api/v1";

export type FundingStatus = "active" | "paid" | "expired" | "cancelled";

/** Mirrors the API's OrderFlow: wash flows plus the rep-only logistics legs. */
export type FundingFlow =
  | "wash_fold"
  | "wash_iron"
  | "bundle"
  | "logistics_delivery" // shop → customer (deliver clean)
  | "logistics_collect"; // customer → shop (collect dirty)

export const isLogisticsFlow = (flow: FundingFlow): boolean =>
  flow === "logistics_delivery" || flow === "logistics_collect";

export interface FundingView {
  token: string;
  status: FundingStatus;
  purpose: "self" | "sponsor";
  amountNaira: number;
  washPoints: number;
  expiresAt: string;
  customerName: string;
  orderRef: string;
  itemCount: number | null;
  flow: FundingFlow;
  scheduledPickupAt: string | null;
}

export async function getFundingView(token: string): Promise<FundingView | null> {
  try {
    const res = await fetch(`${API_BASE}/funding/${encodeURIComponent(token)}`, {
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    return json?.data ?? null;
  } catch {
    return null;
  }
}

export interface FundingVerifyResult {
  reference: string;
  paymentStatus: string;
  linkStatus: FundingStatus;
  orderRef: string | null;
}

/**
 * Actively confirm a funding payment via the backend (which re-checks Paystack
 * and settles if needed). This is the fallback for a delayed or missed webhook:
 * settlement runs through the same single-winner gate as the webhook, so calling
 * it is idempotent and never double-charges. Returns null on any failure so the
 * caller can fall back to the webhook-driven refresh.
 */
export async function verifyFunding(
  token: string,
  reference: string,
): Promise<FundingVerifyResult | null> {
  try {
    const res = await fetch(
      `${API_BASE}/funding/${encodeURIComponent(token)}/verify/${encodeURIComponent(reference)}`,
      { cache: "no-store", headers: { "Content-Type": "application/json" } },
    );
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    return json?.data ?? null;
  } catch {
    return null;
  }
}
