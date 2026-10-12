import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { memoryUserLocations, LocationPoint } from "@/lib/store";

export const runtime = "nodejs";

/**
 * PATCH /api/location/update
 * Pushes new coordinates, storing latest coordinate + short telemetry history
 */
export async function PATCH(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();
    const { latitude, longitude, accuracy, address, speed, batteryLevel } = body;

    if (latitude === undefined || longitude === undefined) {
      return NextResponse.json(
        { success: false, message: "latitude and longitude required" },
        { status: 400 }
      );
    }

    const point: LocationPoint = {
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      accuracy: accuracy ? parseFloat(accuracy) : 4,
      address: address || "Bani Pur, Durgapur, West Bengal India - 713212",
      speed: speed ? parseFloat(speed) : 0,
      batteryLevel: batteryLevel ? parseInt(batteryLevel, 10) : 85,
      timestamp: new Date().toISOString(),
    };

    const userLoc = memoryUserLocations.get(userId) || { latest: point, history: [] };
    userLoc.history.unshift(userLoc.latest);
    if (userLoc.history.length > 25) userLoc.history.pop();
    userLoc.latest = point;
    memoryUserLocations.set(userId, userLoc);

    try {
      await prisma.locationPing.create({
        data: {
          userId,
          latitude: point.latitude,
          longitude: point.longitude,
          accuracy: point.accuracy,
          speed: point.speed,
        },
      });
    } catch {}

    return NextResponse.json({
      success: true,
      message: "Location updated successfully",
      data: {
        current: point,
        historyCount: userLoc.history.length,
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
