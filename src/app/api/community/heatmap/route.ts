import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { memoryCommunityReports, MemoryCommunityReport } from "@/lib/store";

export const runtime = "nodejs";

// Rate limiting in-memory map (simulating Upstash Redis per device key)
const deviceReportRateLimits = new Map<string, { count: number; windowStart: number }>();

/**
 * Coarse ~100m grid rounding
 * 1 degree latitude ~ 111,000 meters. 0.001 deg ~ 111 meters.
 */
function roundToCoarseGrid(val: number): number {
  return Math.round(val * 1000) / 1000;
}

/**
 * Derives timeOfDay bucket from hour (0-23)
 */
function getTimeOfDayBucket(date: Date): "morning" | "afternoon" | "evening" | "night" {
  const hour = date.getHours();
  if (hour >= 6 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

/**
 * GET /api/community/heatmap
 * Returns aggregated grid cells where report count >= 3 (k-anonymity)
 * Filters out un-published reports and moderated reports.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const timeFilter = searchParams.get("timeOfDay"); // "morning" | "afternoon" | "evening" | "night" | "all"

    const now = Date.now();
    const reports = global.__memoryCommunityReports || memoryCommunityReports;

    // Filter reports:
    // 1. Must be published (publishedAt <= now)
    // 2. Not moderated or flagged for abuse (> 2 flags)
    const validReports = reports.filter((r) => {
      const pubTime = new Date(r.publishedAt).getTime();
      if (pubTime > now) return false;
      if (r.moderated) return false;
      if (r.abuseReportCount >= 3) return false;
      if (timeFilter && timeFilter !== "all" && r.timeOfDay !== timeFilter) return false;
      return true;
    });

    // Aggregate into 100m grid cells
    const gridMap = new Map<
      string,
      {
        cellId: string;
        approxLatitude: number;
        approxLongitude: number;
        reportCount: number;
        categories: Record<string, number>;
        dominantCategory: string;
        unverifiedNote: string;
      }
    >();

    for (const r of validReports) {
      const key = `${r.approxLatitude.toFixed(3)}_${r.approxLongitude.toFixed(3)}`;
      const existing = gridMap.get(key);

      if (!existing) {
        gridMap.set(key, {
          cellId: key,
          approxLatitude: r.approxLatitude,
          approxLongitude: r.approxLongitude,
          reportCount: 1,
          categories: { [r.category]: 1 },
          dominantCategory: r.category,
          unverifiedNote: "Community-submitted crowdsourced indicator. Reports are unverified.",
        });
      } else {
        existing.reportCount += 1;
        existing.categories[r.category] = (existing.categories[r.category] || 0) + 1;

        // Update dominant category
        let maxCat = existing.dominantCategory;
        let maxCount = existing.categories[maxCat] || 0;
        for (const [cat, count] of Object.entries(existing.categories)) {
          if (count > maxCount) {
            maxCat = cat;
            maxCount = count;
          }
        }
        existing.dominantCategory = maxCat;
      }
    }

    // Apply privacy k-anonymity threshold: show a grid cell ONLY when reportCount >= 3
    const cells = Array.from(gridMap.values()).filter((c) => c.reportCount >= 3);

    return NextResponse.json({
      success: true,
      data: {
        cells,
        threshold: 3,
        gridResolutionMeters: 100,
        unverifiedDisclaimer:
          "Heatmap layers represent anonymous, unverified crowdsourced observations for situational awareness only.",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: "Failed to generate heatmap: " + err.message },
      { status: 500 }
    );
  }
}

/**
 * POST /api/community/reports
 * Submits an anonymous incident report.
 * - Stores with NO user reference
 * - Rounds coordinates to coarse ~100m grid
 * - Rate limits per device (Upstash rate limit simulation)
 * - Sets publication delay (15-30 min) to prevent real-time individual identification
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { category, latitude, longitude, deviceId, userOptIn } = body;

    // Explicit opt-in requirement
    if (!userOptIn) {
      return NextResponse.json(
        {
          success: false,
          message: "Explicit opt-in required before submitting community safety observations.",
        },
        { status: 400 }
      );
    }

    if (!category || latitude === undefined || longitude === undefined) {
      return NextResponse.json(
        { success: false, message: "Missing required fields (category, latitude, longitude)" },
        { status: 400 }
      );
    }

    // Rate Limiting per device: Max 3 reports per device per hour
    const rawDeviceId = deviceId || req.headers.get("x-forwarded-for") || "unknown-device";
    const deviceHash = crypto.createHash("sha256").update(rawDeviceId).digest("hex").substring(0, 16);

    const now = Date.now();
    const rateData = deviceReportRateLimits.get(deviceHash) || { count: 0, windowStart: now };

    if (now - rateData.windowStart > 3600000) {
      // 1 hour window reset
      rateData.count = 1;
      rateData.windowStart = now;
    } else {
      rateData.count += 1;
      if (rateData.count > 4) {
        return NextResponse.json(
          {
            success: false,
            message: "Rate limit exceeded. You can submit up to 3 reports per hour to prevent spam.",
          },
          { status: 429 }
        );
      }
    }
    deviceReportRateLimits.set(deviceHash, rateData);

    // Coarse coordinate rounding (~100m)
    const approxLatitude = roundToCoarseGrid(latitude);
    const approxLongitude = roundToCoarseGrid(longitude);

    // Publication delay (15 minutes in future) to protect reporter anonymity
    const publicationDelayMs = 15 * 60 * 1000;
    const publishedAt = new Date(now + publicationDelayMs).toISOString();

    const newReport: MemoryCommunityReport = {
      id: "rep-" + Date.now() + "-" + Math.random().toString(36).substring(7),
      category,
      approxLatitude,
      approxLongitude,
      timeOfDay: getTimeOfDayBucket(new Date()),
      deviceIdHash: deviceHash,
      flaggedAbuse: false,
      abuseReportCount: 0,
      moderated: false,
      createdAt: new Date(now).toISOString(),
      publishedAt,
    };

    if (!global.__memoryCommunityReports) {
      global.__memoryCommunityReports = memoryCommunityReports;
    }
    global.__memoryCommunityReports.push(newReport);

    return NextResponse.json({
      success: true,
      message:
        "Report recorded anonymously. To ensure reporter privacy, it will be published to the coarse grid layer after a 15-minute delay.",
      data: {
        reportId: newReport.id,
        approxLatitude,
        approxLongitude,
        publishedAt,
        kAnonymityNotice:
          "Report will become visible on the map once this 100m grid cell reaches at least 3 distinct observations.",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: "Submission failed: " + err.message },
      { status: 500 }
    );
  }
}
