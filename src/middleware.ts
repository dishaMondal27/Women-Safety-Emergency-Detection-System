import { NextRequest, NextResponse } from "next/server";

const DEV_ACCESS_FALLBACK = "saathsure-dev-access-secret-only-not-for-prod-32chars";
const DEV_REFRESH_FALLBACK = "saathsure-dev-refresh-secret-only-not-for-prod-32chars";

function getEdgeSecret(envVar: string | undefined, devFallback: string): string | null {
  if (envVar) return envVar;
  if (process.env.NODE_ENV !== "production") return devFallback;
  return null;
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const pad = base64.length % 4 === 0 ? "" : "=".repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Verifies HS256 JWT signature and expiration using Web Crypto in Edge Runtime.
 */
async function verifyEdgeJwt(token: string | undefined, secret: string | null): Promise<boolean> {
  if (!token || !secret || token.startsWith("mock-token-")) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;

  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(headerB64)));
    if (header?.alg !== "HS256") return false;

    const keyData = new TextEncoder().encode(secret);
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const signature = base64UrlToUint8Array(sigB64);
    const validSig = await crypto.subtle.verify(
      "HMAC",
      cryptoKey,
      signature.buffer as ArrayBuffer,
      signingInput
    );
    if (!validSig) return false;

    const payload = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(payloadB64)));
    if (typeof payload?.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return false;
    }

    return Boolean(payload?.userId);
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  const host = request.headers.get("host") || "";
  const proto = request.headers.get("x-forwarded-proto");
  const pathname = request.nextUrl.pathname;

  // In production deployments, enforce HTTPS redirect
  if (
    process.env.NODE_ENV === "production" &&
    proto === "http" &&
    !host.includes("localhost") &&
    !host.includes("127.0.0.1")
  ) {
    url.protocol = "https:";
    url.port = "";
    return NextResponse.redirect(url, 301);
  }

  // Verify access or refresh JWT signatures & expiry
  const accessToken = request.cookies.get("saathsure_access")?.value;
  const refreshToken = request.cookies.get("saathsure_refresh")?.value;

  const accessSecret = getEdgeSecret(process.env.JWT_ACCESS_SECRET, DEV_ACCESS_FALLBACK);
  const refreshSecret = getEdgeSecret(process.env.JWT_REFRESH_SECRET, DEV_REFRESH_FALLBACK);

  const hasValidAccess = await verifyEdgeJwt(accessToken, accessSecret);
  const hasValidRefresh = !hasValidAccess && (await verifyEdgeJwt(refreshToken, refreshSecret));
  const hasSession = hasValidAccess || hasValidRefresh;

  // Redirect authenticated users away from /, /splash, /login, or /signup when access token is valid
  if (
    hasValidAccess &&
    (pathname === "/" ||
      pathname === "/splash" ||
      pathname === "/login" ||
      pathname === "/signup")
  ) {
    url.pathname = "/home";
    const res = NextResponse.redirect(url);
    res.cookies.delete("saathsure_mock_user");
    return res;
  }

  // Public routes definition:
  // /, /splash, /onboarding, /login, /signup, /respond/*, /share/*, /accept/*, /consent/*,
  // /medical/<token> (NOT /medical private editor), /privacy, /terms, API routes, and static assets
  const isPublicMedicalTokenRoute =
    pathname.startsWith("/medical/") && pathname !== "/medical/";

  const isPublicRoute =
    pathname === "/" ||
    pathname === "/splash" ||
    pathname === "/onboarding" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname.startsWith("/respond") ||
    pathname.startsWith("/share") ||
    pathname.startsWith("/accept") ||
    pathname.startsWith("/consent") ||
    isPublicMedicalTokenRoute ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/brand") ||
    pathname.startsWith("/icons") ||
    pathname.startsWith("/manifest") ||
    pathname.includes(".");

  // Protected route check: No valid session on a protected route -> redirect to /login
  if (!isPublicRoute && !hasSession) {
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next();

  // Enforce HSTS and Security headers on all responses
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload"
  );
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - icons (PWA icons)
     */
    "/((?!_next/static|_next/image|favicon.ico|icons).*)",
  ],
};
