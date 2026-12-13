import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, isFullUnlockSession } from "@/lib/auth";
import {
  getUserMemoryEmergencyEvents,
  memoryRichEmergencyEvents,
  StoredEmergencyEvent,
} from "@/lib/store";
import { notifyUser } from "@/lib/notifications";
import { z } from "zod";

export const runtime = "nodejs";

const CreateEventSchema = z.object({
  type: z.enum([
    "sos",
    "detected-fall",
    "inactivity",
    "location-jump",
    "missed-checkin",
    "duress",
  ]),
  isSilent: z.boolean().optional().default(false),
  location: z
    .object({
      latitude: z.number(),
      longitude: z.number(),
      address: z.string().optional(),
      accuracy: z.number().optional(),
      speed: z.number().optional(),
    })
    .optional(),
  details: z
    .object({
      contactsNotified: z.array(z.any()).optional(),
      acknowledgedBy: z.array(z.any()).optional(),
      audioUrl: z.string().optional(),
      report: z.string().optional(),
      notes: z.string().optional(),
      locationTrail: z.array(z.any()).optional(),
    })
    .optional(),
});

/**
 * GET /api/emergency/events
 * Returns emergency events history for the user.
 * Query parameter: ?unlocked=true/false
 * If unlocked is false (or omitted), events with isSilent === true are stripped/hidden
 * until the user unlocks with normal PIN/password.
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const { searchParams } = new URL(req.url);
    const isUnlocked = isFullUnlockSession(req, userId);
    const typeFilter = searchParams.get("type"); // optional: 'sos', 'detected-fall', etc.

    let events: any[] = [];
    try {
      events = await prisma.emergencyEvent.findMany({
        where: {
          userId,
          ...(typeFilter ? { type: typeFilter } : {}),
        },
        orderBy: { createdAt: "desc" },
      });
    } catch {
      // In-memory fallback
      events = getUserMemoryEmergencyEvents(userId);
      if (typeFilter) {
        events = events.filter((e) => e.type === typeFilter);
      }
    }

    // Hide events where isSilent is true until the user has unlocked the app with normal PIN/password
    const filteredEvents = events.filter((event) => {
      if (event.isSilent && !isUnlocked) {
        return false;
      }
      return true;
    });

    return NextResponse.json({
      success: true,
      data: filteredEvents,
      isUnlocked,
      totalCount: events.length,
      visibleCount: filteredEvents.length,
    });
  } catch (error) {
    console.error("[GET /api/emergency/events] error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch emergency history" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/emergency/events
 * Creates a new EmergencyEvent and triggers notifyUser()
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();
    const parsed = CreateEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid emergency event data", errors: parsed.error.format() },
        { status: 400 }
      );
    }

    const { type, isSilent, location, details } = parsed.data;
    const eventId = "evt-" + Date.now();
    const now = new Date();

    let createdRecord: any = null;
    try {
      createdRecord = await prisma.emergencyEvent.create({
        data: {
          id: eventId,
          userId,
          type,
          status: "active",
          isSilent,
          location: location as any,
          details: details as any,
          createdAt: now,
        },
      });
    } catch {
      const list = getUserMemoryEmergencyEvents(userId);
      const newEvt: StoredEmergencyEvent = {
        id: eventId,
        userId,
        type,
        status: "active",
        isSilent,
        location: location || null,
        details: details || null,
        createdAt: now.toISOString(),
      };
      list.unshift(newEvt);
      memoryRichEmergencyEvents.set(userId, list);
      createdRecord = newEvt;
    }

    // Trigger central notifyUser utility if not silent
    if (!isSilent) {
      const typeDisplay =
        type === "sos"
          ? "SOS Panic Alarm"
          : type === "detected-fall"
          ? "Fall Detected"
          : type === "inactivity"
          ? "Inactivity Alert"
          : type === "location-jump"
          ? "Location Anomaly"
          : type === "missed-checkin"
          ? "Missed Check-in"
          : "Duress Alarm";

      await notifyUser(userId, "emergency_alert", {
        title: `🚨 Emergency Alert: ${typeDisplay}`,
        message: `An emergency event (${typeDisplay}) was recorded. Emergency circle notified.`,
        eventId,
        priority: "critical",
        data: { location, type },
      });
    }

    return NextResponse.json(
      {
        success: true,
        message: "Emergency event recorded successfully",
        data: createdRecord,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/emergency/events] error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to record emergency event" },
      { status: 500 }
    );
  }
}
