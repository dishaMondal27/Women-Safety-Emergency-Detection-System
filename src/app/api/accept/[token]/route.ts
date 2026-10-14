import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/lib/notifications";
import { memoryContacts } from "@/lib/store";

export const runtime = "nodejs";

/**
 * GET /api/accept/[token]
 * Fetches guardian invitation metadata for the public /accept/[token] page.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const token = params.token;
    if (!token) {
      return NextResponse.json(
        { success: false, message: "Invitation token is required" },
        { status: 400 }
      );
    }

    let contact: any = null;

    try {
      contact = await prisma.emergencyContact.findUnique({
        where: { consentToken: token },
        include: {
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });
    } catch {
      // Memory fallback for offline/test instances
      for (const [_, list] of Array.from(memoryContacts.entries())) {
        const found = list.find((c) => c.consentToken === token);
        if (found) {
          contact = {
            ...found,
            user: { id: found.userId, name: "SaathSure User" },
          };
          break;
        }
      }
    }

    if (!contact) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or expired guardian invitation token.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: contact.id,
        guardianName: contact.name,
        guardianPhone: contact.phone,
        userName: contact.user?.name || "SaathSure User",
        relation: contact.relation || "Emergency Contact",
        priorityTier: contact.priorityTier || 1,
        status: contact.consentStatus || "pending", // "pending" | "verified" | "declined"
        avatarUrl: contact.avatarUrl || null,
      },
    });
  } catch (err: any) {
    console.error("[GET /api/accept/[token]] Error:", err);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/accept/[token]
 * Guardian accepts or declines the invitation.
 * Updates consentStatus in database and sends notification via notifyUser.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const token = params.token;
    if (!token) {
      return NextResponse.json(
        { success: false, message: "Invitation token is required" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action; // "accept" | "decline"

    if (action !== "accept" && action !== "decline") {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid action. Must be either "accept" or "decline".',
        },
        { status: 400 }
      );
    }

    const targetStatus = action === "accept" ? "verified" : "declined";

    let contact: any = null;

    try {
      contact = await prisma.emergencyContact.findUnique({
        where: { consentToken: token },
        select: { id: true, userId: true, name: true, phone: true },
      });

      if (contact) {
        await prisma.emergencyContact.update({
          where: { consentToken: token },
          data: { consentStatus: targetStatus },
        });
      }
    } catch {
      for (const [userId, list] of Array.from(memoryContacts.entries())) {
        const found = list.find((c) => c.consentToken === token);
        if (found) {
          found.consentStatus = targetStatus;
          contact = { id: found.id, userId, name: found.name, phone: found.phone };
          break;
        }
      }
    }

    if (!contact) {
      return NextResponse.json(
        { success: false, message: "Invitation not found or expired" },
        { status: 404 }
      );
    }

    // Notify the user who sent the invite using notifyUser
    if (action === "accept") {
      await notifyUser(
        contact.userId,
        "guardian_accepted",
        "Guardian Accepted",
        `${contact.name || "A contact"} accepted your emergency guardian invitation.`
      );
    } else {
      await notifyUser(
        contact.userId,
        "guardian_declined",
        "Guardian Declined",
        `${contact.name || "A contact"} declined your emergency guardian invitation.`
      );
    }

    return NextResponse.json({
      success: true,
      status: targetStatus,
      message:
        action === "accept"
          ? "You have successfully accepted the guardian role."
          : "You have declined the guardian invitation.",
    });
  } catch (err: any) {
    console.error("[POST /api/accept/[token]] Error:", err);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}
