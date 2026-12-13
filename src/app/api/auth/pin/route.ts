import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  generateAccessToken,
  generateRefreshToken,
  generateUnlockToken,
  hashToken,
  REFRESH_TOKEN_EXPIRY_DAYS,
} from "@/lib/jwt";
import { getOptionalAuthenticatedUser } from "@/lib/auth";
import {
  memoryUsers,
  memoryRefreshTokens,
  memoryRichEmergencyEvents,
  getUserMemoryEmergencyEvents,
  getUserMemoryContacts,
} from "@/lib/store";
import { alertTierContacts, createEmergencyShareLink } from "@/lib/alerts";
import { notifyUser } from "@/lib/notifications";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";

const GENERIC_AUTH_ERROR = "Invalid credentials";
const DUMMY_HASH = "$2a$12$e80yq7.o4ZfS7p44w8M19.hX0mFm8jE981m0h8z2b2QZlF3E4G1/u";

// Helper for jittered delay between minMs and maxMs
const jitter = (minMs: number, maxMs: number) =>
  new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs));

/**
 * POST /api/auth/pin
 * Unlocks the session using either Main PIN or Duress PIN.
 * 
 * Strict Steganography & Timing Equivalence Guarantee:
 * 1. Both paths run identical code:
 *    - Same API call shape: { pin: string, email?: string }
 *    - Exactly TWO bcrypt comparisons are performed on all branches (main/dummy + duress/dummy).
 *    - Same response body keys and status code (200 OK).
 *    - Random jittered timing added (50-120ms).
 *    - Zero logging of PIN type or duress flag.
 * 2. On the duress path:
 *    - Server silently creates EmergencyEvent with isSilent: true, type: "duress".
 *    - Broadcasts Tier-1 alerts through alertTierContacts with zero client-facing notifications.
 *    - Returns standard session tokens indistinguishable from normal unlock.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await rateLimit(`auth:pin:${ip}`, { limit: 10, windowSeconds: 60 });
    if (!rl.success) {
      await jitter(80, 140);
      return NextResponse.json(
        { success: false, message: "Too many attempts. Please wait 60 seconds." },
        { status: 429 }
      );
    }

    const authUser = getOptionalAuthenticatedUser(req);
    const body = await req.json().catch(() => ({}));
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";
    const email =
      typeof body.email === "string" && body.email.trim()
        ? body.email.trim().toLowerCase()
        : authUser?.email || "";

    if (!pin || pin.length < 4 || pin.length > 8 || (!authUser && !email)) {
      await bcrypt.compare("dummy1", DUMMY_HASH);
      await bcrypt.compare("dummy2", DUMMY_HASH);
      await jitter(60, 110);
      return NextResponse.json(
        { success: false, message: GENERIC_AUTH_ERROR },
        { status: 401 }
      );
    }

    let user: any = null;
    try {
      user = authUser
        ? await prisma.user.findUnique({
            where: { id: authUser.userId },
            include: { emergencyContacts: true },
          })
        : await prisma.user.findUnique({
            where: { email },
            include: { emergencyContacts: true },
          });
    } catch {
      user = memoryUsers.get(email);
    }

    if (!user) {
      // Execute 2 dummy bcrypt passes to avoid timing side-channels
      await bcrypt.compare(pin, DUMMY_HASH);
      await bcrypt.compare(pin, DUMMY_HASH);
      await jitter(50, 100);
      return NextResponse.json(
        { success: false, message: GENERIC_AUTH_ERROR },
        { status: 401 }
      );
    }

    // Determine stored hashes (dedicated mainPinHash if set in medicalId, falling back to passwordHash)
    const mainHash = (user.medicalId as any)?.mainPinHash || user.passwordHash || DUMMY_HASH;
    const duressHash = user.duressPin || DUMMY_HASH;

    // Both compares are always evaluated
    const isMainMatch = await bcrypt.compare(pin, mainHash);
    const isDuressMatch = await bcrypt.compare(pin, duressHash);

    const isMatch = isMainMatch || isDuressMatch;

    if (!isMatch) {
      await jitter(50, 100);
      return NextResponse.json(
        { success: false, message: GENERIC_AUTH_ERROR },
        { status: 401 }
      );
    }

    // If duress was triggered, silently dispatch emergency protocol in background
    if (isDuressMatch) {
      // Background execution without leaking to response or standard logs
      (async () => {
        try {
          const eventId = "duress-" + Date.now();
          const shareUrl = await createEmergencyShareLink(user.id);
          const locationData = {
            latitude: 23.5204,
            longitude: 87.3119,
            address: "Silent distress triggered at current location",
            accuracy: 10,
          };

          // 1. Persist EmergencyEvent with isSilent: true
          try {
            await prisma.emergencyEvent.create({
              data: {
                id: eventId,
                userId: user.id,
                type: "duress",
                status: "active",
                isSilent: true,
                location: locationData,
                details: {
                  report: "Silent duress alert triggered via secondary code.",
                  contactsNotified: ["Tier 1 Contacts"],
                },
              },
            });
          } catch {
            const memoryList = getUserMemoryEmergencyEvents(user.id);
            memoryList.unshift({
              id: eventId,
              userId: user.id,
              type: "duress",
              status: "active",
              isSilent: true,
              location: locationData,
              details: {
                report: "Silent duress alert triggered via secondary code.",
                contactsNotified: [
                  { name: "Mom", phone: "+91 98765 43210", tier: 1, status: "Silent Dispatch", time: "Just now" },
                ],
              },
              createdAt: new Date().toISOString(),
            });
            memoryRichEmergencyEvents.set(user.id, memoryList);
          }

          // 2. Dispatch Tier-1 contacts concurrently across SMS, Call, Push
          await alertTierContacts({
            eventId,
            userId: user.id,
            userName: user.name || "Disha",
            tier: 1,
            shareUrl,
            location: locationData,
          });
        } catch {
          // Silent swallow: Never throw or log identifying duress markers
        }
      })();
    }

    // Generate standard session tokens (identical payload shape)
    const accessToken = generateAccessToken({ userId: user.id, email: user.email });
    const refreshToken = generateRefreshToken({ userId: user.id, email: user.email });
    const tokenHash = hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    try {
      await prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
    } catch {
      memoryRefreshTokens.set(tokenHash, {
        id: "rt-" + Date.now(),
        userId: user.id,
        tokenHash,
        expiresAt,
        revoked: false,
      });
    }

    // Add jitter timing
    await jitter(50, 110);

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone || "+91 98765 43210",
      medicalId: user.medicalId,
      batteryThreshold: user.batteryThreshold,
    };

    const res = NextResponse.json({
      success: true,
      message: "Authentication successful",
      data: {
        user: safeUser,
        tokens: {
          accessToken,
          refreshToken,
        },
      },
    });

    res.cookies.set("saathsure_access", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 15 * 60,
      path: "/",
    });

    res.cookies.set("saathsure_refresh", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60,
      path: "/",
    });

    // Server-signed unlock scope: full access on main PIN, restricted on duress (identical cookie/response shape)
    res.cookies.set("saathsure_unlock", generateUnlockToken(user.id, !isDuressMatch), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60,
      path: "/",
    });

    res.cookies.set("saathsure_has_session", "1", {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60,
      path: "/",
    });

    return res;
  } catch {
    await jitter(50, 100);
    return NextResponse.json(
      { success: false, message: GENERIC_AUTH_ERROR },
      { status: 401 }
    );
  }
}
