import crypto from "crypto";
import jwt from "jsonwebtoken";

const DEV_ACCESS_FALLBACK = "saathsure-dev-access-secret-only-not-for-prod-32chars";
const DEV_REFRESH_FALLBACK = "saathsure-dev-refresh-secret-only-not-for-prod-32chars";

function getAccessSecret(): string {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_ACCESS_SECRET environment variable must be configured in production");
  }
  return DEV_ACCESS_FALLBACK;
}

function getRefreshSecret(): string {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_REFRESH_SECRET environment variable must be configured in production");
  }
  return DEV_REFRESH_FALLBACK;
}

// Short-lived access token: 15 minutes
export const ACCESS_TOKEN_EXPIRY = "15m";
// Rotating refresh token: 7 days
export const REFRESH_TOKEN_EXPIRY_DAYS = 7;

export interface TokenPayload {
  userId: string;
  email: string;
}

export interface UnlockTokenPayload {
  sub: string;
  s: 0 | 1; // 1 = full access (password/main PIN), 0 = restricted (duress)
}

export interface MedicalTokenPayload {
  sub: string;
  jti: string;
  purpose: "medical";
}

export function generateAccessToken(payload: TokenPayload): string {
  return jwt.sign(payload, getAccessSecret(), { expiresIn: ACCESS_TOKEN_EXPIRY });
}

export function generateRefreshToken(payload: TokenPayload): string {
  // Add a unique random jti so refresh tokens can rotate independently
  return jwt.sign(
    { ...payload, jti: crypto.randomBytes(16).toString("hex") },
    getRefreshSecret(),
    { expiresIn: `${REFRESH_TOKEN_EXPIRY_DAYS}d` }
  );
}

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, getAccessSecret()) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload & { jti?: string } {
  return jwt.verify(token, getRefreshSecret()) as TokenPayload & { jti?: string };
}

export function generateUnlockToken(userId: string, fullAccess: boolean): string {
  const payload: UnlockTokenPayload = { sub: userId, s: fullAccess ? 1 : 0 };
  return jwt.sign(payload, getAccessSecret(), { expiresIn: `${REFRESH_TOKEN_EXPIRY_DAYS}d` });
}

export function verifyUnlockToken(token: string): UnlockTokenPayload {
  return jwt.verify(token, getAccessSecret()) as UnlockTokenPayload;
}

export function generateMedicalToken(
  userId: string,
  jti: string,
  expiresInHours: number = 48
): string {
  const payload: MedicalTokenPayload = { sub: userId, jti, purpose: "medical" };
  return jwt.sign(payload, getAccessSecret(), { expiresIn: `${expiresInHours}h` });
}

export function verifyMedicalToken(token: string): MedicalTokenPayload {
  const decoded = jwt.verify(token, getAccessSecret()) as MedicalTokenPayload;
  if (decoded?.purpose !== "medical" || !decoded?.sub || !decoded?.jti) {
    throw new Error("Invalid medical token");
  }
  return decoded;
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
