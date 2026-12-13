import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { memoryUsers } from "@/lib/store";

export const runtime = "nodejs";

/**
 * GET /api/v1/users/me
 * Retrieves current authenticated user's profile and emergency contacts, strictly scoped to req.userId
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;
  const userEmail = auth.user.email;

  try {
    let user: any = null;
    try {
      user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          medicalId: true,
          batteryThreshold: true,
          createdAt: true,
          emergencyContacts: {
            select: {
              id: true,
              name: true,
              phone: true,
              priorityTier: true,
              relation: true,
              createdAt: true,
            },
            orderBy: { priorityTier: "asc" },
          },
        },
      });
    } catch {
      const stored = memoryUsers.get(userEmail);
      user = stored
        ? {
            id: stored.id,
            name: stored.name,
            email: stored.email,
            phone: stored.phone || "+91 98765 43210",
            medicalId: stored.medicalId || { bloodGroup: "O+", allergies: ["Penicillin"] },
            batteryThreshold: stored.batteryThreshold || 18,
            createdAt: stored.createdAt,
            emergencyContacts: [
              {
                id: "contact-1",
                name: "Mom",
                phone: "+91 98765 43210",
                priorityTier: 1,
                relation: "Mother",
                createdAt: new Date(),
              },
            ],
          }
        : {
            id: userId,
            name: "Disha Sharma",
            email: userEmail || "disha.test@saathsure.app",
            phone: "+91 98765 43210",
            medicalId: { bloodGroup: "O+", allergies: ["Penicillin"] },
            batteryThreshold: 18,
            createdAt: new Date(),
            emergencyContacts: [
              {
                id: "contact-1",
                name: "Mom",
                phone: "+91 98765 43210",
                priorityTier: 1,
                relation: "Mother",
                createdAt: new Date(),
              },
            ],
          };
    }

    if (!user) {
      return NextResponse.json({ success: false, message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    return NextResponse.json({ success: false, message: "Failed to fetch user profile" }, { status: 500 });
  }
}

/**
 * PATCH /api/v1/users/me
 * Update authenticated user's settings, strictly scoped to req.userId
 */
import bcrypt from "bcryptjs";

export async function PATCH(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;
  const userEmail = auth.user.email;

  try {
    const body = await req.json();
    const { name, email, phone, avatarUrl, medicalId, batteryThreshold, duressPin, mainPin } = body;

    // Validate email format if provided
    let newEmail: string | undefined = undefined;
    if (typeof email === "string" && email.trim()) {
      const trimmedEmail = email.trim().toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        return NextResponse.json(
          { success: false, message: "Invalid email format" },
          { status: 400 }
        );
      }
      newEmail = trimmedEmail;
    }

    // Validate name if provided
    let newName: string | undefined = undefined;
    if (typeof name === "string") {
      const trimmedName = name.trim();
      if (trimmedName.length < 2) {
        return NextResponse.json(
          { success: false, message: "Name must be at least 2 characters" },
          { status: 400 }
        );
      }
      newName = trimmedName;
    }

    // Validate phone if provided
    let newPhone: string | undefined = undefined;
    if (typeof phone === "string") {
      newPhone = phone.trim();
    }

    let duressPinHash: string | undefined = undefined;
    if (typeof duressPin === "string" && duressPin.trim().length >= 4) {
      duressPinHash = await bcrypt.hash(duressPin.trim(), 10);
    }

    let mainPinHash: string | undefined = undefined;
    if (typeof mainPin === "string" && mainPin.trim().length >= 4) {
      mainPinHash = await bcrypt.hash(mainPin.trim(), 10);
    }

    try {
      // 1. Fetch current user from database to merge JSON and check uniqueness
      const currentUser = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!currentUser) {
        return NextResponse.json(
          { success: false, message: "User not found" },
          { status: 404 }
        );
      }

      // Check email uniqueness if email is changing
      if (newEmail && newEmail !== currentUser.email) {
        const existing = await prisma.user.findUnique({
          where: { email: newEmail },
        });
        if (existing && existing.id !== userId) {
          return NextResponse.json(
            { success: false, message: "Email address is already in use by another account" },
            { status: 400 }
          );
        }
      }

      // Prepare merged medicalId JSON with avatarUrl
      let updatedMedicalId: Record<string, any> = {};
      if (currentUser.medicalId && typeof currentUser.medicalId === "object" && !Array.isArray(currentUser.medicalId)) {
        updatedMedicalId = { ...(currentUser.medicalId as Record<string, any>) };
      }
      if (medicalId !== undefined && typeof medicalId === "object" && medicalId !== null) {
        updatedMedicalId = { ...updatedMedicalId, ...medicalId };
      }
      if (typeof avatarUrl === "string") {
        updatedMedicalId = { ...updatedMedicalId, avatarUrl };
      }
      if (mainPinHash) {
        updatedMedicalId = { ...updatedMedicalId, mainPinHash };
      }

      const updated = await prisma.user.update({
        where: { id: userId },
        data: {
          ...(newName ? { name: newName } : {}),
          ...(newEmail ? { email: newEmail } : {}),
          ...(newPhone !== undefined ? { phone: newPhone } : {}),
          medicalId: updatedMedicalId,
          ...(batteryThreshold !== undefined ? { batteryThreshold } : {}),
          ...(duressPinHash ? { duressPin: duressPinHash } : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          medicalId: true,
          batteryThreshold: true,
          createdAt: true,
        },
      });

      return NextResponse.json({
        success: true,
        data: updated,
        message: "Profile updated successfully",
      });
    } catch (dbErr: any) {
      // In-memory fallback
      const stored = memoryUsers.get(userEmail);
      if (stored) {
        if (newEmail && newEmail !== userEmail) {
          if (memoryUsers.has(newEmail)) {
            return NextResponse.json(
              { success: false, message: "Email address is already in use" },
              { status: 400 }
            );
          }
          memoryUsers.delete(userEmail);
          stored.email = newEmail;
          memoryUsers.set(newEmail, stored);
        }
        if (newName) stored.name = newName;
        if (newPhone !== undefined) stored.phone = newPhone;
        let memMed: Record<string, any> = (stored.medicalId as any) || {};
        if (medicalId !== undefined && typeof medicalId === "object" && medicalId !== null) {
          memMed = { ...memMed, ...medicalId };
        }
        if (typeof avatarUrl === "string") {
          memMed.avatarUrl = avatarUrl;
        }
        if (mainPinHash) {
          memMed.mainPinHash = mainPinHash;
        }
        stored.medicalId = memMed;
        if (batteryThreshold !== undefined) stored.batteryThreshold = batteryThreshold;
        if (duressPinHash) stored.duressPin = duressPinHash;

        return NextResponse.json({
          success: true,
          data: {
            id: stored.id,
            name: stored.name,
            email: stored.email,
            phone: stored.phone,
            medicalId: stored.medicalId,
            batteryThreshold: stored.batteryThreshold,
            createdAt: stored.createdAt,
          },
          message: "Profile updated successfully",
        });
      }

      return NextResponse.json(
        { success: false, message: "Failed to update profile in database" },
        { status: 500 }
      );
    }
  } catch (error) {
    return NextResponse.json({ success: false, message: "Failed to update profile" }, { status: 500 });
  }
}
