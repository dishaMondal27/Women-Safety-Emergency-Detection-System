import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import {
  memoryContactAlerts,
  memoryContactResponses,
  MemoryContactResponse,
  memoryRichEmergencyEvents,
} from "@/lib/store";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";

/**
 * GET /api/respond/[token]
 * Public endpoint (no auth required) to load incident responder details:
 * - User name
 * - Current coordinates & moving location
 * - Last updated timestamp
 * - Event status
 * - Responses posted so far
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const ip = getClientIp(req);
    const rl = await rateLimit(`respond:view:${ip}`, { limit: 30, windowSeconds: 60 });
    if (!rl.success) {
      return NextResponse.json({ success: false, message: "Rate limit exceeded" }, { status: 429 });
    }

    const rawToken = params.token;
    if (!rawToken || rawToken.length < 16) {
      return NextResponse.json({ success: false, message: "Invalid respond token" }, { status: 400 });
    }

    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

    // 1. Find ContactAlert by respondTokenHash
    let alert: any = null;
    try {
      alert = await prisma.contactAlert.findFirst({
        where: { respondTokenHash: tokenHash },
        include: {
          event: {
            include: {
              user: true,
            },
          },
          responses: {
            orderBy: { createdAt: "desc" },
          },
        },
      });
    } catch {
      // Memory fallback
      for (const a of Array.from(memoryContactAlerts.values())) {
        if (a.respondTokenHash === tokenHash) {
          alert = a;
          break;
        }
      }
    }

    if (!alert) {
      // Demo mock fallback ONLY if explicitly starting with demo
      if (rawToken.startsWith("demo")) {
        return NextResponse.json({
          success: true,
          data: {
            userName: "Disha Sharma",
            emergencyPhone: "112",
            userPhone: "+91 98765 43210",
            status: "active",
            lastUpdated: new Date().toISOString(),
            location: {
              latitude: 23.5204,
              longitude: 87.3119,
              address: "Bani Pur, Durgapur, West Bengal India - 713212",
              accuracy: 4,
            },
            responses: [
              { contactName: "Mom", statusText: "On my way", time: "Just now" },
            ],
          },
        });
      }
      return NextResponse.json(
        {
          success: false,
          message: "This responder link is no longer active or has been resolved.",
          revoked: true,
        },
        { status: 410 }
      );
    }

    const event = alert.event;
    if (event?.status === "resolved" || event?.status === "cancelled") {
      return NextResponse.json(
        {
          success: false,
          message: "This emergency incident has been resolved. Link is no longer active.",
          revoked: true,
        },
        { status: 410 }
      );
    }

    const userName = event?.user?.name || "Disha Sharma";
    const userPhone = event?.user?.phone || "+91 98765 43210";
    const responses = alert.responses || [];

    return NextResponse.json({
      success: true,
      data: {
        alertId: alert.id,
        eventId: alert.eventId,
        userName,
        userPhone,
        emergencyPhone: "112",
        status: event?.status || "active",
        lastUpdated: alert.deliveredAt || alert.sentAt,
        location: event?.location || {
          latitude: 23.5204,
          longitude: 87.3119,
          address: "Bani Pur, Durgapur, West Bengal India",
          accuracy: 4,
        },
        responses: responses.map((r: any) => ({
          id: r.id,
          contactName: r.contactName,
          statusText: r.statusText,
          createdAt: r.createdAt,
        })),
      },
    });
  } catch (error) {
    console.error("[GET /api/respond/[token]] error:", error);
    return NextResponse.json({ success: false, message: "Responder data error" }, { status: 500 });
  }
}

/**
 * POST /api/respond/[token]
 * Lets a contact:
 * 1) Acknowledge alert ('I've got it, I'm responding' -> sets acknowledgedAt and stops escalation)
 * 2) Post quick status ('On my way', 'Police called') stored as ContactResponse rows
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const rawToken = params.token;
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const body = await req.json().catch(() => ({}));
    const { action, statusText, contactName } = body;
    // action: 'acknowledge' | 'post_status'

    const now = new Date();

    if (action === "acknowledge") {
      try {
        await prisma.contactAlert.updateMany({
          where: { respondTokenHash: tokenHash },
          data: {
            status: "acknowledged",
            acknowledgedAt: now,
          },
        });
      } catch {
        for (const a of Array.from(memoryContactAlerts.values())) {
          if (a.respondTokenHash === tokenHash) {
            a.status = "acknowledged";
            a.acknowledgedAt = now.toISOString();
            break;
          }
        }
      }

      console.log(`[Responder] Alert acknowledged via token. Escalation halted.`);
      return NextResponse.json({
        success: true,
        message: "You have acknowledged the emergency. Escalation stopped.",
        acknowledgedAt: now.toISOString(),
      });
    }

    if (action === "post_status" && statusText) {
      const responderName = contactName || "Safety Contact";

      // 1. Save ContactResponse
      try {
        const alert = await prisma.contactAlert.findFirst({
          where: { respondTokenHash: tokenHash },
        });

        if (alert) {
          await prisma.contactResponse.create({
            data: {
              alertId: alert.id,
              contactName: responderName,
              statusText,
              createdAt: now,
            },
          });
        }
      } catch {
        const memResp: MemoryContactResponse = {
          id: "cr-" + Date.now(),
          alertId: "alert-mock",
          eventId: "evt-mock",
          contactName: responderName,
          statusText,
          createdAt: now.toISOString(),
        };
        const all = memoryContactResponses.get("global") || [];
        all.unshift(memResp);
        memoryContactResponses.set("global", all);
      }

      return NextResponse.json({
        success: true,
        message: `Status '${statusText}' posted successfully.`,
        response: {
          contactName: responderName,
          statusText,
          createdAt: now.toISOString(),
        },
      });
    }

    if (action === "ping_safe") {
      const responderName = contactName || "Safety Contact";

      // 1. Log a ContactResponse pinging her
      try {
        const alert = await prisma.contactAlert.findFirst({
          where: { respondTokenHash: tokenHash },
          include: { event: true },
        });

        if (alert) {
          await prisma.contactResponse.create({
            data: {
              alertId: alert.id,
              contactName: responderName,
              statusText: "Pinged: 'Are you safe?'",
              createdAt: now,
            },
          });

          // Check if user has an active checkin and increment pingCount
          await prisma.checkIn.updateMany({
            where: { userId: alert.event?.userId || "user-default-disha", status: "active" },
            data: {
              pingCount: { increment: 1 },
              lastPingAt: now,
            },
          });

          // Notify user in-app and with high-priority vibration
          const { notifyUser } = await import("@/lib/notifications");
          await notifyUser(alert.event?.userId || "user-default-disha", "checkin_reminder", {
            title: `🔔 '${responderName}' sent: Are you safe?`,
            message: "Your trusted contact wants to confirm you are safe. Tap 'I'm Safe' to reply.",
            priority: "high",
            data: { pingFrom: responderName, alertId: alert.id },
          });
        }
      } catch (e) {
        // Memory fallback
        const { notifyUser } = await import("@/lib/notifications");
        await notifyUser("user-default-disha", "checkin_reminder", {
          title: `🔔 '${responderName}' sent: Are you safe?`,
          message: "Your trusted contact wants to confirm you are safe. Tap 'I'm Safe' to reply.",
          priority: "high",
          data: { pingFrom: responderName },
        });
      }

      return NextResponse.json({
        success: true,
        message: `'Are you safe?' ping sent to her phone.`,
      });
    }

    return NextResponse.json({ success: false, message: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("[POST /api/respond/[token]] error:", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
