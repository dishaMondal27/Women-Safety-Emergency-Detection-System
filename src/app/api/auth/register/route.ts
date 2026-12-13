import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validation";
import {
  generateAccessToken,
  generateRefreshToken,
  generateUnlockToken,
  hashToken,
  REFRESH_TOKEN_EXPIRY_DAYS,
} from "@/lib/jwt";
import { memoryUsers, memoryRefreshTokens } from "@/lib/store";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const isDev = process.env.NODE_ENV !== "production";
    const rl = await rateLimit(`auth:register:${ip}`, { limit: isDev ? 25 : 5, windowSeconds: 60 });
    if (!rl.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many registration attempts. Please wait 60 seconds before trying again.",
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parseResult = registerSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid registration payload",
          errors: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { name, email, password, phone, medicalId, batteryThreshold, duressPin } =
      parseResult.data;

    const passwordHash = await bcrypt.hash(password, 10);
    const duressPinHash = duressPin ? await bcrypt.hash(duressPin, 10) : null;

    let createdUser: any = null;

    try {
      // Check existing in database
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        // Generic response to avoid account enumeration
        return NextResponse.json(
          {
            success: false,
            message: "Unable to complete registration. Please check your credentials.",
          },
          { status: 400 }
        );
      }

      createdUser = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          phone,
          medicalId: medicalId ?? undefined,
          batteryThreshold: batteryThreshold ?? 15,
          duressPin: duressPinHash,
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
    } catch {
      // Fallback in-memory handler for development when DB server is absent
      if (memoryUsers.has(email)) {
        return NextResponse.json(
          {
            success: false,
            message: "Unable to complete registration. Please check your credentials.",
          },
          { status: 400 }
        );
      }

      const id = "user-" + Date.now();
      createdUser = {
        id,
        name,
        email,
        passwordHash,
        phone: phone || null,
        medicalId: medicalId || null,
        batteryThreshold: batteryThreshold || 15,
        duressPin: duressPinHash,
        createdAt: new Date(),
      };
      memoryUsers.set(email, createdUser);
    }

    // Generate tokens
    const accessToken = generateAccessToken({ userId: createdUser.id, email: createdUser.email });
    const refreshToken = generateRefreshToken({ userId: createdUser.id, email: createdUser.email });
    const tokenHash = hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    try {
      await prisma.refreshToken.create({
        data: {
          userId: createdUser.id,
          tokenHash,
          expiresAt,
        },
      });
    } catch {
      memoryRefreshTokens.set(tokenHash, {
        id: "rt-" + Date.now(),
        userId: createdUser.id,
        tokenHash,
        expiresAt,
        revoked: false,
      });
    }

    const response = NextResponse.json(
      {
        success: true,
        message: "User registered successfully",
        data: {
          user: {
            id: createdUser.id,
            name: createdUser.name,
            email: createdUser.email,
            phone: createdUser.phone,
            medicalId: createdUser.medicalId,
            batteryThreshold: createdUser.batteryThreshold,
            createdAt: createdUser.createdAt,
          },
          tokens: {
            accessToken,
            refreshToken,
            tokenType: "Bearer",
          },
        },
      },
      { status: 201 }
    );

    response.cookies.set("saathsure_access", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 15 * 60, // 15 mins
      path: "/",
    });

    response.cookies.set("saathsure_refresh", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: "/",
    });

    response.cookies.set("saathsure_unlock", generateUnlockToken(createdUser.id, true), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60,
      path: "/",
    });

    response.cookies.set("saathsure_has_session", "1", {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60,
      path: "/",
    });

    response.cookies.delete("saathsure_mock_user");

    return response;
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Internal server error during registration",
      },
      { status: 500 }
    );
  }
}
