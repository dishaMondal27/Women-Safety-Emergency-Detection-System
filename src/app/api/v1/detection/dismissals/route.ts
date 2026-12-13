import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface DismissalEntry {
  userId: string;
  rule: string;
  timestamp: string;
  metadata?: any;
}

const memoryDismissalLogs: DismissalEntry[] = [];

/**
 * GET /api/v1/detection/dismissals
 * Returns dismissal logs for tuning and sensitivity calibration from PostgreSQL (with memory fallback).
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    let userLogs: DismissalEntry[] = [];
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { medicalId: true },
      });
      const med =
        user?.medicalId && typeof user.medicalId === "object" && !Array.isArray(user.medicalId)
          ? (user.medicalId as Record<string, any>)
          : null;
      if (med && Array.isArray(med.detectionDismissals)) {
        userLogs = med.detectionDismissals;
      }
    } catch {
      userLogs = memoryDismissalLogs.filter((l) => l.userId === userId);
    }

    if (userLogs.length === 0) {
      userLogs = memoryDismissalLogs.filter((l) => l.userId === userId);
    }

    return NextResponse.json({
      success: true,
      data: userLogs,
      count: userLogs.length,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Failed to fetch dismissal logs" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/v1/detection/dismissals
 * Log every dismissal in PostgreSQL (User.medicalId.detectionDismissals) and memory fallback.
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();
    const { rule, timestamp, reason, metadata } = body;

    const entry: DismissalEntry = {
      userId,
      rule: rule || "unknown",
      timestamp: timestamp || new Date().toISOString(),
      metadata: {
        reason: reason || "User dismissed via I'm Okay button",
        ...metadata,
      },
    };

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { medicalId: true },
      });
      if (user) {
        const currentMed =
          user.medicalId && typeof user.medicalId === "object" && !Array.isArray(user.medicalId)
            ? (user.medicalId as Record<string, any>)
            : {};
        const existing: DismissalEntry[] = Array.isArray(currentMed.detectionDismissals)
          ? currentMed.detectionDismissals
          : [];
        await prisma.user.update({
          where: { id: userId },
          data: {
            medicalId: {
              ...currentMed,
              detectionDismissals: [entry, ...existing].slice(0, 100) as any,
            },
          },
        });
      }
    } catch {}

    memoryDismissalLogs.unshift(entry);
    if (memoryDismissalLogs.length > 200) {
      memoryDismissalLogs.pop();
    }

    console.log(`[DetectionTuning] Dismissal logged for user ${userId}: Rule=${entry.rule}`);

    return NextResponse.json({
      success: true,
      message: "Dismissal logged successfully for tuning",
      data: entry,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Failed to log dismissal" },
      { status: 500 }
    );
  }
}
