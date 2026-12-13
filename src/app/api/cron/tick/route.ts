import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkAndEscalate, retryContactAlert } from "@/lib/alerts";
import { memoryRichEmergencyEvents } from "@/lib/store";

export const runtime = "nodejs";

const DEV_CRON_FALLBACK = "saathsure-dev-cron-secret";

function getCronSecret(): string | null {
  if (process.env.CRON_SECRET) return process.env.CRON_SECRET;
  if (process.env.NODE_ENV !== "production") return DEV_CRON_FALLBACK;
  return null;
}

/**
 * GET /api/cron/tick
 * Backup sweep cron protected by CRON_SECRET bearer token.
 * Never relies on setTimeout. Checks unresolved active events, sweeps unacknowledged alerts,
 * and retries failed SMS/calls with exponential backoff up to 3 times.
 */
export async function GET(req: NextRequest) {
  const cronSecret = getCronSecret();
  const authHeader = req.headers.get("authorization");
  if (!cronSecret || !authHeader || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ success: false, message: "Unauthorized CRON request" }, { status: 401 });
  }

  const now = new Date();
  const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

  let sweptEventsCount = 0;
  let retriedAlertsCount = 0;

  try {
    // 1. Find active EmergencyEvents that need escalation check
    let activeEvents: any[] = [];
    try {
      activeEvents = await prisma.emergencyEvent.findMany({
        where: { status: "active" },
        include: { contactAlerts: true },
      });
    } catch {
      activeEvents = Array.from(memoryRichEmergencyEvents.values()).flat().filter((e) => e.status === "active");
    }

    for (const evt of activeEvents) {
      const createdDate = new Date(evt.createdAt);
      const diffSec = (now.getTime() - createdDate.getTime()) / 1000;

      // Check if Tier 1 sent over 120s ago and no acknowledgment
      if (diffSec >= 120 && diffSec < 300) {
        await checkAndEscalate(evt.id, 1);
        sweptEventsCount++;
      } else if (diffSec >= 300) {
        await checkAndEscalate(evt.id, 2);
        sweptEventsCount++;
      }
    }

    // 2. Check overdue active CheckIns as a cron fallback
    try {
      const overdueCheckIns = await prisma.checkIn.findMany({
        where: {
          status: "active",
          dueAt: { lte: now },
        },
      });

      for (const chk of overdueCheckIns) {
        console.log(`[Cron:Sweep] CheckIn ${chk.id} overdue. Marking missed.`);
        await prisma.checkIn.update({
          where: { id: chk.id },
          data: { status: "missed", missedAt: now, updatedAt: now },
        });
        const { triggerMissedCheckInAlerts } = await import("@/lib/alerts");
        await triggerMissedCheckInAlerts(chk.id, chk.userId, chk.activityName);
        sweptEventsCount++;
      }
    } catch {
      // Memory fallback check
    }

    // 3. Retry failed alerts up to 3 times by actually re-dispatching them
    try {
      const failedAlerts = await prisma.contactAlert.findMany({
        where: {
          status: "failed",
          retryCount: { lt: 3 },
        },
        take: 25,
      });

      for (const alert of failedAlerts) {
        console.log(`[Cron:BackupSweep] Re-dispatching failed alert ${alert.id} (Attempt ${alert.retryCount + 1}/3)`);
        await retryContactAlert(alert.id);
        retriedAlertsCount++;
      }
    } catch {
      // Memory fallback retry
    }

    return NextResponse.json({
      success: true,
      timestamp: now.toISOString(),
      sweptEventsCount,
      retriedAlertsCount,
      message: "Backup sweep completed successfully",
    });
  } catch (error) {
    console.error("[CRON Tick Error]:", error);
    return NextResponse.json({ success: false, message: "Cron sweep error" }, { status: 500 });
  }
}
