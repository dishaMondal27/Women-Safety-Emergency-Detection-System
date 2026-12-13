"use client";

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import L from "leaflet";
import { nativeHaptics } from "@/lib/native";
import { authenticatedFetch, safeHavensApi } from "@/lib/api";
import { Guardian, SafeHaven } from "@/lib/mock";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface LiveLocationEscortScreenProps {
  onStopSharing: () => void;
  guardians?: Guardian[];
  hasActiveSos?: boolean;
  onImSafe?: () => Promise<void>;
}

interface DestinationItem {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

interface RouteInfo {
  distanceKm: number;
  durationMin: number;
  coordinates: [number, number][]; // [lat, lng]
}

type MapStyleKey = "default" | "streets" | "satellite";
type SafeCategoryFilter = "all" | "police" | "hospital" | "pharmacy";

const MAP_TILE_CONFIG: Record<
  MapStyleKey,
  { label: string; icon: string; url: string; attribution: string }
> = {
  default: {
    label: "Default",
    icon: "map",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: "© Esri © OpenStreetMap",
  },
  streets: {
    label: "Streets",
    icon: "directions",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "© OpenStreetMap contributors",
  },
  satellite: {
    label: "Satellite",
    icon: "satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "© Esri World Imagery",
  },
};

const CATEGORY_CHIPS: {
  id: SafeCategoryFilter;
  label: string;
  icon: string;
}[] = [
  { id: "all", label: "Safe Zones", icon: "verified_user" },
  { id: "police", label: "Police", icon: "local_police" },
  { id: "hospital", label: "Hospitals", icon: "local_hospital" },
  { id: "pharmacy", label: "Pharmacies", icon: "local_pharmacy" },
];

async function queryNominatimPlaces(
  query: string,
  limit: number,
  biasLat?: number,
  biasLng?: number
): Promise<DestinationItem[]> {
  let viewbox = "";
  if (biasLat !== undefined && biasLng !== undefined) {
    const delta = 0.5;
    viewbox = `&viewbox=${biasLng - delta},${biasLat + delta},${biasLng + delta},${biasLat - delta}`;
  }

  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      query
    )}${viewbox}&limit=${limit}&addressdetails=1`
  );
  if (!res.ok) return [];
  const data = await res.json();
  return data.map((item: any) => ({
    name: item.name || item.display_name.split(",")[0],
    address: item.display_name,
    lat: parseFloat(item.lat),
    lng: parseFloat(item.lon),
  }));
}

export function LiveLocationEscortScreen({
  onStopSharing,
  guardians = [],
  hasActiveSos = false,
  onImSafe,
}: LiveLocationEscortScreenProps) {
  // Geolocation states
  const [userCoords, setUserCoords] = useState<{
    latitude: number;
    longitude: number;
    accuracy?: number;
    timestamp?: number;
  } | null>(null);
  const [manualCoords, setManualCoords] = useState<{
    latitude: number;
    longitude: number;
    label: string;
  } | null>(null);
  const [watchAttempt, setWatchAttempt] = useState(0);
  const [locationStatus, setLocationStatus] = useState<
    "loading" | "denied" | "unavailable" | "active"
  >("loading");

  // Manual area fallback modal/popover when GPS is blocked
  const [showManualAreaPicker, setShowManualAreaPicker] = useState(false);
  const [manualAreaQuery, setManualAreaQuery] = useState("");
  const [manualAreaResults, setManualAreaResults] = useState<DestinationItem[]>([]);
  const [isSearchingManualArea, setIsSearchingManualArea] = useState(false);

  // Navigation & Destination states
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<DestinationItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedDestination, setSelectedDestination] =
    useState<DestinationItem | null>(null);
  const [travelMode, setTravelMode] = useState<"walking" | "driving">("walking");
  const [routeInfo, setRouteInfo] = useState<RouteInfo | null>(null);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);

  // Google Maps-style UI states (layers, filters, bottom sheet, pan-search)
  const [mapStyle, setMapStyle] = useState<MapStyleKey>("default");
  const [showLayersMenu, setShowLayersMenu] = useState(false);
  const [safeLayerVisible, setSafeLayerVisible] = useState(true);
  const [activeCategory, setActiveCategory] = useState<SafeCategoryFilter>("all");
  const [nearbyHavens, setNearbyHavens] = useState<SafeHaven[]>([]);
  const [showSearchAreaBtn, setShowSearchAreaBtn] = useState(false);
  const [isFetchingHavens, setIsFetchingHavens] = useState(false);
  const [isSheetExpanded, setIsSheetExpanded] = useState(false);

  // Safety & Escort telemetry
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [isMarkingSafe, setIsMarkingSafe] = useState(false);
  const [isSafeSuccess, setIsSafeSuccess] = useState(false);
  const [isSharingLive, setIsSharingLive] = useState(false);
  const [isEndingEscort, setIsEndingEscort] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<{
    message: string;
    isError?: boolean;
  } | null>(null);
  const [activeShareUrl, setActiveShareUrl] = useState<string | null>(null);
  const [copiedActiveLink, setCopiedActiveLink] = useState(false);

  // Map DOM & Leaflet instances
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const manualOriginMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const safeLayerGroupRef = useRef<L.LayerGroup | null>(null);

  // Throttling references
  const lastPingTimeRef = useRef<number>(0);
  const lastPingCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastSafeFetchCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const activeShareTokenRef = useRef<string | null>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Battery status API
  useEffect(() => {
    if (typeof navigator !== "undefined" && "getBattery" in navigator) {
      (navigator as any)
        .getBattery()
        .then((battery: any) => {
          setBatteryLevel(Math.round(battery.level * 100));
          battery.addEventListener("levelchange", () => {
            setBatteryLevel(Math.round(battery.level * 100));
          });
        })
        .catch(() => {});
    }
  }, []);

  // 1. Throttled backend sync using PATCH /api/location/update
  const sendLocationPing = useCallback(
    async (coords: { latitude: number; longitude: number; accuracy?: number }) => {
      const now = Date.now();
      const lastTime = lastPingTimeRef.current;
      const lastCoords = lastPingCoordsRef.current;

      let distanceMeters = 999;
      if (lastCoords) {
        const dLat = (coords.latitude - lastCoords.lat) * 111320;
        const dLng =
          (coords.longitude - lastCoords.lng) *
          111320 *
          Math.cos((coords.latitude * Math.PI) / 180);
        distanceMeters = Math.sqrt(dLat * dLat + dLng * dLng);
      }

      if (now - lastTime < 12000 && distanceMeters < 15) {
        return;
      }

      lastPingTimeRef.current = now;
      lastPingCoordsRef.current = { lat: coords.latitude, lng: coords.longitude };

      try {
        await authenticatedFetch("/api/location/update", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracy: coords.accuracy || 10,
            batteryLevel: batteryLevel ?? 85,
            speed: 0,
          }),
        });
      } catch (err) {
        console.warn("[LiveLocation] Failed to sync position to server:", err);
      }
    },
    [batteryLevel]
  );

  // 2. Real Browser Geolocation Watcher
  useEffect(() => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setLocationStatus("unavailable");
      return;
    }

    setLocationStatus("loading");

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setUserCoords({ latitude, longitude, accuracy, timestamp: pos.timestamp });
        setLocationStatus("active");
        sendLocationPing({ latitude, longitude, accuracy });
      },
      (error) => {
        console.warn("[Geolocation] Error:", error.message);
        if (error.code === error.PERMISSION_DENIED) {
          setLocationStatus("denied");
        } else {
          setLocationStatus("unavailable");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 5000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [sendLocationPing, watchAttempt]);

  const handleRetryGps = useCallback(() => {
    nativeHaptics.light();
    if (typeof window === "undefined" || !navigator.geolocation) {
      setLocationStatus("unavailable");
      return;
    }
    setLocationStatus("loading");
    setWatchAttempt((prev) => prev + 1);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setUserCoords({ latitude, longitude, accuracy, timestamp: pos.timestamp });
        setManualCoords(null);
        setShowManualAreaPicker(false);
        setLocationStatus("active");
        sendLocationPing({ latitude, longitude, accuracy });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setLocationStatus("denied");
        } else {
          setLocationStatus("unavailable");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [sendLocationPing]);

  // 3. Initialize Interactive Full-Bleed Leaflet Map
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    if (!mapInstanceRef.current) {
      const map = L.map(container, {
        center: [22.5726, 88.3639],
        zoom: 15,
        zoomControl: false,
        attributionControl: false,
      });

      const initialTile = MAP_TILE_CONFIG.default;
      const tileLayer = L.tileLayer(initialTile.url, {
        maxZoom: 19,
      }).addTo(map);
      tileLayerRef.current = tileLayer;

      const safeGroup = L.layerGroup();
      safeLayerGroupRef.current = safeGroup;
      safeGroup.addTo(map);

      map.on("moveend", () => {
        const center = map.getCenter();
        const prev = lastSafeFetchCoordsRef.current;
        if (!prev) {
          setShowSearchAreaBtn(true);
          return;
        }
        const dLat = (center.lat - prev.lat) * 111320;
        const dLng =
          (center.lng - prev.lng) * 111320 * Math.cos((center.lat * Math.PI) / 180);
        if (Math.sqrt(dLat * dLat + dLng * dLng) > 900) {
          setShowSearchAreaBtn(true);
        }
      });

      map.on("click", () => {
        setShowLayersMenu(false);
      });

      mapInstanceRef.current = map;
    }

    const resizeObserver = new ResizeObserver(() => {
      mapInstanceRef.current?.invalidateSize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        tileLayerRef.current = null;
        userMarkerRef.current = null;
        accuracyCircleRef.current = null;
        manualOriginMarkerRef.current = null;
        destMarkerRef.current = null;
        routePolylineRef.current = null;
        safeLayerGroupRef.current = null;
      }
    };
  }, []);

  // Swap tile layer when user changes Map Style (Default / Streets / Satellite)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileCfg = MAP_TILE_CONFIG[mapStyle];
    tileLayerRef.current = L.tileLayer(tileCfg.url, { maxZoom: 19 }).addTo(map);
  }, [mapStyle]);

  // 4. Update User GPS Marker / Accuracy Circle or Manual Origin Marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (userCoords) {
      if (manualOriginMarkerRef.current) {
        manualOriginMarkerRef.current.remove();
        manualOriginMarkerRef.current = null;
      }

      const latLng: [number, number] = [userCoords.latitude, userCoords.longitude];
      const customUserIcon = L.divIcon({
        html: `
          <div class="relative flex items-center justify-center w-9 h-9">
            <span class="w-9 h-9 rounded-full bg-blue-500/25 animate-ping absolute"></span>
            <div class="w-4 h-4 rounded-full bg-blue-600 border-[2.5px] border-white shadow-md"></div>
          </div>
        `,
        className: "custom-user-marker !bg-transparent !border-0",
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });

      if (!userMarkerRef.current) {
        userMarkerRef.current = L.marker(latLng, { icon: customUserIcon }).addTo(map);
        map.setView(latLng, 15);
      } else {
        userMarkerRef.current.setLatLng(latLng);
      }

      if (userCoords.accuracy && userCoords.accuracy > 0) {
        if (!accuracyCircleRef.current) {
          accuracyCircleRef.current = L.circle(latLng, {
            radius: Math.min(userCoords.accuracy, 100),
            color: "#2563eb",
            weight: 1,
            opacity: 0.35,
            fillColor: "#3b82f6",
            fillOpacity: 0.12,
          }).addTo(map);
        } else {
          accuracyCircleRef.current.setLatLng(latLng);
          accuracyCircleRef.current.setRadius(Math.min(userCoords.accuracy, 100));
        }
      }
    } else if (manualCoords) {
      const latLng: [number, number] = [manualCoords.latitude, manualCoords.longitude];
      const safeLabel = escapeHtml(manualCoords.label);
      const manualIcon = L.divIcon({
        html: `
          <div style="transform: translate(-50%, -50%); width: max-content;" class="flex flex-col items-center">
            <div class="w-6 h-6 rounded-full bg-amber-600 text-white flex items-center justify-center shadow-md border-2 border-white">
              <span class="material-symbols-outlined text-[14px]">location_searching</span>
            </div>
            <div class="bg-amber-700 text-white text-[9px] px-1.5 py-0.5 rounded shadow mt-0.5 font-bold whitespace-nowrap max-w-[120px] truncate">
              ${safeLabel}
            </div>
          </div>
        `,
        className: "manual-origin-marker !bg-transparent !border-0",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      if (!manualOriginMarkerRef.current) {
        manualOriginMarkerRef.current = L.marker(latLng, { icon: manualIcon }).addTo(map);
      } else {
        manualOriginMarkerRef.current.setLatLng(latLng);
        manualOriginMarkerRef.current.setIcon(manualIcon);
      }
      map.setView(latLng, 14);
    }
  }, [userCoords, manualCoords]);

  const effectiveLat = userCoords?.latitude ?? manualCoords?.latitude;
  const effectiveLng = userCoords?.longitude ?? manualCoords?.longitude;

  // Fetch nearby Safe Havens from /api/services/nearby for given coordinates
  const fetchNearbySafeHavens = useCallback(async (lat: number, lng: number) => {
    setIsFetchingHavens(true);
    lastSafeFetchCoordsRef.current = { lat, lng };
    setShowSearchAreaBtn(false);
    try {
      const havens = await safeHavensApi.getNearby(lat, lng, 5);
      setNearbyHavens(havens);
    } catch {
      // ignore transient error
    } finally {
      setIsFetchingHavens(false);
    }
  }, []);

  // Automatically fetch nearby Safe Havens when live GPS or manual origin updates significantly
  useEffect(() => {
    if (effectiveLat === undefined || effectiveLng === undefined) return;

    const prev = lastSafeFetchCoordsRef.current;
    if (prev) {
      const dLat = (effectiveLat - prev.lat) * 111320;
      const dLng =
        (effectiveLng - prev.lng) * 111320 * Math.cos((effectiveLat * Math.PI) / 180);
      if (Math.sqrt(dLat * dLat + dLng * dLng) < 500) {
        return;
      }
    }

    fetchNearbySafeHavens(effectiveLat, effectiveLng);
  }, [effectiveLat, effectiveLng, fetchNearbySafeHavens]);

  // Filter & plot Safe Haven pins on the Leaflet layer group
  const filteredHavens = useMemo(() => {
    if (activeCategory === "all") return nearbyHavens;
    return nearbyHavens.filter((h) => h.type === activeCategory);
  }, [nearbyHavens, activeCategory]);

  useEffect(() => {
    const group = safeLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    filteredHavens.slice(0, 12).forEach((haven) => {
      if (typeof haven.lat !== "number" || typeof haven.lng !== "number") return;
      const badgeColor =
        haven.type === "police"
          ? "bg-blue-600"
          : haven.type === "hospital"
          ? "bg-rose-600"
          : haven.type === "pharmacy"
          ? "bg-emerald-600"
          : "bg-primary";
      const safeName = escapeHtml(haven.name);
      const safeDistance = escapeHtml(haven.distance || "");
      const safeAddress = escapeHtml(haven.address || "");

      const icon = L.divIcon({
        html: `
          <div style="transform: translate(-50%, -50%); width: max-content;" class="flex items-center gap-1.5 bg-white/95 dark:bg-[#1E1329]/95 text-slate-800 dark:text-white px-2.5 py-1 rounded-full shadow-md border border-black/15 text-[10px] font-bold whitespace-nowrap max-w-[170px]">
            <span class="w-2 h-2 rounded-full shrink-0 ${badgeColor}"></span>
            <span class="truncate">${safeName}</span>
          </div>
        `,
        className: `safe-node-${haven.type} !bg-transparent !border-0`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([haven.lat, haven.lng], { icon }).addTo(group);
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.35"><strong>${safeName}</strong><br/><span style="color:#666">${safeDistance}${
          safeAddress ? ` • ${safeAddress}` : ""
        }</span></div>`
      );
    });
  }, [filteredHavens]);

  // 5. Toggle Safe Layers Visibility
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = safeLayerGroupRef.current;
    if (!map || !group) return;

    if (safeLayerVisible) {
      if (!map.hasLayer(group)) group.addTo(map);
    } else {
      if (map.hasLayer(group)) map.removeLayer(group);
    }
  }, [safeLayerVisible]);

  // 6. Destination Search Handler (Nominatim OpenStreetMap search)
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);

    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    if (query.trim().length < 3) {
      setSearchResults([]);
      return;
    }

    searchTimeoutRef.current = setTimeout(async () => {
      setIsSearching(true);
      try {
        const items = await queryNominatimPlaces(query, 5, effectiveLat, effectiveLng);
        setSearchResults(items);
      } catch (err) {
        console.warn("[Destination Search] Error:", err);
      } finally {
        setIsSearching(false);
      }
    }, 450);
  };

  const handleSelectDestination = (dest: DestinationItem) => {
    nativeHaptics.light();
    setSelectedDestination(dest);
    setSearchQuery(dest.name);
    setSearchResults([]);
    setIsSheetExpanded(true);
    if (mapInstanceRef.current && effectiveLat === undefined) {
      mapInstanceRef.current.setView([dest.lat, dest.lng], 15, { animate: true });
    }
  };

  // 8. Calculate Real Route via OSRM
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedDestination) {
      setRouteInfo(null);
      if (routePolylineRef.current) {
        routePolylineRef.current.remove();
        routePolylineRef.current = null;
      }
      if (destMarkerRef.current) {
        destMarkerRef.current.remove();
        destMarkerRef.current = null;
      }
      return;
    }

    const endLng = selectedDestination.lng;
    const endLat = selectedDestination.lat;
    const safeDestName = escapeHtml(selectedDestination.name);

    const destIcon = L.divIcon({
      html: `
        <div style="transform: translate(-50%, -65%); width: max-content;" class="flex flex-col items-center">
          <div class="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg border-2 border-white">
            <span class="material-symbols-outlined text-[18px]">location_on</span>
          </div>
          <div class="bg-slate-900/90 text-white text-[10px] px-2 py-0.5 rounded-md shadow mt-0.5 font-bold whitespace-nowrap max-w-[140px] truncate">
            ${safeDestName}
          </div>
        </div>
      `,
      className: "custom-dest-marker !bg-transparent !border-0",
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    if (!destMarkerRef.current) {
      destMarkerRef.current = L.marker([endLat, endLng], { icon: destIcon }).addTo(map);
    } else {
      destMarkerRef.current.setLatLng([endLat, endLng]);
      destMarkerRef.current.setIcon(destIcon);
    }

    if (effectiveLat === undefined || effectiveLng === undefined) {
      setRouteInfo(null);
      return;
    }

    const startLng = effectiveLng;
    const startLat = effectiveLat;
    setIsCalculatingRoute(true);
    const osrmProfile = travelMode === "walking" ? "foot" : "car";

    fetch(
      `https://router.project-osrm.org/route/v1/${osrmProfile}/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`
    )
      .then((res) => res.json())
      .then((data) => {
        if (data.code === "Ok" && data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const distKm = parseFloat((route.distance / 1000).toFixed(1));
          const durMin = Math.max(1, Math.round(route.duration / 60));
          const coords: [number, number][] = route.geometry.coordinates.map(
            (c: [number, number]) => [c[1], c[0]]
          );

          setRouteInfo({ distanceKm: distKm, durationMin: durMin, coordinates: coords });

          if (routePolylineRef.current) routePolylineRef.current.remove();
          routePolylineRef.current = L.polyline(coords, {
            color: "#1a73e8",
            weight: 5,
            opacity: 0.9,
            dashArray: travelMode === "walking" ? "8, 6" : undefined,
            lineCap: "round",
            lineJoin: "round",
          }).addTo(map);

          map.fitBounds(
            L.latLngBounds([
              [startLat, startLng],
              [endLat, endLng],
            ]),
            { padding: [60, 120], maxZoom: 16 }
          );
        } else {
          const straightCoords: [number, number][] = [
            [startLat, startLng],
            [endLat, endLng],
          ];
          const dLat = (endLat - startLat) * 111.32;
          const dLng =
            (endLng - startLng) * 111.32 * Math.cos((startLat * Math.PI) / 180);
          const straightDist = parseFloat(Math.sqrt(dLat * dLat + dLng * dLng).toFixed(1));
          const speed = travelMode === "walking" ? 4.5 : 28;
          const straightDur = Math.max(1, Math.round((straightDist / speed) * 60));

          setRouteInfo({
            distanceKm: straightDist,
            durationMin: straightDur,
            coordinates: straightCoords,
          });

          if (routePolylineRef.current) routePolylineRef.current.remove();
          routePolylineRef.current = L.polyline(straightCoords, {
            color: "#1a73e8",
            weight: 5,
            opacity: 0.9,
            dashArray: "8, 6",
          }).addTo(map);

          map.fitBounds(
            L.latLngBounds([
              [startLat, startLng],
              [endLat, endLng],
            ]),
            { padding: [60, 120] }
          );
        }
      })
      .catch((err) => {
        console.warn("[Routing Engine] Error:", err);
      })
      .finally(() => {
        setIsCalculatingRoute(false);
      });
  }, [effectiveLat, effectiveLng, selectedDestination, travelMode]);

  // Manual area search when GPS is denied/unavailable
  const handleManualAreaSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = manualAreaQuery.trim();
    if (q.length < 2) return;
    setIsSearchingManualArea(true);
    try {
      const items = await queryNominatimPlaces(q, 4);
      setManualAreaResults(items);
    } catch {
      // ignore search error
    } finally {
      setIsSearchingManualArea(false);
    }
  };

  // Search current visible map center for Safe Havens ("Search this area" / category chip click)
  const handleSearchCurrentMapArea = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const center = map.getCenter();
    nativeHaptics.light();
    fetchNearbySafeHavens(center.lat, center.lng);
  };

  const handleCategoryClick = (catId: SafeCategoryFilter) => {
    nativeHaptics.light();
    setActiveCategory(catId);
    setSafeLayerVisible(true);
    if (nearbyHavens.length === 0 && mapInstanceRef.current) {
      const center = mapInstanceRef.current.getCenter();
      fetchNearbySafeHavens(center.lat, center.lng);
    }
  };

  const handleRecenter = () => {
    nativeHaptics.light();
    if (mapInstanceRef.current && effectiveLat !== undefined && effectiveLng !== undefined) {
      mapInstanceRef.current.setView([effectiveLat, effectiveLng], 15, { animate: true });
    } else if (locationStatus === "denied" || locationStatus === "unavailable") {
      handleRetryGps();
    }
  };

  const handleImSafe = async () => {
    nativeHaptics.medium();
    setIsMarkingSafe(true);
    setShareFeedback(null);
    try {
      if (onImSafe) {
        await onImSafe();
      } else {
        const res = await authenticatedFetch("/api/v1/emergency/resolve", {
          method: "POST",
        });
        if (!res.ok) {
          throw new Error("Could not record safe status on server.");
        }
      }

      if (userCoords) {
        await authenticatedFetch("/api/location/update", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            latitude: userCoords.latitude,
            longitude: userCoords.longitude,
            accuracy: userCoords.accuracy || 10,
            batteryLevel: batteryLevel ?? 85,
            speed: 0,
          }),
        }).catch(() => {});
      }

      setIsSafeSuccess(true);
      setShareFeedback({
        message: hasActiveSos
          ? "Active SOS resolved and safety circle updated."
          : "Safe check-in confirmed.",
      });
      setTimeout(() => setIsSafeSuccess(false), 3000);
    } catch (err: any) {
      setShareFeedback({
        message: err?.message || "Failed to send safe confirmation. Please retry.",
        isError: true,
      });
    } finally {
      setIsMarkingSafe(false);
    }
  };

  const handleShareLiveLocation = async () => {
    nativeHaptics.light();
    setIsSharingLive(true);
    setShareFeedback(null);
    try {
      const res = await authenticatedFetch("/api/location/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expiresInHours: 4 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.data?.shareUrl) {
        setShareFeedback({
          message: data?.message || "Failed to generate live share link.",
          isError: true,
        });
        return;
      }

      const fullUrl = `${window.location.origin}${data.data.shareUrl}`;
      activeShareTokenRef.current = data.data.token || null;
      setActiveShareUrl(fullUrl);
      setIsSheetExpanded(true);

      let copied = false;
      if (navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(fullUrl);
          copied = true;
        } catch {
          copied = false;
        }
      }

      setShareFeedback({
        message: copied
          ? "Encrypted live link copied to clipboard!"
          : "Encrypted live link ready below.",
      });
    } catch {
      setShareFeedback({
        message: "Network error while generating share link.",
        isError: true,
      });
    } finally {
      setIsSharingLive(false);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!activeShareUrl || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(activeShareUrl);
      setCopiedActiveLink(true);
      setTimeout(() => setCopiedActiveLink(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleEndEscort = async () => {
    nativeHaptics.medium();
    setIsEndingEscort(true);
    try {
      await authenticatedFetch("/api/location/share", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          activeShareTokenRef.current ? { token: activeShareTokenRef.current } : {}
        ),
      }).catch(() => {});
      activeShareTokenRef.current = null;
      setActiveShareUrl(null);
    } finally {
      setIsEndingEscort(false);
      onStopSharing();
    }
  };

  const guardianCount = Array.isArray(guardians) ? guardians.length : 0;
  const guardianEscortText =
    guardianCount === 0
      ? "No Guardians Added"
      : locationStatus === "active"
      ? guardianCount === 1
        ? "1 Guardian Live Escorting"
        : `${guardianCount} Guardians Live Escorting`
      : guardianCount === 1
      ? "1 Guardian Standby"
      : `${guardianCount} Guardians Standby`;

  const guardianNamesText =
    guardianCount > 0
      ? guardians
          .slice(0, 3)
          .map((g) => g.name)
          .join(", ") + (guardianCount > 3 ? ` +${guardianCount - 3} more` : "")
      : "Add a trusted guardian in Circle";

  const statusPill = {
    active: {
      dot: "bg-emerald-500",
      text: `Live GPS${userCoords?.accuracy ? ` • ±${Math.round(userCoords.accuracy)}m` : ""} • Encrypted`,
      bg: "bg-white/95 dark:bg-[#1E1329]/95 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
    },
    loading: {
      dot: "bg-amber-500 animate-pulse",
      text: "Acquiring GPS...",
      bg: "bg-white/95 dark:bg-[#1E1329]/95 text-amber-700 dark:text-amber-300 border-amber-500/20",
    },
    denied: {
      dot: "bg-rose-500",
      text: manualCoords ? `Manual Area: ${manualCoords.label}` : "GPS Blocked",
      bg: "bg-rose-50/95 dark:bg-rose-950/90 text-rose-700 dark:text-rose-200 border-rose-500/25",
    },
    unavailable: {
      dot: "bg-amber-500",
      text: manualCoords ? `Manual Area: ${manualCoords.label}` : "GPS Unavailable",
      bg: "bg-amber-50/95 dark:bg-amber-950/90 text-amber-800 dark:text-amber-200 border-amber-500/25",
    },
  }[locationStatus];

  return (
    <div className="relative flex-1 min-h-[480px] w-full overflow-hidden bg-surface-container">
      {/* 1. Full-Bleed Map Canvas */}
      <div ref={mapContainerRef} className="absolute inset-0 z-0" />

      {/* 2. Floating Google Maps-Style Top Search, Category Chips & Compact GPS Pill */}
      <div className="absolute top-3 left-3 right-3 z-20 pointer-events-none space-y-2">
        {/* Search Bar */}
        <div className="pointer-events-auto relative">
          <div className="h-11 flex items-center bg-white/95 dark:bg-[#1E1329]/95 backdrop-blur-md rounded-full border border-black/10 dark:border-primary/20 shadow-lg px-3.5">
            {selectedDestination ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedDestination(null);
                  setSearchQuery("");
                }}
                aria-label="Back to search"
                className="text-on-surface-variant hover:text-primary mr-2 flex items-center"
              >
                <span className="material-symbols-outlined text-[20px]">arrow_back</span>
              </button>
            ) : (
              <span className="material-symbols-outlined text-primary text-[20px] mr-2">
                search
              </span>
            )}
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Where are you going?"
              className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none"
            />
            {isSearching && (
              <span className="material-symbols-outlined text-primary text-[18px] animate-spin ml-2">
                progress_activity
              </span>
            )}
            {(searchQuery || selectedDestination) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDestination(null);
                  setSearchQuery("");
                  setSearchResults([]);
                }}
                aria-label="Clear search"
                className="text-on-surface-variant hover:text-on-surface ml-1.5 flex items-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            )}
          </div>

          {/* Search Autocomplete Dropdown */}
          {searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white/98 dark:bg-[#1E1329]/98 backdrop-blur-md border border-black/10 dark:border-primary/20 rounded-2xl shadow-xl overflow-hidden z-40 divide-y divide-black/5 dark:divide-primary/10 max-h-56 overflow-y-auto">
              {searchResults.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectDestination(item)}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-primary/5 transition-colors flex items-start gap-2.5"
                >
                  <span className="material-symbols-outlined text-rose-600 text-[18px] mt-0.5">
                    location_on
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-on-surface truncate">{item.name}</p>
                    <p className="text-[10px] text-on-surface-variant truncate">
                      {item.address}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Google Maps-style Horizontal Quick Filter Chips */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {CATEGORY_CHIPS.map((chip) => {
            const isSelected = activeCategory === chip.id && safeLayerVisible;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => handleCategoryClick(chip.id)}
                className={`shrink-0 h-8 px-3 rounded-full text-[11px] font-bold flex items-center gap-1.5 shadow-md border transition-all ${
                  isSelected
                    ? "bg-primary text-white border-primary"
                    : "bg-white/95 dark:bg-[#1E1329]/95 text-on-surface border-black/10 dark:border-primary/20 hover:bg-white"
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">{chip.icon}</span>
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Compact GPS Status Strip + Pan "Search this area" button */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            className={`pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-md border backdrop-blur-md ${statusPill.bg}`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${statusPill.dot}`} />
            <span className="truncate max-w-[165px]">{statusPill.text}</span>

            {(locationStatus === "denied" || locationStatus === "unavailable") && (
              <>
                <span className="opacity-30">|</span>
                <button
                  type="button"
                  onClick={handleRetryGps}
                  className="font-bold underline hover:opacity-80"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualAreaPicker((v) => !v)}
                  className="font-bold underline hover:opacity-80 ml-1"
                >
                  Set Area
                </button>
              </>
            )}
          </div>

          {showSearchAreaBtn && (
            <button
              type="button"
              onClick={handleSearchCurrentMapArea}
              disabled={isFetchingHavens}
              className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 dark:bg-[#1E1329]/95 text-primary dark:text-primary-fixed text-[11px] font-bold shadow-md border border-primary/20 hover:bg-white transition-colors"
            >
              <span
                className={`material-symbols-outlined text-[14px] ${
                  isFetchingHavens ? "animate-spin" : ""
                }`}
              >
                refresh
              </span>
              {isFetchingHavens ? "Searching..." : "Search this area"}
            </button>
          )}
        </div>

        {/* Compact Popover for Manual Area Selection when GPS is Blocked */}
        {showManualAreaPicker && locationStatus !== "active" && (
          <div className="pointer-events-auto bg-white/98 dark:bg-[#1E1329]/98 backdrop-blur-md p-2.5 rounded-2xl shadow-xl border border-black/10 dark:border-primary/20 space-y-2">
            <form onSubmit={handleManualAreaSearch} className="flex gap-1.5">
              <input
                type="text"
                value={manualAreaQuery}
                onChange={(e) => setManualAreaQuery(e.target.value)}
                placeholder="Enter neighborhood, city, or landmark..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-surface-container/60 dark:bg-surface-container text-on-surface placeholder:text-on-surface-variant text-xs focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSearchingManualArea}
                className="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-60"
              >
                {isSearchingManualArea ? "..." : "Find"}
              </button>
              <button
                type="button"
                onClick={() => setShowManualAreaPicker(false)}
                aria-label="Close manual area search"
                className="px-2 rounded-xl text-on-surface-variant hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </form>
            {manualAreaResults.length > 0 && (
              <div className="divide-y divide-black/5 dark:divide-primary/10 max-h-36 overflow-y-auto">
                {manualAreaResults.map((area, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setManualCoords({
                        latitude: area.lat,
                        longitude: area.lng,
                        label: area.name,
                      });
                      setManualAreaResults([]);
                      setShowManualAreaPicker(false);
                    }}
                    className="w-full text-left px-2 py-1.5 hover:bg-primary/5 rounded-lg transition-colors"
                  >
                    <p className="text-xs font-bold text-on-surface truncate">{area.name}</p>
                    <p className="text-[10px] text-on-surface-variant truncate">
                      {area.address}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Right-Side Floating Google Maps Controls (Layers, Safe Zones, Zoom, My Location) */}
      <div
        className={`absolute right-3 bottom-[130px] z-20 flex flex-col items-end gap-2 transition-all duration-200 ${
          isSheetExpanded
            ? "opacity-0 pointer-events-none translate-y-2"
            : "opacity-100"
        }`}
      >
        {/* Layers Switcher Popover */}
        {showLayersMenu && (
          <div className="bg-white/95 dark:bg-[#1E1329]/95 backdrop-blur-md p-1.5 rounded-2xl shadow-xl border border-black/10 dark:border-primary/20 flex items-center gap-1 mb-0.5">
            {(Object.keys(MAP_TILE_CONFIG) as MapStyleKey[]).map((key) => {
              const cfg = MAP_TILE_CONFIG[key];
              const selected = mapStyle === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setMapStyle(key);
                    setShowLayersMenu(false);
                    nativeHaptics.light();
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center gap-0.5 transition-colors ${
                    selected
                      ? "bg-primary text-white"
                      : "text-on-surface hover:bg-surface-container"
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">{cfg.icon}</span>
                  {cfg.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Map Type / Layers FAB */}
        <button
          type="button"
          onClick={() => {
            setShowLayersMenu((v) => !v);
            nativeHaptics.light();
          }}
          aria-label="Map layers"
          className="w-10 h-10 rounded-full bg-white/95 dark:bg-[#1E1329]/95 backdrop-blur-md text-on-surface flex items-center justify-center shadow-lg border border-black/10 dark:border-primary/20 active:scale-95 transition-transform"
        >
          <span className="material-symbols-outlined text-[20px]">layers</span>
        </button>

        {/* Toggle Safe Zone Pins FAB */}
        <button
          type="button"
          onClick={() => {
            setSafeLayerVisible((prev) => !prev);
            nativeHaptics.light();
          }}
          aria-label="Toggle safe zones"
          className={`w-10 h-10 rounded-full backdrop-blur-md flex items-center justify-center shadow-lg border active:scale-95 transition-transform ${
            safeLayerVisible
              ? "bg-primary text-white border-primary"
              : "bg-white/95 dark:bg-[#1E1329]/95 text-on-surface border-black/10"
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">verified_user</span>
        </button>

        {/* Stacked Zoom + / - Pill */}
        <div className="bg-white/95 dark:bg-[#1E1329]/95 backdrop-blur-md rounded-full shadow-lg border border-black/10 dark:border-primary/20 flex flex-col overflow-hidden">
          <button
            type="button"
            onClick={() => {
              mapInstanceRef.current?.zoomIn();
              nativeHaptics.light();
            }}
            aria-label="Zoom in"
            className="w-10 h-9 text-on-surface hover:bg-black/5 flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[19px]">add</span>
          </button>
          <div className="h-px bg-black/10 dark:bg-white/10 mx-2" />
          <button
            type="button"
            onClick={() => {
              mapInstanceRef.current?.zoomOut();
              nativeHaptics.light();
            }}
            aria-label="Zoom out"
            className="w-10 h-9 text-on-surface hover:bg-black/5 flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[19px]">remove</span>
          </button>
        </div>

        {/* My Location / Recenter FAB */}
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Center on live location"
          className="w-10 h-10 rounded-full bg-white/95 dark:bg-[#1E1329]/95 backdrop-blur-md text-primary dark:text-primary-fixed flex items-center justify-center shadow-lg border border-black/10 dark:border-primary/20 active:scale-95 transition-transform"
        >
          <span className="material-symbols-outlined text-[20px]">my_location</span>
        </button>
      </div>

      {/* Subtle Map Tile Attribution Above Sheet */}
      {!isSheetExpanded && (
        <div className="absolute left-2.5 bottom-[124px] z-10 pointer-events-none px-1.5 py-0.5 rounded bg-white/75 dark:bg-black/50 text-[9px] text-slate-600 dark:text-slate-300">
          {MAP_TILE_CONFIG[mapStyle].attribution}
        </div>
      )}

      {/* 4. Collapsible Google Maps-Style Bottom Sheet */}
      <div className="absolute left-0 right-0 bottom-0 z-30 bg-surface-container-lowest/98 dark:bg-[#1E1329]/98 backdrop-blur-xl rounded-t-3xl shadow-[0_-8px_30px_rgba(0,0,0,0.14)] border-t border-primary/10 transition-all duration-200 max-h-[68%] flex flex-col">
        {/* Sheet Drag / Expand Handle */}
        <button
          type="button"
          onClick={() => setIsSheetExpanded((v) => !v)}
          className="w-full pt-2 pb-1.5 px-4 flex flex-col items-center gap-1.5 text-left"
          aria-label={isSheetExpanded ? "Collapse escort panel" : "Expand escort panel"}
        >
          <span className="w-10 h-1 rounded-full bg-on-surface-variant/25" />
          <div className="w-full flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-primary-fixed dark:bg-primary-container flex items-center justify-center text-primary dark:text-primary-fixed font-bold text-xs shrink-0">
                {guardianCount}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-on-surface truncate">
                  {guardianEscortText}
                </p>
                <p className="text-[11px] text-on-surface-variant truncate">
                  {routeInfo && selectedDestination
                    ? `${travelMode === "walking" ? "Walk" : "Drive"} • ${
                        routeInfo.distanceKm
                      } km • ~${routeInfo.durationMin} min`
                    : guardianNamesText}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {batteryLevel !== null && (
                <span className="text-[10px] font-semibold text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-full">
                  {batteryLevel}%
                </span>
              )}
              <span className="material-symbols-outlined text-[20px] text-on-surface-variant">
                {isSheetExpanded ? "expand_more" : "expand_less"}
              </span>
            </div>
          </div>
        </button>

        {/* Primary Action Buttons (Always visible without scrolling) */}
        <div className="px-4 pb-3 pt-1 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleImSafe}
            disabled={isMarkingSafe}
            className={`h-10 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] border disabled:opacity-60 ${
              isSafeSuccess
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-surface-container-low dark:bg-surface-container text-primary dark:text-primary-fixed border-primary/20 hover:bg-primary/5"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">
              {isSafeSuccess ? "check_circle" : "verified"}
            </span>
            {isMarkingSafe
              ? "Updating..."
              : isSafeSuccess
              ? hasActiveSos
                ? "SOS Resolved!"
                : "Safe Confirmed!"
              : hasActiveSos
              ? "I'm Safe (Resolve)"
              : "I'm Safe"}
          </button>

          <button
            type="button"
            onClick={handleShareLiveLocation}
            disabled={isSharingLive}
            className="h-10 rounded-full bg-primary-container text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] shadow-sm hover:opacity-95 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[16px]">share_location</span>
            {isSharingLive ? "Creating Link..." : "Share Location"}
          </button>
        </div>

        {/* Expanded Details: Route Navigation, Share Link & End Escort */}
        {isSheetExpanded && (
          <div className="px-4 pb-4 space-y-3 overflow-y-auto border-t border-primary/10 pt-3">
            {/* Destination & Route Info */}
            {selectedDestination && (
              <div className="bg-surface-container-low dark:bg-surface-container rounded-2xl p-3 border border-primary/10 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">
                      Route To
                    </span>
                    <p className="text-xs font-bold text-on-surface truncate">
                      {selectedDestination.name}
                    </p>
                    <p className="text-[10px] text-on-surface-variant truncate">
                      {selectedDestination.address}
                    </p>
                  </div>

                  <div className="flex items-center bg-surface-container-lowest dark:bg-[#1E1329] rounded-full p-0.5 border border-primary/10 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setTravelMode("walking");
                        nativeHaptics.light();
                      }}
                      className={`px-2 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                        travelMode === "walking"
                          ? "bg-primary text-white"
                          : "text-on-surface-variant"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        directions_walk
                      </span>
                      Walk
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTravelMode("driving");
                        nativeHaptics.light();
                      }}
                      className={`px-2 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                        travelMode === "driving"
                          ? "bg-primary text-white"
                          : "text-on-surface-variant"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        directions_car
                      </span>
                      Drive
                    </button>
                  </div>
                </div>

                {effectiveLat === undefined ? (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Allow GPS or tap &ldquo;Set Area&rdquo; above to compute distance &amp; ETA from
                    your starting location.
                  </p>
                ) : (
                  <div className="pt-2 border-t border-primary/10 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-on-surface-variant">Distance</span>
                      <p className="text-sm font-black text-primary dark:text-primary-fixed">
                        {isCalculatingRoute
                          ? "Calculating..."
                          : routeInfo
                          ? `${routeInfo.distanceKm} km`
                          : "--"}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-on-surface-variant">ETA</span>
                      <p className="text-sm font-black text-secondary">
                        {isCalculatingRoute
                          ? "Calculating..."
                          : routeInfo
                          ? `~${routeInfo.durationMin} min`
                          : "--"}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Share Link & Feedback */}
            {(shareFeedback || activeShareUrl) && (
              <div
                className={`px-3 py-2.5 rounded-xl text-xs border space-y-1.5 ${
                  shareFeedback?.isError
                    ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20"
                    : "bg-secondary/15 text-secondary dark:text-secondary-fixed border-secondary/20"
                }`}
              >
                {shareFeedback && (
                  <p className="font-semibold text-center">{shareFeedback.message}</p>
                )}
                {activeShareUrl && (
                  <div className="flex items-center justify-between gap-2 bg-white/80 dark:bg-black/25 px-2.5 py-1.5 rounded-lg">
                    <a
                      href={activeShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-w-0 truncate text-[11px] font-medium underline"
                    >
                      {activeShareUrl}
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyShareUrl}
                      className="shrink-0 text-[11px] font-bold hover:underline"
                    >
                      {copiedActiveLink ? "Copied" : "Copy"}
                    </button>
                    <a
                      href={activeShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-[11px] font-bold hover:underline"
                    >
                      Open
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* End Live Escort */}
            <button
              type="button"
              onClick={handleEndEscort}
              disabled={isEndingEscort}
              className="w-full h-10 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-primary dark:text-primary-fixed text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.99] border border-primary/15 disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[17px]">stop_circle</span>
              {isEndingEscort ? "Ending Escort..." : "End Live Escort"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
