import { NextRequest, NextResponse } from "next/server";
import { getUserAuditLogs } from "@/lib/store";

export const runtime = "nodejs";

/**
 * GET /api/audit/logs
 * Returns chronological evidence access audit log for authenticated user.
 */
export async function GET(req: NextRequest) {
  try {
    const userId = "default-user";
    const logs = getUserAuditLogs(userId);

    return NextResponse.json({
      success: true,
      data: {
        logs,
        total: logs.length,
        disclaimer:
          "Audit logs record all access attempts to encrypted audio chunks, incident timeline reports, and medical ID records by contacts, responders, and your own devices.",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch audit log: " + err.message },
      { status: 500 }
    );
  }
}
