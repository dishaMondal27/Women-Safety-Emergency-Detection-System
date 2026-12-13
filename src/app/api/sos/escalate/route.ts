import { NextRequest, NextResponse } from "next/server";
import { checkAndEscalate } from "@/lib/alerts";
import { Receiver } from "@upstash/qstash";

export const runtime = "nodejs";

const currentKey = process.env.QSTASH_CURRENT_SIGNING_KEY;
const nextKey = process.env.QSTASH_NEXT_SIGNING_KEY;

/**
 * POST /api/sos/escalate
 * Upstash QStash webhook receiver for delayed escalation callbacks
 * Verifies QStash signature, checks if acknowledged, and escalates to next tier.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("upstash-signature");

    // Verify QStash Signature whenever configured or in production
    if (currentKey || process.env.NODE_ENV === "production") {
      if (!currentKey || !signature) {
        return NextResponse.json(
          { success: false, message: "Missing QStash signature or signing key" },
          { status: 403 }
        );
      }
      const receiver = new Receiver({
        currentSigningKey: currentKey,
        nextSigningKey: nextKey || currentKey,
      });

      const isValid = await receiver
        .verify({
          signature,
          body: rawBody,
          url: req.url,
        })
        .catch(() => false);

      if (!isValid) {
        return NextResponse.json({ success: false, message: "Invalid QStash signature" }, { status: 403 });
      }
    }

    const { eventId, tier } = JSON.parse(rawBody || "{}");
    if (!eventId || !tier) {
      return NextResponse.json({ success: false, message: "Missing eventId or tier" }, { status: 400 });
    }

    console.log(`[QStash Webhook] Received escalation trigger for Event: ${eventId}, Tier: ${tier}`);

    // Check and escalate (Tier 1 -> Tier 2 in 2 mins, Tier 3 in 5 mins)
    await checkAndEscalate(eventId, tier);

    return NextResponse.json({ success: true, escalated: true, eventId, tier });
  } catch (error) {
    console.error("[QStash Webhook Error]:", error);
    return NextResponse.json({ success: false, message: "Escalation callback error" }, { status: 500 });
  }
}
