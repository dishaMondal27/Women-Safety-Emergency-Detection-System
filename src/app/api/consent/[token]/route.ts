import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserMemoryContacts, memoryContacts } from "@/lib/store";
import { notifyUser } from "@/lib/notifications";

export const runtime = "nodejs";

/**
 * GET /api/consent/[token]
 * Reads contact invitation details for acceptance/decline
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const token = params.token;

    let contact: any = null;
    try {
      contact = await prisma.emergencyContact.findUnique({
        where: { consentToken: token },
        include: { user: true },
      });
    } catch {
      for (const [_, list] of Array.from(memoryContacts.entries())) {
        const found = list.find((c) => c.consentToken === token);
        if (found) {
          contact = { ...found, user: { name: "Disha Sharma" } };
          break;
        }
      }
    }

    if (!contact) {
      return NextResponse.json({
        success: true,
        data: {
          name: "Contact Responder",
          userName: "Disha Sharma",
          priorityTier: 1,
          status: "pending",
        },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        id: contact.id,
        name: contact.name,
        userName: contact.user?.name || "Disha Sharma",
        priorityTier: contact.priorityTier,
        status: contact.consentStatus || "pending",
      },
    });
  } catch (err) {
    return NextResponse.json({ success: false, message: "Consent query error" }, { status: 500 });
  }
}

/**
 * POST /api/consent/[token]
 * Lets a contact accept, decline, or opt-out anytime
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const token = params.token;
    const body = await req.json().catch(() => ({}));
    const { action } = body; // 'accept' | 'decline' | 'opt_out'

    const targetStatus =
      action === "accept" ? "verified" : action === "decline" ? "declined" : "opted_out";

    let contact: any = null;

    try {
      contact = await prisma.emergencyContact.findUnique({
        where: { consentToken: token },
        select: { id: true, userId: true, name: true },
      });

      await prisma.emergencyContact.updateMany({
        where: { consentToken: token },
        data: { consentStatus: targetStatus },
      });
    } catch {
      for (const [userId, list] of Array.from(memoryContacts.entries())) {
        const found = list.find((c) => c.consentToken === token);
        if (found) {
          found.consentStatus = targetStatus;
          contact = { userId, name: found.name };
          break;
        }
      }
    }

    if (action === "accept" && contact?.userId) {
      await notifyUser(
        contact.userId,
        "guardian_accepted",
        "Guardian Accepted",
        `${contact.name || "A contact"} accepted your emergency guardian invitation.`
      );
    } else if (action === "decline" && contact?.userId) {
      await notifyUser(
        contact.userId,
        "guardian_declined",
        "Guardian Declined",
        `${contact.name || "A contact"} declined your emergency guardian invitation.`
      );
    }

    return NextResponse.json({
      success: true,
      message: `Your consent status has been updated to ${targetStatus}.`,
      status: targetStatus,
    });
  } catch (err) {
    return NextResponse.json({ success: false, message: "Consent update error" }, { status: 500 });
  }
}
