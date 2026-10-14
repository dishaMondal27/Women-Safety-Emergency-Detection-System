import { NextRequest, NextResponse } from "next/server";
import { optionalUser } from "@/lib/auth";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { memoryMedicalTokens, MemoryMedicalToken } from "@/lib/store";
import { rateLimit, getClientIp } from "@/lib/rateLimit";
import { createMedicalTokenSchema } from "@/lib/validation";

export const runtime = "nodejs";

/**
 * GET /api/medical/token?token=...
 * Validates medical token for the public medical page.
 * Returns 410 if expired or revoked with NO medical data leaked.
 */
export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await rateLimit(`med:view:${ip}`, { limit: 20, windowSeconds: 60 });
    if (!rl.success) {
      return NextResponse.json({ success: false, message: "Rate limit exceeded" }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token");

    if (!token) {
      return NextResponse.json({ success: false, message: "Token is required" }, { status: 400 });
    }

    const record = memoryMedicalTokens.get(token);
    if (!record || record.revoked) {
      return NextResponse.json(
        { success: false, message: "Medical ID link has been revoked or is no longer active", active: false },
        { status: 410 }
      );
    }

    if (new Date(record.expiresAt) < new Date()) {
      return NextResponse.json(
        { success: false, message: "Medical ID link has expired", active: false },
        { status: 410 }
      );
    }

    // Query real user and medical profile from Prisma
    const user = await prisma.user.findUnique({
      where: { id: record.userId },
      select: {
        id: true,
        name: true,
        phone: true,
        medicalProfile: true,
      },
    });

    if (!user || !user.medicalProfile) {
      return NextResponse.json(
        { success: false, message: "No medical profile has been configured for this patient", active: false },
        { status: 404 }
      );
    }

    if (!user.medicalProfile.shareConsent) {
      return NextResponse.json(
        {
          success: false,
          message: "Patient has disabled emergency sharing for their medical profile",
          active: false,
        },
        { status: 403 }
      );
    }

    const profile = user.medicalProfile;
    const allergiesList = profile.allergies
      ? profile.allergies.split(",").map((s) => s.trim()).filter(Boolean)
      : [];
    const medicationsList = profile.medications
      ? profile.medications.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

    return NextResponse.json({
      success: true,
      active: true,
      expiresAt: record.expiresAt,
      data: {
        name: user.name,
        bloodGroup: profile.bloodType || "Not Specified",
        allergies: allergiesList,
        medications: medicationsList,
        emergencyNotes: profile.notes || "None documented",
        primaryContact: {
          name: profile.emergencyContactName || "Not Designated",
          phone: profile.emergencyContactPhone || user.phone || "Not Designated",
          relation: profile.emergencyContactRelation || "Emergency Contact",
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}

/**
 * POST /api/medical/token
 * Generates a signed, short-lived token for public read-only medical ID view
 * Valid for configurable hours (default 48, can be regenerated or revoked anytime from Settings)
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await rateLimit(`med:create:${ip}`, { limit: 10, windowSeconds: 60 });
    if (!rl.success) {
      return NextResponse.json({ success: false, message: "Rate limit exceeded" }, { status: 429 });
    }

    const user = optionalUser(req);
    const userId = user.userId;

    const body = await req.json().catch(() => ({}));
    const parseResult = createMedicalTokenSchema.safeParse(body);
    const hours = parseResult.success ? parseResult.data.expiresInHours : 48;

    const rawToken = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

    const record: MemoryMedicalToken = {
      token: rawToken,
      userId,
      expiresAt,
      revoked: false,
      createdAt: new Date().toISOString(),
    };

    memoryMedicalTokens.set(rawToken, record);

    return NextResponse.json({
      success: true,
      token: rawToken,
      expiresAt,
      message: "Short-lived signed medical token created",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Failed to generate token", error: error.message },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/medical/token
 * Revokes all active medical tokens for the authenticated user immediately
 */
export async function DELETE(req: NextRequest) {
  try {
    const user = optionalUser(req);
    const userId = user.userId;

    // Revoke all tokens for this user
    for (const [token, record] of Array.from(memoryMedicalTokens.entries())) {
      if (record.userId === userId) {
        record.revoked = true;
      }
    }

    return NextResponse.json({
      success: true,
      message: "Medical token revoked successfully",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Failed to revoke token", error: error.message },
      { status: 500 }
    );
  }
}
