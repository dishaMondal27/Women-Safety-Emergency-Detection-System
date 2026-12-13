import { NextRequest, NextResponse } from "next/server";
import { verifyAccessToken, verifyUnlockToken } from "./jwt";

export interface AuthenticatedUser {
  userId: string;
  email: string;
}

/**
 * Extracts raw Bearer or cookie access token from a NextRequest.
 */
export function extractAccessToken(req: NextRequest): string {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return req.cookies.get("saathsure_access")?.value || "";
}

/**
 * Extracts and verifies Bearer JWT access token from NextRequest.
 * If invalid or absent, returns a 401 NextResponse.
 * Otherwise returns the AuthenticatedUser payload.
 */
export function requireUser(
  req: NextRequest
): { user: AuthenticatedUser } | { errorResponse: NextResponse } {
  const token = extractAccessToken(req);

  if (!token) {
    return {
      errorResponse: NextResponse.json(
        { success: false, message: "Authorization token required" },
        { status: 401 }
      ),
    };
  }

  try {
    const payload = verifyAccessToken(token);
    return {
      user: {
        userId: payload.userId,
        email: payload.email,
      },
    };
  } catch {
    return {
      errorResponse: NextResponse.json(
        { success: false, message: "Invalid or expired access token" },
        { status: 401 }
      ),
    };
  }
}

/**
 * Returns the authenticated user if a valid JWT is present, or null otherwise.
 * Never falls back to a default/demo user.
 */
export function getOptionalAuthenticatedUser(req: NextRequest): AuthenticatedUser | null {
  const token = extractAccessToken(req);
  if (!token) return null;
  try {
    const payload = verifyAccessToken(token);
    return { userId: payload.userId, email: payload.email };
  } catch {
    return null;
  }
}

/**
 * Verifies the server-signed unlock scope cookie (`saathsure_unlock`).
 * Returns true only when the session was unlocked via password or primary PIN (s === 1),
 * keeping silent/duress events hidden during duress sessions (s === 0).
 */
export function isFullUnlockSession(req: NextRequest, userId: string): boolean {
  const unlockCookie = req.cookies.get("saathsure_unlock")?.value;
  if (!unlockCookie) return false;
  try {
    const decoded = verifyUnlockToken(unlockCookie);
    return decoded.sub === userId && decoded.s === 1;
  } catch {
    return false;
  }
}

// Re-export client Auth components
export { AuthProvider, useAuth } from "./auth/index";
export type { User, SignInCredentials, SignUpCredentials } from "./auth/index";
