import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Sentry } from "@/lib/monitoring";

export const runtime = "nodejs";

// Owner phone number to alert if health check fails
const OWNER_ALERT_PHONE = process.env.OWNER_ALERT_PHONE || "+919876543210";
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER;

// Health check state cache (throttle owner voice alert to once per 15 minutes)
let lastOwnerAlertTime = 0;

/**
 * Triggers emergency outbound voice call to the service owner if infrastructure fails
 */
async function alertOwnerByPhone(failedServices: string[]) {
  const now = Date.now();
  if (now - lastOwnerAlertTime < 15 * 60 * 1000) {
    return; // Don't spam phone calls
  }
  lastOwnerAlertTime = now;

  console.error(`🚨 [UPTIME ALERT] Calling Owner ${OWNER_ALERT_PHONE}. Failed dependencies: ${failedServices.join(", ")}`);
  Sentry.captureMessage(`CRITICAL: Health check failed for ${failedServices.join(", ")}. Owner alerted.`, "fatal");

  if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_PHONE_NUMBER) {
    try {
      const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64");
      const twiml = `<Response><Say voice="alice" language="en-IN">Critical alert from SaathSure. High severity downtime detected on: ${failedServices.join(" and ")}. Please investigate immediately.</Say></Response>`;
      const formData = new URLSearchParams();
      formData.append("To", OWNER_ALERT_PHONE);
      formData.append("From", TWILIO_PHONE_NUMBER);
      formData.append("Twiml", twiml);

      await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Calls.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });
    } catch (e) {
      console.error("[HealthCheck] Failed to initiate Twilio emergency call to owner", e);
    }
  }
}

/**
 * GET /api/health
 * Comprehensive infrastructure & dependency health probe:
 * - Checks PostgreSQL Database connection via Prisma
 * - Checks Upstash Redis / QStash connectivity
 * - Checks Twilio SMS Gateway reachability
 * - On failure: alerts the owner by phone and returns 503 Service Unavailable
 */
export async function GET(req: NextRequest) {
  const start = Date.now();
  const checks: Record<string, { status: "up" | "down" | "degraded"; latencyMs: number; error?: string }> = {};
  const failedDependencies: string[] = [];

  // 1. Database Health Check
  const dbStart = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = { status: "up", latencyMs: Date.now() - dbStart };
  } catch (err: any) {
    checks.database = {
      status: "down",
      latencyMs: Date.now() - dbStart,
      error: err?.message || "Database ping failed",
    };
    failedDependencies.push("database");
  }

  // 2. Redis / QStash Reachability Check
  const redisStart = Date.now();
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (upstashUrl && upstashToken) {
    try {
      const res = await fetch(`${upstashUrl}/ping`, {
        headers: { Authorization: `Bearer ${upstashToken}` },
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        checks.redis = { status: "up", latencyMs: Date.now() - redisStart };
      } else {
        checks.redis = { status: "degraded", latencyMs: Date.now() - redisStart, error: `HTTP ${res.status}` };
        failedDependencies.push("redis");
      }
    } catch (err: any) {
      checks.redis = { status: "down", latencyMs: Date.now() - redisStart, error: err?.message };
      failedDependencies.push("redis");
    }
  } else {
    // In-memory Redis simulation
    checks.redis = { status: "up", latencyMs: 0 };
  }

  // 3. Twilio Reachability Check
  const twilioStart = Date.now();
  if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN) {
    try {
      const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64");
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}.json`, {
        headers: { Authorization: `Basic ${auth}` },
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        checks.twilio = { status: "up", latencyMs: Date.now() - twilioStart };
      } else {
        checks.twilio = { status: "degraded", latencyMs: Date.now() - twilioStart, error: `HTTP ${res.status}` };
        failedDependencies.push("twilio");
      }
    } catch (err: any) {
      checks.twilio = { status: "down", latencyMs: Date.now() - twilioStart, error: err?.message };
      failedDependencies.push("twilio");
    }
  } else {
    // Dev mock mode
    checks.twilio = { status: "up", latencyMs: 0 };
  }

  const isHealthy = failedDependencies.length === 0;
  const totalDurationMs = Date.now() - start;

  if (!isHealthy) {
    await alertOwnerByPhone(failedDependencies);
    return NextResponse.json(
      {
        status: "unhealthy",
        healthy: false,
        failedDependencies,
        checks,
        totalDurationMs,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }

  return NextResponse.json({
    status: "healthy",
    healthy: true,
    service: "SaathSure-Emergency-Core",
    checks,
    totalDurationMs,
    timestamp: new Date().toISOString(),
  });
}
