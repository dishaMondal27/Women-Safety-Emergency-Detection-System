import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { notifyUser } from "@/lib/notifications";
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

    // Ensure every contact has a consentToken
    for (const c of contacts) {
      if (!c.consentToken) {
        const token = crypto.randomBytes(16).toString("hex");
        c.consentToken = token;
        await prisma.emergencyContact
          .update({
            where: { id: c.id },
            data: { consentToken: token },
          })
          .catch(() => {});
      }
    }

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

    // Fetch user name for the invitation message
    let userName = "A friend";
    try {
      const u = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      });
      if (u?.name) userName = u.name;
    } catch {}

    const consentToken = crypto.randomBytes(16).toString("hex");
    const origin =
      req.nextUrl?.origin ||
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.CAP_SERVER_URL ||
      "http://localhost:3000";
    const inviteUrl = `${origin}/accept/${consentToken}`;

    // Delivery: if Twilio credentials exist in .env, send invite via SMS through server-side utility
    const { sendGuardianInviteSms } = await import("@/lib/sms");
    const smsResult = await sendGuardianInviteSms({
      to: phone,
      guardianName: name,
      userName,
      inviteUrl,
    });

    const inviteText = `Hi ${name}, ${userName} has chosen you as their emergency guardian on SaathSure. You will receive live alerts in an emergency. Tap to accept or decline: ${inviteUrl}`;
    const cleanPhone = phone.replace(/[^0-9]/g, "");
    const whatsAppUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(inviteText)}`;

    console.log(
      `[ContactConsent] Created invite for ${name} (${phone}). SMS sent: ${smsResult.sent}. Invite URL: ${inviteUrl}`
    );

    let createdContact: any = null;

    try {
      createdContact = await prisma.emergencyContact.create({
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
    } catch {
      const list = getUserMemoryContacts(userId);
      createdContact = {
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
      list.push(createdContact);
    }

    // Trigger notification for the user
    await notifyUser(
      userId,
      "guardian_added",
      "Guardian Added",
      `${name} was added as your emergency contact.`
    );

    return NextResponse.json(
      {
        success: true,
        data: createdContact,
        consentInviteSent: smsResult.sent,
        invite: {
          token: consentToken,
          inviteUrl,
          smsSent: smsResult.sent,
          whatsAppUrl,
          inviteText,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}
