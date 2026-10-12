import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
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

  // Check auth session cookies
  const accessToken = request.cookies.get("saathsure_access")?.value;
  // Valid session requires a non-empty, non-mock accessToken
  const hasSession = Boolean(accessToken && !accessToken.startsWith("mock-token-"));

  // If session on /login or /signup → redirect to /home
  if (hasSession && (pathname === "/login" || pathname === "/signup")) {
    url.pathname = "/home";
    const res = NextResponse.redirect(url);
    res.cookies.delete("saathsure_mock_user");
    return res;
  }

  // Public routes definition:
  // /, /splash, /onboarding, /login, /signup, /respond/*, /share/*, /medical/*, /privacy, /terms, API routes, and static assets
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
    pathname.startsWith("/medical") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/brand") ||
    pathname.startsWith("/icons") ||
    pathname.startsWith("/manifest") ||
    pathname.includes(".");

  // Protected route check: No session on a protected route → redirect to /login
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
