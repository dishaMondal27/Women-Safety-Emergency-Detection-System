import { NextRequest, NextResponse } from "next/server";
import { verifyAccessToken, TokenPayload } from "./jwt";

export interface AuthenticatedUser {
  userId: string;
  email: string;
}

/**
 * Extracts and verifies Bearer JWT access token from NextRequest.
 * If invalid or absent, returns a 401 NextResponse.
 * Otherwise returns the AuthenticatedUser payload.
 */
export function requireUser(
  req: NextRequest
): { user: AuthenticatedUser } | { errorResponse: NextResponse } {
  const authHeader = req.headers.get("authorization");
  let token = "";

  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.split(" ")[1];
  } else {
    token = req.cookies.get("saathsure_access")?.value || "";
  }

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
  } catch (error) {
    return {
      errorResponse: NextResponse.json(
        { success: false, message: "Invalid or expired access token" },
        { status: 401 }
      ),
    };
  }
}

/**
 * Optional user authentication - falls back to default demo user if absent or mock-token.
 */
export function optionalUser(req: NextRequest): AuthenticatedUser {
  const authHeader = req.headers.get("authorization");
  let token = "";
  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.split(" ")[1];
  } else {
    token = req.cookies.get("saathsure_access")?.value || "";
  }

  if (token) {
    try {
      const payload = verifyAccessToken(token);
      return { userId: payload.userId, email: payload.email };
    } catch {
      // ignore
    }
  }
  return {
    userId: "user-default-disha",
    email: "disha@saathsure.app",
  };
}

// Re-export client Auth components
export { AuthProvider, useAuth } from "./auth/index";
export type { User, SignInCredentials, SignUpCredentials } from "./auth/index";
