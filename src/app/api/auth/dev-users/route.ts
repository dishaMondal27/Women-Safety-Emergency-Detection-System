import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { memoryUsers } from "@/lib/store";

export const runtime = "nodejs";

const DEMO_EMAIL = "demo@saathsure.app";
const DEMO_PASSWORD = "DemoPass123!";
const DEMO_NAME = "Demo User";
const DEMO_PHONE = "+91 98765 00000";

function isDevEnvironment() {
  return process.env.NODE_ENV !== "production";
}

/**
 * GET /api/auth/dev-users
 * Development-only helper that lists existing user identifiers (no secrets)
 * for quick-filling the Sign In form during local testing.
 */
export async function GET() {
  if (!isDevEnvironment()) {
    return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
  }

  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    });
    return NextResponse.json({ success: true, data: users });
  } catch {
    const users = Array.from(memoryUsers.values())
      .slice(0, 8)
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone || null,
      }));
    return NextResponse.json({ success: true, data: users });
  }
}

/**
 * POST /api/auth/dev-users
 * Development-only helper that ensures a test demo account exists and returns
 * its credentials for one-click autofill on /login.
 */
export async function POST() {
  if (!isDevEnvironment()) {
    return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
  }

  try {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

    try {
      let existing = await prisma.user.findUnique({
        where: { email: DEMO_EMAIL },
        select: { id: true, name: true, email: true, phone: true },
      });

      if (!existing) {
        existing = await prisma.user.create({
          data: {
            name: DEMO_NAME,
            email: DEMO_EMAIL,
            phone: DEMO_PHONE,
            passwordHash,
            batteryThreshold: 15,
          },
          select: { id: true, name: true, email: true, phone: true },
        });
      }

      return NextResponse.json({
        success: true,
        data: {
          user: existing,
          email: DEMO_EMAIL,
          password: DEMO_PASSWORD,
        },
      });
    } catch {
      if (!memoryUsers.has(DEMO_EMAIL)) {
        memoryUsers.set(DEMO_EMAIL, {
          id: "user-demo-" + Date.now(),
          name: DEMO_NAME,
          email: DEMO_EMAIL,
          phone: DEMO_PHONE,
          passwordHash,
          batteryThreshold: 15,
          createdAt: new Date(),
        });
      }

      const memUser = memoryUsers.get(DEMO_EMAIL)!;
      return NextResponse.json({
        success: true,
        data: {
          user: {
            id: memUser.id,
            name: memUser.name,
            email: memUser.email,
            phone: memUser.phone || null,
          },
          email: DEMO_EMAIL,
          password: DEMO_PASSWORD,
        },
      });
    }
  } catch {
    return NextResponse.json(
      { success: false, message: "Failed to provision dev demo user" },
      { status: 500 }
    );
  }
}
