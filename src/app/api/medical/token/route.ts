import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { requireUser } from "@/lib/auth";
import { generateMedicalToken, verifyMedicalToken } from "@/lib/jwt";
import { prisma } from "@/lib/prisma";
import { memoryMedicalTokens, MemoryMedicalToken } from "@/lib/store";
import { rateLimit, getClientIp } from "@/lib/rateLimit";
import { createMedicalTokenSchema } from "@/lib/validation";
import { recordEvidenceAuditLog } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * GET /api/medical/token?token=...
 * Validates signed medical token against PostgreSQL revocation state (with memory fallback).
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

    let userId = "";
    let tokenJti: string | null = null;
    let expiresAt = "";

    // 1. Try signed JWT verification first
    try {
      const decoded = verifyMedicalToken(token);
      userId = decoded.sub;
      tokenJti = decoded.jti;
      expiresAt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
    } catch {
      // 2. Fallback to memoryMedicalTokens for legacy hex tokens or offline dev
      const memRec = memoryMedicalTokens.get(token);
      if (!memRec || memRec.revoked) {
        return NextResponse.json(
          { success: false, message: "Medical ID link has been revoked or is no longer active", active: false },
          { status: 410 }
        );
      }
      if (new Date(memRec.expiresAt) < new Date()) {
        return NextResponse.json(
          { success: false, message: "Medical ID link has expired", active: false },
          { status: 410 }
        );
      }
      userId = memRec.userId;
      expiresAt = memRec.expiresAt;
    }

    // Query real user and medical profile from PostgreSQL
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        phone: true,
        medicalId: true,
        medicalProfile: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Medical ID link is no longer active", active: false },
        { status: 410 }
      );
    }

    // Check PostgreSQL revocation / active JTI if token is a signed JWT
    if (tokenJti) {
      const medJson =
        user.medicalId && typeof user.medicalId === "object" && !Array.isArray(user.medicalId)
          ? (user.medicalId as Record<string, any>)
          : {};

      const memRec = memoryMedicalTokens.get(token);
      if (memRec?.revoked) {
        return NextResponse.json(
          { success: false, message: "Medical ID link has been revoked or is no longer active", active: false },
          { status: 410 }
        );
      }

      if (medJson.activeMedicalTokenJti !== undefined && medJson.activeMedicalTokenJti !== tokenJti) {
        return NextResponse.json(
          { success: false, message: "Medical ID link has been revoked or superseded", active: false },
          { status: 410 }
        );
      }

      if (medJson.medicalTokenExpiresAt) {
        expiresAt = medJson.medicalTokenExpiresAt;
      }
    }

    if (!user.medicalProfile) {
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

    await recordEvidenceAuditLog({
      userId: user.id,
      resourceType: "medical_id",
      resourceId: tokenJti || token.slice(0, 16),
      accessedBy: "Emergency Responder / QR Viewer",
      accessorRole: "doctor_qr",
      action: "view_medical",
      ipAddress: ip,
      userAgent: req.headers.get("user-agent") || undefined,
    });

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
      expiresAt,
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
  } catch {
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}

/**
 * POST /api/medical/token
 * Generates a signed, short-lived token for public read-only medical ID view
 * and stores its active JTI in PostgreSQL for cross-instance revocation.
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const ip = getClientIp(req);
    const rl = await rateLimit(`med:create:${ip}`, { limit: 10, windowSeconds: 60 });
    if (!rl.success) {
      return NextResponse.json({ success: false, message: "Rate limit exceeded" }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const parseResult = createMedicalTokenSchema.safeParse(body);
    const hours = parseResult.success ? parseResult.data.expiresInHours : 48;

    const jti = crypto.randomBytes(16).toString("hex");
    const rawToken = generateMedicalToken(userId, jti, hours);
    const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { medicalId: true },
      });
      if (user) {
        const currentMed =
          user.medicalId && typeof user.medicalId === "object" && !Array.isArray(user.medicalId)
            ? (user.medicalId as Record<string, any>)
            : {};
        await prisma.user.update({
          where: { id: userId },
          data: {
            medicalId: {
              ...currentMed,
              activeMedicalToken: rawToken,
              activeMedicalTokenJti: jti,
              medicalTokenExpiresAt: expiresAt,
              medicalTokenRevokedAt: null,
            },
          },
        });
      }
    } catch {}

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
 * Revokes all active medical tokens for the authenticated user immediately in DB and memory.
 */
export async function DELETE(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { medicalId: true },
      });
      if (user) {
        const currentMed =
          user.medicalId && typeof user.medicalId === "object" && !Array.isArray(user.medicalId)
            ? (user.medicalId as Record<string, any>)
            : {};
        await prisma.user.update({
          where: { id: userId },
          data: {
            medicalId: {
              ...currentMed,
              activeMedicalToken: null,
              activeMedicalTokenJti: null,
              medicalTokenRevokedAt: new Date().toISOString(),
            },
          },
        });
      }
    } catch {}

    for (const [, record] of Array.from(memoryMedicalTokens.entries())) {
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
