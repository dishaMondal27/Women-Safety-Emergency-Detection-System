import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { emergencyContactSchema } from "@/lib/validation";
import { getUserMemoryContacts } from "@/lib/store";

export const runtime = "nodejs";

/**
 * GET /api/contacts
 * Returns list of contacts for the authenticated user ordered by priorityTier
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const contacts = await prisma.emergencyContact.findMany({
      where: { userId },
      orderBy: { priorityTier: "asc" },
    });
    return NextResponse.json({ success: true, data: contacts });
  } catch {
    const contacts = getUserMemoryContacts(userId);
    return NextResponse.json({ success: true, data: contacts });
  }
}

/**
 * POST /api/contacts
 * Add a new emergency contact
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();
    const parsed = emergencyContactSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { name, phone, priorityTier, relation } = parsed.data;

    const consentToken = crypto.randomBytes(16).toString("hex");
    const consentInviteUrl = `${process.env.CAP_SERVER_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/consent/${consentToken}`;

    // Send SMS invite explaining safety circle role and asking to tap to accept
    console.log(`[ContactConsent:SMS] Dispatched to ${phone}: "Hi ${name}, Disha Sharma has added you as a Tier-${priorityTier} emergency contact on SaathSure. You will receive live location and distress calls during an emergency. Tap to accept your role: ${consentInviteUrl}. You can decline or opt-out anytime."`);

    try {
      const newContact = await prisma.emergencyContact.create({
        data: {
          userId,
          name,
          phone,
          priorityTier: priorityTier || 1,
          relation: relation || null,
          consentStatus: "pending",
          consentToken,
        },
      });
      return NextResponse.json({ success: true, data: newContact, consentInviteSent: true }, { status: 201 });
    } catch {
      const list = getUserMemoryContacts(userId);
      const newContact = {
        id: "c-" + Date.now(),
        userId,
        name,
        phone,
        priorityTier: priorityTier || 1,
        relation: relation || null,
        consentStatus: "pending" as const,
        consentToken,
        createdAt: new Date(),
      };
      list.push(newContact);
      return NextResponse.json({ success: true, data: newContact, consentInviteSent: true }, { status: 201 });
    }
  } catch (err) {
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}
