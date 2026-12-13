import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { refreshSchema } from "@/lib/validation";
import { hashToken } from "@/lib/jwt";
import { memoryRefreshTokens } from "@/lib/store";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const refreshToken = body?.refreshToken || req.cookies.get("saathsure_refresh")?.value;

    if (refreshToken) {
      const tokenHash = hashToken(refreshToken);
      try {
        await prisma.refreshToken.updateMany({
          where: { tokenHash },
          data: { revoked: true },
        });
      } catch {
        const record = memoryRefreshTokens.get(tokenHash);
        if (record) record.revoked = true;
      }
    }

    const response = NextResponse.json({
      success: true,
      message: "Logged out successfully.",
    });

    response.cookies.set("saathsure_access", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    });

    response.cookies.set("saathsure_refresh", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    });

    response.cookies.set("saathsure_unlock", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    });

    response.cookies.set("saathsure_has_session", "", {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    });

    return response;
  } catch (error) {
    const response = NextResponse.json(
      {
        success: false,
        message: "Internal server error during logout",
      },
      { status: 500 }
    );
    response.cookies.set("saathsure_access", "", { path: "/", maxAge: 0 });
    response.cookies.set("saathsure_refresh", "", { path: "/", maxAge: 0 });
    response.cookies.set("saathsure_unlock", "", { path: "/", maxAge: 0 });
    response.cookies.set("saathsure_has_session", "", { path: "/", maxAge: 0 });
    return response;
  }
}
