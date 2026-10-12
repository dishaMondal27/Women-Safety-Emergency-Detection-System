import { NextRequest, NextResponse } from "next/server";
import { optionalUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

// In-memory fallback map for dismissal logs
const memoryDismissalLogs: Array<{
  userId: string;
  rule: string;
  timestamp: string;
  metadata?: any;
}> = [];

/**
 * GET /api/v1/detection/dismissals
 * Returns dismissal logs for tuning and sensitivity calibration
 */
export async function GET(req: NextRequest) {
  try {
    const user = optionalUser(req);
    const userId = user.userId;

    const userLogs = memoryDismissalLogs.filter((l) => l.userId === userId);
    return NextResponse.json({
      success: true,
      data: userLogs,
      count: userLogs.length,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch dismissal logs" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/v1/detection/dismissals
 * Log every dismissal for rule tuning, false-alarm analytics, and sensitivity adaptation
 */
export async function POST(req: NextRequest) {
  try {
    const user = optionalUser(req);
    const userId = user.userId;

    const body = await req.json();
    const { rule, timestamp, reason, metadata } = body;

    const entry = {
      userId,
      rule: rule || "unknown",
      timestamp: timestamp || new Date().toISOString(),
      metadata: {
        reason: reason || "User dismissed via I'm Okay button",
        ...metadata,
      },
    };

    memoryDismissalLogs.push(entry);

    // Keep up to 200 logs
    if (memoryDismissalLogs.length > 200) {
      memoryDismissalLogs.shift();
    }

    console.log(`[DetectionTuning] Dismissal logged for user ${userId}: Rule=${entry.rule}`);

    return NextResponse.json({
      success: true,
      message: "Dismissal logged successfully for tuning",
      data: entry,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to log dismissal" },
      { status: 500 }
    );
  }
}
