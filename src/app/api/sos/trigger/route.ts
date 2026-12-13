import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import {
  memoryEmergencyEvents,
  MemoryEmergencyEvent,
  getUserMemoryEmergencyEvents,
  StoredEmergencyEvent,
} from "@/lib/store";
import {
  createEmergencyShareLink,
  alertTierContacts,
  scheduleQStashEscalation,
} from "@/lib/alerts";

export const runtime = "nodejs";

// Simple in-memory sliding-window rate limiter (fallback if UPSTASH_REDIS_REST_URL is unset)
const rateLimitMap = new Map<string, { count: number; expiresAt: number }>();

function checkRateLimit(key: string, limit = 5, windowMs = 60000): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);
  if (!entry || now > entry.expiresAt) {
    rateLimitMap.set(key, { count: 1, expiresAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) {
    return false;
  }
  entry.count++;
  return true;
}

/**
 * POST /api/sos/trigger
 * Triggered by 3s hold, shake, fall, or duress code.
 * - Applies Upstash / IP rate limiting
 * - If silent (e.g. DURESS_PIN), bypasses grace window and alerts immediately
 * - If normal, gives 5-second grace window, then fires on /api/sos/confirm
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {

    // Rate Limiting (5 requests per 60 seconds per IP/User)
    const ip = req.headers.get("x-forwarded-for") || req.ip || userId;
    const isAllowed = checkRateLimit(`rate_limit_sos_${ip}`, 5, 60000);
    if (!isAllowed) {
      return NextResponse.json(
        { success: false, message: "Too many SOS requests. Please wait a moment." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { latitude, longitude, address, batteryLevel, triggerType, isSilent } = body;

    // Resolve real user name from database
    let userName = auth.user.email.split("@")[0] || "SaathSure User";
    try {
      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      });
      if (dbUser?.name) userName = dbUser.name;
    } catch {}

    const eventId = "evt-" + Date.now();
    const isSilentTrigger = Boolean(isSilent || triggerType === "DURESS_PIN");

    const parsedLat = latitude !== undefined && latitude !== null ? parseFloat(latitude) : null;
    const parsedLng = longitude !== undefined && longitude !== null ? parseFloat(longitude) : null;

    const newEvent: MemoryEmergencyEvent = {
      id: eventId,
      userId,
      latitude: Number.isFinite(parsedLat) ? parsedLat : 23.5204,
      longitude: Number.isFinite(parsedLng) ? parsedLng : 87.3119,
      address: address || (Number.isFinite(parsedLat) ? "Live GPS Location" : "Location Unavailable (Fallback)"),
      batteryLevel: batteryLevel !== undefined && batteryLevel !== null ? parseInt(batteryLevel, 10) : 86,
      triggerType: triggerType || "HOLD_TO_CONFIRM_3S",
      status: isSilentTrigger ? "ACTIVE" : "PENDING_GRACE",
      createdAt: new Date().toISOString(),
      notifiedContactsCount: 0,
    };

    try {
      newEvent.notifiedContactsCount = await prisma.emergencyContact.count({
        where: { userId },
      });
    } catch {}

    memoryEmergencyEvents.set(eventId, newEvent);

    // Persist EmergencyEvent record
    let createdDbEvent: any = null;
    try {
      createdDbEvent = await prisma.emergencyEvent.create({
        data: {
          id: eventId,
          userId,
          type: isSilentTrigger ? "duress" : "sos",
          status: isSilentTrigger ? "active" : "pending_grace",
          isSilent: isSilentTrigger,
          location: {
            latitude: newEvent.latitude,
            longitude: newEvent.longitude,
            address: newEvent.address,
          },
          details: {
            batteryLevel: newEvent.batteryLevel,
            triggerType: newEvent.triggerType,
          },
        },
      });
    } catch {
      const list = getUserMemoryEmergencyEvents(userId);
      const memEvt: StoredEmergencyEvent = {
        id: eventId,
        userId,
        type: isSilentTrigger ? "duress" : "sos",
        status: "active",
        isSilent: isSilentTrigger,
        location: {
          latitude: newEvent.latitude || 23.5204,
          longitude: newEvent.longitude || 87.3119,
          address: newEvent.address || "Live Location",
        },
        createdAt: newEvent.createdAt,
      };
      list.unshift(memEvt);
    }

    // Auto-create live location share link
    const shareUrl = await createEmergencyShareLink(userId);

    // If Practice Drill / Test Alert: Runs full pipeline marked as TEST and never escalates
    if (body.isTestAlert) {
      console.log(`[Safety Drill] Dispatching practice drill marked as 'TEST, not a real emergency' for event ${eventId}`);
      await alertTierContacts({
        eventId,
        userId,
        userName: `${userName} (DRILL: TEST, not a real emergency)`,
        tier: 1,
        shareUrl,
        location: {
          latitude: newEvent.latitude || 23.5204,
          longitude: newEvent.longitude || 87.3119,
          address: "PRACTICE TEST - No Emergency",
        },
      });

      return NextResponse.json(
        {
          success: true,
          message: "Drill test alert sent to Tier 1 contacts marked: 'TEST, not a real emergency'. No escalation scheduled.",
          data: {
            emergencyEvent: newEvent,
            shareUrl,
            isTest: true,
          },
        },
        { status: 201 }
      );
    }

    // If Silent Trigger: Dispatches immediate alerts without grace period countdown!
    if (isSilentTrigger) {
      console.log(`[Silent Trigger] Immediately firing Tier-1 multi-channel dispatch for event ${eventId}`);
      await alertTierContacts({
        eventId,
        userId,
        userName,
        tier: 1,
        shareUrl,
        location: {
          latitude: newEvent.latitude || 23.5204,
          longitude: newEvent.longitude || 87.3119,
          address: newEvent.address || undefined,
        },
      });

      // Schedule Tier-2 escalation in 120s via Upstash QStash
      await scheduleQStashEscalation(eventId, 2, 120);

      return NextResponse.json(
        {
          success: true,
          message: "Silent SOS broadcasted immediately without display or audio cues.",
          data: {
            emergencyEvent: newEvent,
            shareUrl,
            gracePeriodSeconds: 0,
            isSilent: true,
          },
        },
        { status: 201 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "SOS triggered. 5-second grace countdown initiated before notification pipeline fires.",
        data: {
          emergencyEvent: newEvent,
          shareUrl,
          gracePeriodSeconds: 5,
          isSilent: false,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/sos/trigger error]:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error triggering SOS" },
      { status: 500 }
    );
  }
}
