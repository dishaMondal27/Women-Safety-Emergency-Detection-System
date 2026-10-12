import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyTwilioSignature } from "@/lib/alerts";
import { memoryContactAlerts } from "@/lib/store";

export const runtime = "nodejs";

/**
 * POST /api/webhooks/twilio
 * Twilio delivery status webhook (SMS & Voice call callbacks)
 * Updates ContactAlert status: delivered, failed, or acknowledged
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const params = Object.fromEntries(new URLSearchParams(rawBody));
    const twilioSignature = req.headers.get("x-twilio-signature") || "";
    const url = req.url;

    // Verify Twilio Signature
    const isValid = verifyTwilioSignature(url, params, twilioSignature);
    if (!isValid) {
      return NextResponse.json({ success: false, message: "Invalid Twilio signature" }, { status: 403 });
    }

    const messageSid = params.MessageSid || params.CallSid;
    const messageStatus = params.MessageStatus || params.CallStatus; // 'delivered', 'failed', 'completed', 'answered'

    console.log(`[Twilio Webhook] Sid: ${messageSid} | Status: ${messageStatus}`);

    // Map Twilio status to ContactAlert status
    let mappedStatus: "delivered" | "failed" | "acknowledged" = "delivered";
    if (["failed", "undelivered", "busy", "no-answer"].includes(messageStatus)) {
      mappedStatus = "failed";
    } else if (["answered", "completed"].includes(messageStatus)) {
      mappedStatus = "acknowledged";
    }

    // Try finding by error or sid update
    try {
      if (mappedStatus === "acknowledged") {
        await prisma.contactAlert.updateMany({
          where: { status: { in: ["sent", "delivered"] } },
          data: { status: "acknowledged", acknowledgedAt: new Date() },
        });
      } else {
        await prisma.contactAlert.updateMany({
          where: { status: "sent" },
          data: { status: mappedStatus, deliveredAt: new Date() },
        });
      }
    } catch {
      // Memory fallback
      for (const alert of Array.from(memoryContactAlerts.values())) {
        if (alert.status === "sent") {
          alert.status = mappedStatus;
          if (mappedStatus === "acknowledged") alert.acknowledgedAt = new Date().toISOString();
          else alert.deliveredAt = new Date().toISOString();
          break;
        }
      }
    }

    return NextResponse.json({ success: true, processed: true });
  } catch (error) {
    console.error("[Twilio Webhook] error:", error);
    return NextResponse.json({ success: false, message: "Webhook processing error" }, { status: 500 });
  }
}
