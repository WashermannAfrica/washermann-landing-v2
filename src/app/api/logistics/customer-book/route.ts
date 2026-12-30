import { NextResponse } from "next/server";
import { apiGuestFetch } from "@/lib/server/guest-session";

// Books a customer-framed logistics leg (collect / send / round trip) as the
// signed-in guest. The backend's /logistics/customer/book accepts the guest
// token (no role required) and uses the guest's user as the owner/payer.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const res = await apiGuestFetch("/logistics/customer/book", { method: "POST", body });
  const data = await res.json().catch(() => ({}));
  return NextResponse.json(data, { status: res.status });
}
