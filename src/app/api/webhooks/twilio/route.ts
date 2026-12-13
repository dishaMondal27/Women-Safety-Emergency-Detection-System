import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyTwilioSignature } from "@/lib/alerts";
import { memoryContactAlerts } from "@/lib/store";

export const runtime = "nodejs";

/**
 * POST /api/webhooks/twilio?alertId=...
 * Twilio delivery status webhook (SMS & Voice call callbacks)
 * Updates the targeted ContactAlert status: delivered, failed, or acknowledged.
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

    const alertId = req.nextUrl.searchParams.get("alertId");
    const messageSid = params.MessageSid || params.CallSid;
    const messageStatus = params.MessageStatus || params.CallStatus; // 'delivered', 'failed', 'completed', 'answered'

    if (!alertId) {
      return NextResponse.json(
        { success: false, message: "Missing alertId callback parameter" },
        { status: 400 }
      );
    }

    console.log(`[Twilio Webhook] Alert: ${alertId} | Sid: ${messageSid} | Status: ${messageStatus}`);

    // Map Twilio status to ContactAlert status (only explicit 'answered' counts as acknowledged; 'completed' is delivered)
    let mappedStatus: "delivered" | "failed" | "acknowledged" = "delivered";
    if (["failed", "undelivered", "busy", "no-answer", "canceled"].includes(messageStatus)) {
      mappedStatus = "failed";
    } else if (messageStatus === "answered") {
      mappedStatus = "acknowledged";
    }

    try {
      if (mappedStatus === "acknowledged") {
        await prisma.contactAlert.updateMany({
          where: { id: alertId },
          data: { status: "acknowledged", acknowledgedAt: new Date() },
        });
      } else if (mappedStatus === "failed") {
        await prisma.contactAlert.updateMany({
          where: { id: alertId, status: { not: "acknowledged" } },
          data: {
            status: "failed",
            error: params.ErrorMessage || `Twilio status: ${messageStatus}`,
          },
        });
      } else {
        await prisma.contactAlert.updateMany({
          where: { id: alertId, status: "sent" },
          data: { status: "delivered", deliveredAt: new Date() },
        });
      }
    } catch {
      for (const alert of Array.from(memoryContactAlerts.values())) {
        if (alert.id === alertId) {
          alert.status = mappedStatus;
          if (mappedStatus === "acknowledged") alert.acknowledgedAt = new Date().toISOString();
          else if (mappedStatus === "delivered") alert.deliveredAt = new Date().toISOString();
          break;
        }
      }
    }

    return NextResponse.json({ success: true, processed: true, alertId, status: mappedStatus });
  } catch (error) {
    console.error("[Twilio Webhook] error:", error);
    return NextResponse.json({ success: false, message: "Webhook processing error" }, { status: 500 });
  }
}
