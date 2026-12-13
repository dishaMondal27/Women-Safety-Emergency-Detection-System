import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { generateMedicalToken } from "@/lib/jwt";
import { medicalProfileSchema } from "@/lib/validation";
import { memoryMedicalTokens } from "@/lib/store";

export const runtime = "nodejs";

/**
 * GET /api/medical
 * Returns the current authenticated user's MedicalProfile and active QR token.
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const [profile, user] = await Promise.all([
      prisma.medicalProfile.findUnique({
        where: { userId },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, phone: true, email: true, medicalId: true },
      }),
    ]);

    const medJson =
      user?.medicalId && typeof user.medicalId === "object" && !Array.isArray(user.medicalId)
        ? { ...(user.medicalId as Record<string, any>) }
        : {};

    // Reuse active non-expired token stored on user.medicalId if present
    let activeToken = "";
    const existingExp = medJson.medicalTokenExpiresAt
      ? new Date(medJson.medicalTokenExpiresAt).getTime()
      : 0;

    if (
      typeof medJson.activeMedicalToken === "string" &&
      medJson.activeMedicalToken &&
      existingExp > Date.now()
    ) {
      activeToken = medJson.activeMedicalToken;
    }

    if (!activeToken) {
      const jti = crypto.randomBytes(16).toString("hex");
      const expiresAt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
      activeToken = generateMedicalToken(userId, jti, 48);

      if (user) {
        await prisma.user
          .update({
            where: { id: userId },
            data: {
              medicalId: {
                ...medJson,
                activeMedicalToken: activeToken,
                activeMedicalTokenJti: jti,
                medicalTokenExpiresAt: expiresAt,
                medicalTokenRevokedAt: null,
              },
            },
          })
          .catch(() => {});
      }

      memoryMedicalTokens.set(activeToken, {
        token: activeToken,
        userId,
        expiresAt,
        revoked: false,
        createdAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        profile,
        userName: user?.name || "Patient",
        userPhone: user?.phone || null,
        token: activeToken,
      },
    });
  } catch (err: any) {
    // Fallback to memoryMedicalTokens if database is unavailable
    let activeToken = "";
    for (const [t, r] of Array.from(memoryMedicalTokens.entries())) {
      if (r.userId === userId && !r.revoked && new Date(r.expiresAt) > new Date()) {
        activeToken = t;
        break;
      }
    }
    if (!activeToken) {
      const jti = crypto.randomBytes(16).toString("hex");
      activeToken = generateMedicalToken(userId, jti, 48);
      memoryMedicalTokens.set(activeToken, {
        token: activeToken,
        userId,
        expiresAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        revoked: false,
        createdAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        profile: null,
        userName: auth.user.email.split("@")[0] || "Patient",
        userPhone: null,
        token: activeToken,
      },
    });
  }
}

/**
 * POST /api/medical
 * Creates or updates the current authenticated user's MedicalProfile.
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();
    const parsed = medicalProfileSchema.safeParse(body);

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

    const data = parsed.data;

    const profile = await prisma.medicalProfile.upsert({
      where: { userId },
      create: {
        userId,
        bloodType: data.bloodType?.trim() || null,
        allergies: data.allergies?.trim() || null,
        medications: data.medications?.trim() || null,
        notes: data.notes?.trim() || null,
        emergencyContactName: data.emergencyContactName?.trim() || null,
        emergencyContactRelation: data.emergencyContactRelation?.trim() || null,
        emergencyContactPhone: data.emergencyContactPhone?.trim() || null,
        shareConsent: data.shareConsent ?? false,
      },
      update: {
        bloodType: data.bloodType?.trim() || null,
        allergies: data.allergies?.trim() || null,
        medications: data.medications?.trim() || null,
        notes: data.notes?.trim() || null,
        emergencyContactName: data.emergencyContactName?.trim() || null,
        emergencyContactRelation: data.emergencyContactRelation?.trim() || null,
        emergencyContactPhone: data.emergencyContactPhone?.trim() || null,
        shareConsent: data.shareConsent ?? false,
      },
    });

    return NextResponse.json({
      success: true,
      data: profile,
      message: "Medical profile saved successfully",
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to save medical profile" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/medical
 * Alias to POST for updating MedicalProfile
 */
export async function PUT(req: NextRequest) {
  return POST(req);
}
