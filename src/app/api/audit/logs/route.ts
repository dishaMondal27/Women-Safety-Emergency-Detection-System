import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { fetchUserAuditLogs } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * GET /api/audit/logs
 * Returns chronological evidence access audit log for authenticated user.
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const logs = await fetchUserAuditLogs(userId);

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
