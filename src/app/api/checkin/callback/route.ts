import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { memoryCheckIns } from "@/lib/store";
import { triggerMissedCheckInAlerts } from "@/lib/alerts";
import { Receiver } from "@upstash/qstash";

export const runtime = "nodejs";

const currentKey = process.env.QSTASH_CURRENT_SIGNING_KEY;
const nextKey = process.env.QSTASH_NEXT_SIGNING_KEY;

/**
 * POST /api/checkin/callback
 * Upstash QStash webhook receiver for delayed Check-In dueAt callback.
 * If there is no confirmation at dueAt, the server marks status=missed and triggers
 * the same Step 10 alerting pipeline, with live-location sharing started automatically.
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

    const { checkInId } = JSON.parse(rawBody || "{}");
    if (!checkInId) {
      return NextResponse.json({ success: false, message: "Missing checkInId" }, { status: 400 });
    }

    console.log(`[QStash CheckIn Callback] Checking safety status for CheckIn: ${checkInId}`);

    const now = new Date();
    let checkIn: any = null;

    try {
      checkIn = await prisma.checkIn.findUnique({
        where: { id: checkInId },
        include: { user: true },
      });
    } catch {}

    if (!checkIn) {
      // Memory fallback across all users
      for (const list of Array.from(memoryCheckIns.values())) {
        const found = list.find((c) => c.id === checkInId);
        if (found) {
          checkIn = found;
          break;
        }
      }
    }

    if (!checkIn) {
      return NextResponse.json({ success: false, message: "CheckIn not found" }, { status: 404 });
    }

    // If already confirmed or cancelled, do nothing
    if (checkIn.status !== "active") {
      console.log(`[CheckIn Callback] CheckIn ${checkInId} already ${checkIn.status}. No missed alert required.`);
      return NextResponse.json({
        success: true,
        message: `CheckIn already resolved (${checkIn.status})`,
      });
    }

    // Check if dueAt is actually reached or passed
    const dueAtTime = new Date(checkIn.dueAt).getTime();
    if (now.getTime() < dueAtTime - 5000) {
      console.log(`[CheckIn Callback] CheckIn ${checkInId} was extended or not yet due.`);
      return NextResponse.json({
        success: true,
        message: "CheckIn due date in the future",
      });
    }

    // User missed confirmation! Mark status = 'missed'
    console.log(`[CheckIn Callback] CheckIn ${checkInId} MISSED! Marking missed and triggering Step 10 alerting pipeline...`);

    try {
      await prisma.checkIn.update({
        where: { id: checkInId },
        data: {
          status: "missed",
          missedAt: now,
          updatedAt: now,
        },
      });
    } catch {
      checkIn.status = "missed";
      checkIn.missedAt = now.toISOString();
      checkIn.updatedAt = now.toISOString();
    }

    // Trigger full Step 10 Alerting Pipeline with auto live-location
    const alertResult = await triggerMissedCheckInAlerts(
      checkInId,
      checkIn.userId,
      checkIn.activityName
    );

    return NextResponse.json({
      success: true,
      status: "missed",
      message: "CheckIn missed. Step 10 emergency alerting pipeline triggered.",
      data: alertResult,
    });
  } catch (error) {
    console.error("[POST /api/checkin/callback error]:", error);
    return NextResponse.json({ success: false, message: "Error in checkin callback" }, { status: 500 });
  }
}
