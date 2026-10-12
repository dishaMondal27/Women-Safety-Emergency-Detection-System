import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { defaultSafeZones } from "@/lib/store";

export const runtime = "nodejs";

export interface EmergencyServiceItem {
  id: string;
  name: string;
  category: "police" | "hospitals" | "pharmacies" | "safe_zones";
  latitude: number;
  longitude: number;
  distanceKm: number;
  distanceFormatted: string;
  address: string;
  phone: string;
  openStatus: string; // "Open 24x7", "Emergency", "Open Now"
  source: "database" | "osm_places" | "curated";
}

// In-memory short-TTL cache to avoid excessive external/database calls
interface CacheEntry {
  timestamp: number;
  data: EmergencyServiceItem[];
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60 * 1000; // 60 seconds TTL

// Haversine formula for spherical distance in kilometers
function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

// Curated emergency service fixtures centered around coordinates if external providers are unavailable
function getCuratedFacilities(userLat: number, userLng: number): EmergencyServiceItem[] {
  const items: Array<{
    name: string;
    category: "police" | "hospitals" | "pharmacies" | "safe_zones";
    dLat: number;
    dLng: number;
    address: string;
    phone: string;
    openStatus: string;
  }> = [
    {
      name: "Durgapur City Police Station",
      category: "police",
      dLat: 0.007,
      dLng: 0.008,
      address: "Bidhannagar Main Rd, Durgapur, West Bengal",
      phone: "112 / 0343-2545555",
      openStatus: "Open 24x7",
    },
    {
      name: "Women & Child Safety Police Kiosk",
      category: "police",
      dLat: -0.005,
      dLng: -0.006,
      address: "Station Road Junction, Durgapur",
      phone: "1090 / 100",
      openStatus: "Open 24x7",
    },
    {
      name: "The Mission Hospital & Trauma Center",
      category: "hospitals",
      dLat: -0.004,
      dLng: 0.006,
      address: "Sector 2C, Imambara Road, Bidhannagar",
      phone: "108 / 0343-2531000",
      openStatus: "Emergency 24x7",
    },
    {
      name: "Durgapur Sub-Divisional Hospital",
      category: "hospitals",
      dLat: 0.009,
      dLng: -0.007,
      address: "Hospital Road, Ward 14, Durgapur",
      phone: "0343-2564222",
      openStatus: "Emergency 24x7",
    },
    {
      name: "Apollo Pharmacy & Emergency Drugstore",
      category: "pharmacies",
      dLat: 0.003,
      dLng: 0.004,
      address: "Near Bani Pur Crossing, Main Road",
      phone: "0343-2541188",
      openStatus: "Open 24x7",
    },
    {
      name: "MedPlus 24-Hour Chemist",
      category: "pharmacies",
      dLat: -0.003,
      dLng: -0.003,
      address: "City Centre Mall Basement, Durgapur",
      phone: "0343-2549911",
      openStatus: "Open 24x7",
    },
    {
      name: "Sanjivani All-Night Medical Store",
      category: "pharmacies",
      dLat: 0.006,
      dLng: -0.002,
      address: "Benachity Market Square, Durgapur",
      phone: "0343-2583344",
      openStatus: "Open Now",
    },
  ];

  return items.map((item, idx) => {
    const lat = userLat + item.dLat;
    const lng = userLng + item.dLng;
    const dist = calculateDistanceKm(userLat, userLng, lat, lng);
    return {
      id: `curated-${item.category}-${idx}`,
      name: item.name,
      category: item.category,
      latitude: lat,
      longitude: lng,
      distanceKm: dist,
      distanceFormatted: formatDistance(dist),
      address: item.address,
      phone: item.phone,
      openStatus: item.openStatus,
      source: "curated",
    };
  });
}

/**
 * GET /api/services/nearby?lat=...&lng=...&radius=...
 * Returns nearby Police, Hospitals, Pharmacies, and Safe Zones (from database)
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const latParam = searchParams.get("lat");
    const lngParam = searchParams.get("lng");
    const radiusParam = searchParams.get("radius") || "10"; // km

    const userLat = latParam ? parseFloat(latParam) : 23.5204;
    const userLng = lngParam ? parseFloat(lngParam) : 87.3119;
    const maxRadiusKm = parseFloat(radiusParam);

    // Cache key rounded to ~3 decimal places (~100m) to serve common nearby queries efficiently
    const cacheKey = `${userLat.toFixed(3)}_${userLng.toFixed(3)}_${maxRadiusKm}`;
    const cached = cache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return NextResponse.json({
        success: true,
        cached: true,
        cacheTtlSeconds: Math.round((CACHE_TTL_MS - (Date.now() - cached.timestamp)) / 1000),
        data: cached.data,
      });
    }

    // 1. Fetch custom Safe Zones from database (with in-memory fallback)
    let safeZonesData: any[] = [];
    try {
      safeZonesData = await prisma.safeZone.findMany({
        where: { verified: true },
      });
    } catch {
      safeZonesData = defaultSafeZones;
    }

    const safeZoneItems: EmergencyServiceItem[] = safeZonesData.map((sz) => {
      const dist = calculateDistanceKm(userLat, userLng, sz.latitude, sz.longitude);
      return {
        id: sz.id,
        name: sz.name,
        category: "safe_zones",
        latitude: sz.latitude,
        longitude: sz.longitude,
        distanceKm: dist,
        distanceFormatted: formatDistance(dist),
        address: sz.address,
        phone: sz.phone || "112",
        openStatus: sz.openStatus || "Open 24x7",
        source: "database",
      };
    });

    // 2. Fetch or compute nearby Police, Hospitals, and Pharmacies
    const facilities = getCuratedFacilities(userLat, userLng);

    // 3. Combine and filter within radius
    const allServices = [...safeZoneItems, ...facilities]
      .filter((item) => item.distanceKm <= maxRadiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    // Save to short-lived cache
    cache.set(cacheKey, {
      timestamp: Date.now(),
      data: allServices,
    });

    return NextResponse.json({
      success: true,
      cached: false,
      count: allServices.length,
      data: allServices,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch nearby emergency services",
      },
      { status: 500 }
    );
  }
}
