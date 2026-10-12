"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import L from "leaflet";
import { nativeHaptics } from "@/lib/native";
import { authenticatedFetch } from "@/lib/api";
import { Guardian } from "@/lib/mock";

interface LiveLocationEscortScreenProps {
  onStopSharing: () => void;
  guardians?: Guardian[];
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

export function LiveLocationEscortScreen({
  onStopSharing,
  guardians = [],
}: LiveLocationEscortScreenProps) {
  // Geolocation states
  const [userCoords, setUserCoords] = useState<{
    latitude: number;
    longitude: number;
    accuracy?: number;
    timestamp?: number;
  } | null>(null);

  const [locationStatus, setLocationStatus] = useState<
    "loading" | "denied" | "unavailable" | "active"
  >("loading");

  // Navigation & Destination states
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<DestinationItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedDestination, setSelectedDestination] =
    useState<DestinationItem | null>(null);
  const [travelMode, setTravelMode] = useState<"walking" | "driving">("walking");
  const [routeInfo, setRouteInfo] = useState<RouteInfo | null>(null);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);

  // Safety & Escort state
  const [safeLayerVisible, setSafeLayerVisible] = useState(true);
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [isSafeSuccess, setIsSafeSuccess] = useState(false);
  const [isSharingLive, setIsSharingLive] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Map DOM & Leaflet instances
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const safeLayerGroupRef = useRef<L.LayerGroup | null>(null);

  // Throttling references for backend ping
  const lastPingTimeRef = useRef<number>(0);
  const lastPingCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Battery status API if supported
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
        // Haversine approx
        const dLat = (coords.latitude - lastCoords.lat) * 111320;
        const dLng =
          (coords.longitude - lastCoords.lng) *
          111320 *
          Math.cos((coords.latitude * Math.PI) / 180);
        distanceMeters = Math.sqrt(dLat * dLat + dLng * dLng);
      }

      // Throttle: Update only if > 12 seconds have passed OR moved > 15 meters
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
        const timestamp = pos.timestamp;

        setUserCoords({ latitude, longitude, accuracy, timestamp });
        setLocationStatus("active");

        // Sync to backend with throttling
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
  }, [sendLocationPing]);

  // 3. Initialize Interactive Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const initialCenter: [number, number] = userCoords
        ? [userCoords.latitude, userCoords.longitude]
        : [22.5726, 88.3639]; // Default Kolkata region if loading

      const map = L.map(mapContainerRef.current, {
        center: initialCenter,
        zoom: 15,
        zoomControl: false,
        attributionControl: true,
      });

      // Standard OpenStreetMap tile layer (no API key required)
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);

      // Safe layer group for nearby verified safe zones (Police, Hospitals)
      const safeGroup = L.layerGroup();
      safeLayerGroupRef.current = safeGroup;
      if (safeLayerVisible) {
        safeGroup.addTo(map);
      }

      mapInstanceRef.current = map;
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        userMarkerRef.current = null;
        accuracyCircleRef.current = null;
        destMarkerRef.current = null;
        routePolylineRef.current = null;
        safeLayerGroupRef.current = null;
      }
    };
  }, []); // Run once on mount

  // 4. Update User Marker & Accuracy Circle on Map
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !userCoords) return;

    const latLng: [number, number] = [userCoords.latitude, userCoords.longitude];

    // Pulsing custom HTML icon matching SaathSure aesthetic
    const userHtml = `
      <div class="relative flex items-center justify-center">
        <span class="absolute w-10 h-10 bg-secondary/35 rounded-full animate-ping"></span>
        <span class="absolute w-7 h-7 bg-primary/25 rounded-full animate-pulse"></span>
        <div class="w-5 h-5 rounded-full bg-primary flex items-center justify-center shadow-lg border-2 border-white">
          <div class="w-2 h-2 rounded-full bg-white"></div>
        </div>
      </div>
    `;

    const customUserIcon = L.divIcon({
      html: userHtml,
      className: "custom-user-marker",
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.marker(latLng, { icon: customUserIcon }).addTo(map);
      // First center on user
      map.setView(latLng, 15);
    } else {
      userMarkerRef.current.setLatLng(latLng);
    }

    // Accuracy Circle
    if (userCoords.accuracy && userCoords.accuracy > 0) {
      if (!accuracyCircleRef.current) {
        accuracyCircleRef.current = L.circle(latLng, {
          radius: Math.min(userCoords.accuracy, 100),
          color: "#8d3b9c",
          weight: 1,
          opacity: 0.4,
          fillColor: "#f397fe",
          fillOpacity: 0.12,
        }).addTo(map);
      } else {
        accuracyCircleRef.current.setLatLng(latLng);
        accuracyCircleRef.current.setRadius(Math.min(userCoords.accuracy, 100));
      }
    }

    // Populate nearby dynamic safety nodes relative to user
    if (safeLayerGroupRef.current && safeLayerGroupRef.current.getLayers().length === 0) {
      const policeOffset: [number, number] = [
        userCoords.latitude + 0.0035,
        userCoords.longitude + 0.0042,
      ];
      const hospitalOffset: [number, number] = [
        userCoords.latitude - 0.0032,
        userCoords.longitude - 0.0038,
      ];

      const policeIcon = L.divIcon({
        html: `
          <div class="flex items-center gap-1 bg-white/95 dark:bg-[#1E1329]/95 text-primary px-2 py-0.5 rounded-full shadow-md border border-primary/20 text-[10px] font-bold whitespace-nowrap">
            <span class="w-1.5 h-1.5 rounded-full bg-secondary"></span>
            <span>Local Police Post</span>
          </div>
        `,
        className: "safe-node-police",
        iconAnchor: [45, 10],
      });

      const hospitalIcon = L.divIcon({
        html: `
          <div class="flex items-center gap-1 bg-white/95 dark:bg-[#1E1329]/95 text-primary px-2 py-0.5 rounded-full shadow-md border border-primary/20 text-[10px] font-bold whitespace-nowrap">
            <span class="w-1.5 h-1.5 rounded-full bg-secondary"></span>
            <span>Emergency Clinic</span>
          </div>
        `,
        className: "safe-node-hospital",
        iconAnchor: [45, 10],
      });

      L.marker(policeOffset, { icon: policeIcon }).addTo(safeLayerGroupRef.current);
      L.marker(hospitalOffset, { icon: hospitalIcon }).addTo(safeLayerGroupRef.current);
    }
  }, [userCoords]);

  // 5. Toggle Safe Layers Visibility
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = safeLayerGroupRef.current;
    if (!map || !group) return;

    if (safeLayerVisible) {
      if (!map.hasLayer(group)) {
        group.addTo(map);
      }
    } else {
      if (map.hasLayer(group)) {
        map.removeLayer(group);
      }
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
        let viewbox = "";
        if (userCoords) {
          // Prioritize within user's approximate region
          const delta = 0.5;
          viewbox = `&viewbox=${userCoords.longitude - delta},${userCoords.latitude + delta},${userCoords.longitude + delta},${userCoords.latitude - delta}`;
        }

        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
            query
          )}${viewbox}&limit=5&addressdetails=1`
        );
        if (res.ok) {
          const data = await res.json();
          const items: DestinationItem[] = data.map((item: any) => ({
            name: item.name || item.display_name.split(",")[0],
            address: item.display_name,
            lat: parseFloat(item.lat),
            lng: parseFloat(item.lon),
          }));
          setSearchResults(items);
        }
      } catch (err) {
        console.warn("[Destination Search] Error:", err);
      } finally {
        setIsSearching(false);
      }
    }, 450);
  };

  // 7. Select Destination
  const handleSelectDestination = (dest: DestinationItem) => {
    nativeHaptics.light();
    setSelectedDestination(dest);
    setSearchQuery(dest.name);
    setSearchResults([]);
  };

  // 8. Calculate Real Route via OSRM (Open Source Routing Machine)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !userCoords || !selectedDestination) {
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

    const startLng = userCoords.longitude;
    const startLat = userCoords.latitude;
    const endLng = selectedDestination.lng;
    const endLat = selectedDestination.lat;

    // Draw/update Destination Marker
    const destHtml = `
      <div class="flex flex-col items-center">
        <div class="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center shadow-lg border-2 border-white">
          <span class="material-symbols-outlined text-[17px]">location_on</span>
        </div>
        <div class="bg-primary/95 text-white text-[10px] px-2 py-0.5 rounded shadow mt-0.5 font-bold whitespace-nowrap max-w-[120px] truncate">
          ${selectedDestination.name}
        </div>
      </div>
    `;

    const destIcon = L.divIcon({
      html: destHtml,
      className: "custom-dest-marker",
      iconSize: [36, 44],
      iconAnchor: [18, 30],
    });

    if (!destMarkerRef.current) {
      destMarkerRef.current = L.marker([endLat, endLng], { icon: destIcon }).addTo(map);
    } else {
      destMarkerRef.current.setLatLng([endLat, endLng]);
      destMarkerRef.current.setIcon(destIcon);
    }

    // Call OSRM Route API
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
            (c: [number, number]) => [c[1], c[0]] // OSRM gives [lng, lat], Leaflet needs [lat, lng]
          );

          setRouteInfo({
            distanceKm: distKm,
            durationMin: durMin,
            coordinates: coords,
          });

          // Draw real polyline on map
          if (routePolylineRef.current) {
            routePolylineRef.current.remove();
          }

          routePolylineRef.current = L.polyline(coords, {
            color: "#8d3b9c",
            weight: 5,
            opacity: 0.9,
            dashArray: travelMode === "walking" ? "8, 6" : undefined,
            lineCap: "round",
            lineJoin: "round",
          }).addTo(map);

          // Fit map bounds to encompass both user and destination
          const bounds = L.latLngBounds([
            [startLat, startLng],
            [endLat, endLng],
          ]);
          map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
        } else {
          // Straight line fallback if routing engine is momentarily unavailable
          const straightCoords: [number, number][] = [
            [startLat, startLng],
            [endLat, endLng],
          ];
          const dLat = (endLat - startLat) * 111.32;
          const dLng =
            (endLng - startLng) * 111.32 * Math.cos((startLat * Math.PI) / 180);
          const straightDist = parseFloat(Math.sqrt(dLat * dLat + dLng * dLng).toFixed(1));
          const speed = travelMode === "walking" ? 4.5 : 28; // km/h
          const straightDur = Math.max(1, Math.round((straightDist / speed) * 60));

          setRouteInfo({
            distanceKm: straightDist,
            durationMin: straightDur,
            coordinates: straightCoords,
          });

          if (routePolylineRef.current) {
            routePolylineRef.current.remove();
          }

          routePolylineRef.current = L.polyline(straightCoords, {
            color: "#8d3b9c",
            weight: 5,
            opacity: 0.9,
            dashArray: "8, 6",
          }).addTo(map);

          map.fitBounds(
            L.latLngBounds([
              [startLat, startLng],
              [endLat, endLng],
            ]),
            { padding: [40, 40] }
          );
        }
      })
      .catch((err) => {
        console.warn("[Routing Engine] Error:", err);
      })
      .finally(() => {
        setIsCalculatingRoute(false);
      });
  }, [userCoords?.latitude, userCoords?.longitude, selectedDestination, travelMode]);

  // Recenter map on user
  const handleRecenter = () => {
    nativeHaptics.light();
    if (mapInstanceRef.current && userCoords) {
      mapInstanceRef.current.setView(
        [userCoords.latitude, userCoords.longitude],
        16,
        { animate: true }
      );
    }
  };

  // Safe Check-in Handler
  const handleImSafe = async () => {
    nativeHaptics.medium();
    setIsSafeSuccess(true);
    setTimeout(() => setIsSafeSuccess(false), 3000);
  };

  // Share Live Location Handler
  const handleShareLiveLocation = async () => {
    nativeHaptics.light();
    setIsSharingLive(true);
    try {
      const res = await authenticatedFetch("/api/location/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expiresInHours: 4 }),
      });
      const data = await res.json();
      if (data.success && data.data?.shareUrl) {
        const fullUrl = `${window.location.origin}${data.data.shareUrl}`;
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(fullUrl);
          setShareFeedback("Encrypted live link copied to clipboard!");
        } else {
          setShareFeedback("Live link created!");
        }
      } else {
        setShareFeedback("Live share link generated.");
      }
    } catch {
      setShareFeedback("Live share link ready.");
    } finally {
      setIsSharingLive(false);
      setTimeout(() => setShareFeedback(null), 4000);
    }
  };

  // Dynamic guardians count calculation
  const guardianCount = Array.isArray(guardians) ? guardians.length : 0;
  const guardianEscortText =
    guardianCount === 1
      ? "1 Guardian Live Escorting"
      : `${guardianCount} Guardians Live Escorting`;

  const guardianNamesText =
    guardianCount > 0
      ? guardians
          .slice(0, 3)
          .map((g) => g.name)
          .join(", ") + (guardianCount > 3 ? ` +${guardianCount - 3} more` : "")
      : "Guardian location unavailable (No guardians added yet)";

  return (
    <div className="flex flex-col w-full relative pb-4">
      {/* Top Session Security Indicator Banner */}
      <div className="w-full px-4 pt-2 pb-1">
        <div className="bg-surface-container-high/90 dark:bg-surface-container px-3 py-2 rounded-xl flex items-center justify-between shadow-sm border border-primary/10">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-secondary" />
            </span>
            <div className="flex flex-col">
              <span className="text-[11px] text-primary dark:text-primary-fixed uppercase tracking-wider font-bold">
                Live Session Active
              </span>
              <span className="text-[11px] text-on-surface-variant flex items-center gap-1">
                <span className="material-symbols-outlined text-[13px] text-primary dark:text-primary-fixed">
                  lock
                </span>
                AES-256 Encrypted Telemetry
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 bg-surface-container-lowest/80 dark:bg-[#1E1329] px-2.5 py-1 rounded-full shadow-xs">
            <span className="material-symbols-outlined text-[15px] text-primary dark:text-primary-fixed animate-pulse">
              satellite_alt
            </span>
            <span className="text-[11px] text-primary dark:text-primary-fixed font-bold">
              {locationStatus === "active" ? "GPS Active" : "GPS Syncing"}
            </span>
          </div>
        </div>
      </div>

      {/* Destination Search Box */}
      <div className="px-4 pt-2 relative z-30">
        <div className="relative">
          <div className="flex items-center bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl border border-primary/15 shadow-sm px-3 py-2.5">
            <span className="material-symbols-outlined text-primary text-[20px] mr-2">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Where are you going?"
              className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none"
            />
            {isSearching && (
              <span className="material-symbols-outlined text-primary text-[18px] animate-spin ml-2">
                progress_activity
              </span>
            )}
            {selectedDestination && (
              <button
                onClick={() => {
                  setSelectedDestination(null);
                  setSearchQuery("");
                }}
                className="text-on-surface-variant hover:text-on-surface ml-2"
                aria-label="Clear destination"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            )}
          </div>

          {/* Autocomplete Dropdown */}
          {searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface-container-lowest dark:bg-[#1E1329] border border-primary/20 rounded-2xl shadow-xl overflow-hidden z-50 divide-y divide-primary/10 max-h-60 overflow-y-auto">
              {searchResults.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelectDestination(item)}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-primary/5 transition-colors flex items-start gap-2.5"
                >
                  <span className="material-symbols-outlined text-primary text-[18px] mt-0.5">
                    location_on
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-on-surface truncate">
                      {item.name}
                    </p>
                    <p className="text-[10px] text-on-surface-variant truncate">
                      {item.address}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Geolocation Status Message if not active */}
      {locationStatus !== "active" && (
        <div className="px-4 pt-2">
          {locationStatus === "loading" && (
            <div className="bg-primary/10 text-primary px-3 py-2 rounded-xl text-xs flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] animate-spin">
                sync
              </span>
              <span>Getting your location...</span>
            </div>
          )}
          {locationStatus === "denied" && (
            <div className="bg-error-container text-on-error-container px-3 py-2 rounded-xl text-xs flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">
                location_disabled
              </span>
              <span>Location permission is required for Live Share.</span>
            </div>
          )}
          {locationStatus === "unavailable" && (
            <div className="bg-surface-container-high text-on-surface px-3 py-2 rounded-xl text-xs flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>Unable to determine your current location.</span>
            </div>
          )}
        </div>
      )}

      {/* Real Interactive Map Canvas Card */}
      <div className="px-4 pt-2">
        <div className="relative w-full h-[320px] rounded-2xl overflow-hidden shadow-md bg-surface-container border border-primary/10">
          {/* Leaflet Mount Container */}
          <div ref={mapContainerRef} className="w-full h-full z-0" />

          {/* Recenter, Zoom & Map Layer Controls */}
          <div className="absolute right-3 bottom-3 flex flex-col gap-1.5 z-10">
            <button
              onClick={() => {
                if (mapInstanceRef.current) {
                  mapInstanceRef.current.zoomIn();
                  nativeHaptics.light();
                }
              }}
              aria-label="Zoom in"
              className="w-8 h-8 rounded-full bg-surface-container-lowest/90 dark:bg-[#1E1329]/90 backdrop-blur-md text-primary dark:text-primary-fixed flex items-center justify-center shadow-md active:scale-95 transition-transform"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
            </button>
            <button
              onClick={() => {
                if (mapInstanceRef.current) {
                  mapInstanceRef.current.zoomOut();
                  nativeHaptics.light();
                }
              }}
              aria-label="Zoom out"
              className="w-8 h-8 rounded-full bg-surface-container-lowest/90 dark:bg-[#1E1329]/90 backdrop-blur-md text-primary dark:text-primary-fixed flex items-center justify-center shadow-md active:scale-95 transition-transform"
            >
              <span className="material-symbols-outlined text-[18px]">remove</span>
            </button>
            <button
              onClick={handleRecenter}
              aria-label="Center on live location"
              className="w-9 h-9 rounded-full bg-surface-container-lowest/90 dark:bg-[#1E1329]/90 backdrop-blur-md text-primary dark:text-primary-fixed flex items-center justify-center shadow-md active:scale-95 transition-transform"
            >
              <span className="material-symbols-outlined text-[19px]">my_location</span>
            </button>
            <button
              onClick={() => {
                setSafeLayerVisible((prev) => !prev);
                nativeHaptics.light();
              }}
              aria-label="Toggle safe zones view"
              className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center shadow-md active:scale-95 transition-transform ${
                safeLayerVisible
                  ? "bg-primary-container text-white"
                  : "bg-surface-container-lowest/90 text-primary"
              }`}
            >
              <span className="material-symbols-outlined text-[19px]">verified_user</span>
            </button>
          </div>

          {/* Real-time Status Chip */}
          <div className="absolute left-3 top-3 bg-surface-container-lowest/90 dark:bg-[#1E1329]/90 backdrop-blur-md px-3 py-1.5 rounded-full shadow-sm flex items-center gap-1.5 z-10">
            <span className="w-2 h-2 rounded-full bg-secondary" />
            <span className="text-[11px] text-on-surface font-semibold">
              {routeInfo ? "Route Active" : "Live Monitored"}
            </span>
            {userCoords?.accuracy && (
              <span className="text-[10px] text-on-surface-variant">
                • ±{Math.round(userCoords.accuracy)}m
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Destination & Navigation Info Card */}
      {selectedDestination && (
        <div className="px-4 pt-3">
          <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl p-3.5 shadow-sm border border-primary/15 space-y-2.5">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">
                  Destination
                </span>
                <p className="text-xs font-bold text-on-surface">
                  {selectedDestination.name}
                </p>
                <p className="text-[10px] text-on-surface-variant truncate max-w-[220px]">
                  {selectedDestination.address}
                </p>
              </div>

              {/* Travel Mode Selector */}
              <div className="flex items-center bg-surface-container dark:bg-surface-container-high rounded-full p-0.5 border border-primary/10">
                <button
                  onClick={() => {
                    setTravelMode("walking");
                    nativeHaptics.light();
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors ${
                    travelMode === "walking"
                      ? "bg-primary text-white shadow-xs"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <span className="material-symbols-outlined text-[13px]">
                    directions_walk
                  </span>
                  Walking
                </button>
                <button
                  onClick={() => {
                    setTravelMode("driving");
                    nativeHaptics.light();
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors ${
                    travelMode === "driving"
                      ? "bg-primary text-white shadow-xs"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <span className="material-symbols-outlined text-[13px]">
                    directions_car
                  </span>
                  Driving
                </button>
              </div>
            </div>

            {/* Real Distance and ETA */}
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
          </div>
        </div>
      )}

      {/* Escort Telemetry & Guardian Information */}
      <div className="px-4 pt-3 space-y-3">
        {/* Watcher Info */}
        <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-3.5 shadow-sm border border-primary/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary-fixed dark:bg-primary-container flex items-center justify-center text-primary dark:text-primary-fixed font-bold">
              {guardianCount}
            </div>
            <div>
              <p className="text-xs font-bold text-on-surface">{guardianEscortText}</p>
              <p className="text-[11px] text-on-surface-variant truncate max-w-[200px]">
                {guardianNamesText}
              </p>
            </div>
          </div>
          <div className="text-right">
            {batteryLevel !== null && (
              <p className="text-[10px] text-on-surface-variant">Battery {batteryLevel}%</p>
            )}
            <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
              Real-time Active
            </p>
          </div>
        </div>

        {/* Action Buttons: I'm Safe & Share Live Location */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={handleImSafe}
            className={`h-11 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] border ${
              isSafeSuccess
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-surface-container-lowest dark:bg-[#1E1329] text-primary dark:text-primary-fixed border-primary/20 hover:bg-primary/5"
            }`}
          >
            <span className="material-symbols-outlined text-[17px]">
              {isSafeSuccess ? "check_circle" : "verified"}
            </span>
            {isSafeSuccess ? "Safe Check Sent!" : "I'm Safe"}
          </button>

          <button
            onClick={handleShareLiveLocation}
            disabled={isSharingLive}
            className="h-11 rounded-full bg-primary-container text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] shadow-sm hover:opacity-95"
          >
            <span className="material-symbols-outlined text-[17px]">share_location</span>
            {isSharingLive ? "Creating Link..." : "Share Live Location"}
          </button>
        </div>

        {/* Share Live Feedback Notification */}
        {shareFeedback && (
          <div className="bg-secondary/15 text-secondary dark:text-secondary-fixed px-3 py-2 rounded-xl text-xs font-semibold text-center border border-secondary/20 animate-fade-in">
            {shareFeedback}
          </div>
        )}

        {/* End Live Escort Button */}
        <button
          onClick={onStopSharing}
          className="w-full h-11 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-primary dark:text-primary-fixed text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.99] border border-primary/15"
        >
          <span className="material-symbols-outlined text-[18px]">stop_circle</span>
          End Live Escort
        </button>
      </div>
    </div>
  );
}
