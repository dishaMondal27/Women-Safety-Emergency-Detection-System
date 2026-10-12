import { NextResponse } from "next/server";
import { MOCK_SAFETY_TIPS } from "@/lib/mock";

export const runtime = "nodejs";

/**
 * GET /api/tips
 * Returns curated safety tips and guides.
 * Consistent with existing backend response conventions: { success: true, data: [...] }
 */
export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: MOCK_SAFETY_TIPS,
      count: MOCK_SAFETY_TIPS.length,
    });
  } catch (error) {
    console.error("[GET /api/tips] error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch safety tips" },
      { status: 500 }
    );
  }
}
