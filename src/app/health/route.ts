import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    status: "healthy",
    service: "SaathSure-Emergency-API",
    timestamp: new Date().toISOString(),
    version: "1.2.0",
  });
}
