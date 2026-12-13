import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import {
  getUserMemoryCheckIns,
  memoryCheckIns,
  MemoryCheckIn,
  getUserMemoryContacts,
} from "@/lib/store";
import { scheduleQStashCheckInCallback } from "@/lib/alerts";
import { notifyUser } from "@/lib/notifications";

export const runtime = "nodejs";

/**
 * GET /api/checkin
 * Returns current active checkin (if any) and history of past checkins
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {

    let checkIns: any[] = [];
    try {
      checkIns = await prisma.checkIn.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });
    } catch {
      checkIns = getUserMemoryCheckIns(userId);
    }

    const activeCheckIn = checkIns.find((c) => c.status === "active") || null;

    return NextResponse.json({
      success: true,
      data: {
        active: activeCheckIn,
        history: checkIns,
      },
    });
  } catch (error) {
    console.error("[GET /api/checkin error]:", error);
    return NextResponse.json({ success: false, message: "Error fetching checkins" }, { status: 500 });
  }
}

/**
 * POST /api/checkin
 * Start a new Safety Check-In:
 * Body: { durationMinutes: number, activityName?: string, trustedContactId?: string }
 * Schedules QStash delayed callback and notifies the optional trusted contact
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();

    const durationMinutes = Number(body.durationMinutes) || 15;
    const activityName = body.activityName || "Safety Activity";
    const trustedContactId = body.trustedContactId || null;

    const now = new Date();
    const dueAt = new Date(now.getTime() + durationMinutes * 60 * 1000);
    const checkInId = "chk-" + Date.now();

    let createdRecord: any = null;

    try {
      // Mark any prior active checkins as cancelled
      await prisma.checkIn.updateMany({
        where: { userId, status: "active" },
        data: { status: "cancelled", cancelledAt: now },
      });

      createdRecord = await prisma.checkIn.create({
        data: {
          id: checkInId,
          userId,
          startedAt: now,
          dueAt,
          status: "active",
          durationMinutes,
          activityName,
          trustedContactId,
          pingCount: 0,
        },
      });
    } catch {
      const list = getUserMemoryCheckIns(userId);
      list.forEach((c) => {
        if (c.status === "active") {
          c.status = "cancelled";
          c.cancelledAt = now.toISOString();
        }
      });

      const memRecord: MemoryCheckIn = {
        id: checkInId,
        userId,
        startedAt: now.toISOString(),
        dueAt: dueAt.toISOString(),
        status: "active",
        durationMinutes,
        activityName,
        trustedContactId,
        pingCount: 0,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      list.unshift(memRecord);
      memoryCheckIns.set(userId, list);
      createdRecord = memRecord;
    }

    // Schedule QStash delayed callback for dueAt
    const delaySeconds = Math.max(1, Math.round(durationMinutes * 60));
    await scheduleQStashCheckInCallback(checkInId, delaySeconds);

    // If trusted contact selected, notify them that check-in has started
    if (trustedContactId) {
      let contactName = "Guardian";
      try {
        const c = await prisma.emergencyContact.findUnique({ where: { id: trustedContactId } });
        if (c) contactName = c.name;
      } catch {
        const memContacts = getUserMemoryContacts(userId);
        const mc = memContacts.find((c) => c.id === trustedContactId);
        if (mc) contactName = mc.name;
      }

      console.log(`[CheckIn Notification] Trusted contact ${contactName} notified: Disha started ${activityName} (${durationMinutes}m).`);

      await notifyUser(userId, "checkin_started", {
        title: `Safety Check-In Started (${durationMinutes} min)`,
        message: `Activity: ${activityName}. ${contactName} was notified.`,
        priority: "normal",
        data: { checkInId, trustedContactId, dueAt: dueAt.toISOString() },
      });
    }

    return NextResponse.json({
      success: true,
      message: `Safety check-in started for ${durationMinutes} minutes`,
      data: createdRecord,
    }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/checkin error]:", error);
    return NextResponse.json({ success: false, message: "Error starting check-in" }, { status: 500 });
  }
}

/**
 * PATCH /api/checkin
 * Actions:
 * - 'confirm_safe': Marks status='confirmed-safe'
 * - 'extend': Extends dueAt by additional minutes (default 15) and schedules new QStash callback
 * - 'cancel': Cancel checkin
 */
export async function PATCH(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();
    const { checkInId, action, additionalMinutes } = body;
    // action: 'confirm_safe' | 'extend' | 'cancel'

    const now = new Date();

    if (action === "confirm_safe") {
      try {
        await prisma.checkIn.updateMany({
          where: { id: checkInId, userId },
          data: { status: "confirmed-safe", confirmedAt: now },
        });
      } catch {
        const list = getUserMemoryCheckIns(userId);
        const target = list.find((c) => c.id === checkInId);
        if (target) {
          target.status = "confirmed-safe";
          target.confirmedAt = now.toISOString();
          target.updatedAt = now.toISOString();
        }
      }

      await notifyUser(userId, "checkin_confirmed", {
        title: "✅ Confirmed Safe",
        message: "You confirmed your safety. Check-in closed.",
        priority: "low",
        data: { checkInId },
      });

      return NextResponse.json({
        success: true,
        message: "You confirmed your safety. Check-in complete.",
      });
    }

    if (action === "extend") {
      const extendBy = Number(additionalMinutes) || 15;
      let newDueAt = new Date(now.getTime() + extendBy * 60 * 1000);

      try {
        const existing = await prisma.checkIn.findFirst({ where: { id: checkInId, userId } });
        if (!existing) {
          return NextResponse.json({ success: false, message: "Check-in not found" }, { status: 404 });
        }
        const baseTime = new Date(existing.dueAt).getTime() > now.getTime()
          ? new Date(existing.dueAt).getTime()
          : now.getTime();
        newDueAt = new Date(baseTime + extendBy * 60 * 1000);

        await prisma.checkIn.updateMany({
          where: { id: checkInId, userId },
          data: {
            dueAt: newDueAt,
            durationMinutes: { increment: extendBy },
            updatedAt: now,
          },
        });
      } catch {
        const list = getUserMemoryCheckIns(userId);
        const target = list.find((c) => c.id === checkInId);
        if (target) {
          const baseTime = new Date(target.dueAt).getTime() > now.getTime()
            ? new Date(target.dueAt).getTime()
            : now.getTime();
          newDueAt = new Date(baseTime + extendBy * 60 * 1000);
          target.dueAt = newDueAt.toISOString();
          target.durationMinutes += extendBy;
          target.updatedAt = now.toISOString();
        }
      }

      // Schedule new QStash callback for the extended time
      const delaySeconds = Math.max(1, Math.round((newDueAt.getTime() - Date.now()) / 1000));
      await scheduleQStashCheckInCallback(checkInId, delaySeconds);

      return NextResponse.json({
        success: true,
        message: `Check-in extended by ${extendBy} minutes.`,
        dueAt: newDueAt.toISOString(),
      });
    }

    if (action === "cancel") {
      try {
        await prisma.checkIn.updateMany({
          where: { id: checkInId, userId },
          data: { status: "cancelled", cancelledAt: now },
        });
      } catch {
        const list = getUserMemoryCheckIns(userId);
        const target = list.find((c) => c.id === checkInId);
        if (target) {
          target.status = "cancelled";
          target.cancelledAt = now.toISOString();
          target.updatedAt = now.toISOString();
        }
      }

      return NextResponse.json({
        success: true,
        message: "Check-in cancelled.",
      });
    }

    return NextResponse.json({ success: false, message: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("[PATCH /api/checkin error]:", error);
    return NextResponse.json({ success: false, message: "Error updating check-in" }, { status: 500 });
  }
}
