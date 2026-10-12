import { NextRequest, NextResponse } from "next/server";
import { memoryCommunityReports } from "@/lib/store";

export const runtime = "nodejs";

/**
 * POST /api/community/report-abuse
 * Allows any community member to flag an inaccurate or abusive report.
 * Increments abuseReportCount and automatically moderates/hides if threshold exceeded.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { reportId, reason } = body;

    if (!reportId) {
      return NextResponse.json({ success: false, message: "Missing reportId" }, { status: 400 });
    }

    const reports = global.__memoryCommunityReports || memoryCommunityReports;
    const report = reports.find((r) => r.id === reportId);

    if (!report) {
      return NextResponse.json({ success: false, message: "Report not found" }, { status: 404 });
    }

    report.abuseReportCount = (report.abuseReportCount || 0) + 1;
    report.flaggedAbuse = true;

    // Moderation threshold: 2 or more abuse flags triggers automatic moderation/quarantine
    if (report.abuseReportCount >= 2) {
      report.moderated = true;
    }

    return NextResponse.json({
      success: true,
      message: "Abuse report submitted. Thank you for keeping community maps accurate.",
      data: {
        reportId,
        moderated: report.moderated,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: "Failed to report abuse: " + err.message },
      { status: 500 }
    );
  }
}
