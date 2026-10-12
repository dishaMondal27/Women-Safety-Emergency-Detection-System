import crypto from "crypto";
import jwt from "jsonwebtoken";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "saathsure-access-token-secret-key-32chars";
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "saathsure-refresh-token-secret-key-32chars";

// Short-lived access token: 15 minutes
export const ACCESS_TOKEN_EXPIRY = "15m";
// Rotating refresh token: 7 days
export const REFRESH_TOKEN_EXPIRY_DAYS = 7;

export interface TokenPayload {
  userId: string;
  email: string;
}

export function generateAccessToken(payload: TokenPayload): string {
  return jwt.sign(payload, ACCESS_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY });
}

export function generateRefreshToken(payload: TokenPayload): string {
  // Add a unique random jti so refresh tokens can rotate independently
  return jwt.sign(
    { ...payload, jti: crypto.randomBytes(16).toString("hex") },
    REFRESH_SECRET,
    { expiresIn: `${REFRESH_TOKEN_EXPIRY_DAYS}d` }
  );
}

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, ACCESS_SECRET) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload & { jti?: string } {
  return jwt.verify(token, REFRESH_SECRET) as TokenPayload & { jti?: string };
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
