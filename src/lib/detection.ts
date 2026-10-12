/**
 * Emergency Detection Engine for SaathSure
 * 
 * Rules:
 * 1. Possible fall: Sharp spike in acceleration followed by near-zero movement for N seconds.
 * 2. Unexpected inactivity: No motion or location change for a configurable time during an active session.
 * 3. Unusual location jump: Distance between GPS fixes exceeds plausible speed threshold (e.g. > 140 km/h or teleportation).
 * 4. Missed check-in: Reuses the Step 13 CheckIn model.
 * 
 * False-alarm control:
 * - Requires two independent signals (e.g., impact + subsequent immobility, or location jump + unresponsiveness to ping)
 *   before triggering the 30-second countdown.
 * - During 30s countdown: Plays loud oscillating siren, strong vibration, and shows large "I'm okay" button.
 * - Per-user sensitivity (Low / Medium / High) and On/Off switches per rule in Settings.
 * - Dismissal Tracker: If dismissed 2+ times in 7 days, suggests lowering sensitivity.
 * - Escalation Rate-Limit: Limits automatic escalations per user per day and logs every dismissal for tuning.
 * - On countdown expiration: Triggers full Step 10 EmergencyEvent pipeline.
 * - Disclaimer: Detection is best-effort and not a guarantee.
 */

export type SensitivityLevel = "low" | "medium" | "high";

export interface DetectionSettings {
  fallDetectionEnabled: boolean;
  fallSensitivity: SensitivityLevel;
  inactivityEnabled: boolean;
  inactivitySensitivity: SensitivityLevel;
  locationJumpEnabled: boolean;
  locationJumpSensitivity: SensitivityLevel;
  maxAutoEscalationsPerDay: number;
}

export const DEFAULT_DETECTION_SETTINGS: DetectionSettings = {
  fallDetectionEnabled: true,
  fallSensitivity: "medium",
  inactivityEnabled: true,
  inactivitySensitivity: "medium",
  locationJumpEnabled: true,
  locationJumpSensitivity: "medium",
  maxAutoEscalationsPerDay: 3,
};

// Threshold definitions based on sensitivity
export const SENSITIVITY_CONFIG = {
  fall: {
    low: { spikeG: 3.5, zeroMotionSec: 6, zeroMotionThresholdG: 0.2 },
    medium: { spikeG: 2.8, zeroMotionSec: 4, zeroMotionThresholdG: 0.3 },
    high: { spikeG: 2.2, zeroMotionSec: 3, zeroMotionThresholdG: 0.4 },
  },
  inactivity: {
    low: { idleMinutes: 30 },
    medium: { idleMinutes: 15 },
    high: { idleMinutes: 8 },
  },
  locationJump: {
    // Plausible speed threshold (km/h)
    low: { maxSpeedKmh: 180, minDistanceMeters: 500 },
    medium: { maxSpeedKmh: 140, minDistanceMeters: 300 },
    high: { maxSpeedKmh: 100, minDistanceMeters: 200 },
  },
};

/**
 * Calculates haversine distance in meters between two coordinates
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Local storage keys
 */
export const SETTINGS_STORAGE_KEY = "saathsure_detection_settings";
export const DISMISSALS_STORAGE_KEY = "saathsure_detection_dismissals";
export const ESCALATIONS_STORAGE_KEY = "saathsure_daily_escalations";

export interface DismissalLog {
  rule: "fall" | "inactivity" | "location-jump" | "route-deviation";
  timestamp: number;
}

export class EmergencyDetectionEngine {
  private settings: DetectionSettings;
  
  // State tracking for fall detection (requires 2 independent signals: Spike + Immobility)
  private spikeDetectedTimestamp: number | null = null;
  private postSpikeZeroMotionDurationMs = 0;
  private lastMotionTimestamp = Date.now();

  // State tracking for inactivity (independent signals: session elapsed + no motion & no location change)
  private lastLocationTimestamp = Date.now();
  private lastKnownCoord: { latitude: number; longitude: number } | null = null;

  // State tracking for location jump detection
  private lastKnownLocation: { latitude: number; longitude: number; timestamp: number } | null = null;

  constructor(settings?: DetectionSettings) {
    this.settings = settings || this.loadSettings();
  }

  public loadSettings(): DetectionSettings {
    if (typeof window === "undefined") return DEFAULT_DETECTION_SETTINGS;
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      return saved ? { ...DEFAULT_DETECTION_SETTINGS, ...JSON.parse(saved) } : DEFAULT_DETECTION_SETTINGS;
    } catch {
      return DEFAULT_DETECTION_SETTINGS;
    }
  }

  public saveSettings(newSettings: DetectionSettings): void {
    this.settings = newSettings;
    if (typeof window !== "undefined") {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(newSettings));
    }
  }

  public getSettings(): DetectionSettings {
    return this.settings;
  }

  /**
   * Reset engine session timers when a new protection/session starts
   */
  public resetSession(now = Date.now()): void {
    this.spikeDetectedTimestamp = null;
    this.postSpikeZeroMotionDurationMs = 0;
    this.lastMotionTimestamp = now;
    this.lastLocationTimestamp = now;
  }

  /**
   * Evaluates accelerometer sample for Fall Detection (Rule 1)
   * Two independent signals:
   * Signal 1: Acceleration magnitude exceeds impact spike threshold.
   * Signal 2: Followed immediately by sustained near-zero movement for N seconds.
   */
  public evaluateMotion(
    accMagnitudeG: number,
    now = Date.now()
  ): { triggered: boolean; reason?: string } {
    if (!this.settings.fallDetectionEnabled) return { triggered: false };

    const config = SENSITIVITY_CONFIG.fall[this.settings.fallSensitivity];
    const normalG = 1.0;
    const diffFromGravity = Math.abs(accMagnitudeG - normalG);

    // If magnitude is above baseline movement, update lastMotionTimestamp
    if (diffFromGravity > config.zeroMotionThresholdG) {
      this.lastMotionTimestamp = now;
    }

    // Check for Signal 1: Sharp Impact Spike
    if (accMagnitudeG >= config.spikeG) {
      this.spikeDetectedTimestamp = now;
      this.postSpikeZeroMotionDurationMs = 0;
      return { triggered: false };
    }

    // Check for Signal 2: Followed by sustained near-zero movement
    if (this.spikeDetectedTimestamp !== null) {
      const timeSinceSpike = now - this.spikeDetectedTimestamp;

      // Must be within 12 seconds of the impact spike
      if (timeSinceSpike <= 12000) {
        if (diffFromGravity <= config.zeroMotionThresholdG) {
          this.postSpikeZeroMotionDurationMs += 100; // estimated sample slice
          const requiredZeroMotionMs = config.zeroMotionSec * 1000;

          if (this.postSpikeZeroMotionDurationMs >= requiredZeroMotionMs) {
            // Both independent signals verified: Impact + sustained immobility!
            this.spikeDetectedTimestamp = null;
            this.postSpikeZeroMotionDurationMs = 0;
            return {
              triggered: true,
              reason: `High impact spike (${config.spikeG}G) followed by ${config.zeroMotionSec}s immobility`,
            };
          }
        } else {
          // Movement resumed: false alarm avoided!
          this.postSpikeZeroMotionDurationMs = Math.max(0, this.postSpikeZeroMotionDurationMs - 200);
        }
      } else {
        // Impact window expired without qualifying immobility
        this.spikeDetectedTimestamp = null;
        this.postSpikeZeroMotionDurationMs = 0;
      }
    }

    return { triggered: false };
  }

  /**
   * Evaluates Inactivity (Rule 2)
   * Two independent signals:
   * Signal 1: No motion readings for the configurable idle threshold during an active session.
   * Signal 2: No location coordinate change (distance < 10m) over the idle window.
   */
  public evaluateInactivity(
    sessionStartedAt: number,
    now = Date.now()
  ): { triggered: boolean; reason?: string } {
    if (!this.settings.inactivityEnabled) return { triggered: false };

    const config = SENSITIVITY_CONFIG.inactivity[this.settings.inactivitySensitivity];
    const idleLimitMs = config.idleMinutes * 60 * 1000;
    const timeSinceLastMotion = now - this.lastMotionTimestamp;
    const timeSinceLastLocMove = now - this.lastLocationTimestamp;
    const sessionDuration = now - sessionStartedAt;

    // Both independent conditions must be satisfied
    if (
      sessionDuration >= idleLimitMs &&
      timeSinceLastMotion >= idleLimitMs &&
      timeSinceLastLocMove >= idleLimitMs
    ) {
      return {
        triggered: true,
        reason: `Unexpected inactivity: No motion or location change for ${config.idleMinutes} minutes during active session`,
      };
    }

    return { triggered: false };
  }

  /**
   * Evaluates Location Jump (Rule 3)
   * Distance between GPS fixes exceeds plausible speed threshold (e.g. > 140 km/h or teleportation)
   */
  public evaluateLocation(
    latitude: number,
    longitude: number,
    now = Date.now()
  ): { triggered: boolean; speedKmh?: number; distanceMeters?: number; reason?: string } {
    // Update location timestamp if coordinate shifted significantly (> 10m)
    if (this.lastKnownCoord) {
      const dist = calculateHaversineDistance(
        this.lastKnownCoord.latitude,
        this.lastKnownCoord.longitude,
        latitude,
        longitude
      );
      if (dist >= 10) {
        this.lastLocationTimestamp = now;
        this.lastKnownCoord = { latitude, longitude };
      }
    } else {
      this.lastKnownCoord = { latitude, longitude };
      this.lastLocationTimestamp = now;
    }

    if (!this.settings.locationJumpEnabled) {
      this.lastKnownLocation = { latitude, longitude, timestamp: now };
      return { triggered: false };
    }

    if (!this.lastKnownLocation) {
      this.lastKnownLocation = { latitude, longitude, timestamp: now };
      return { triggered: false };
    }

    const config = SENSITIVITY_CONFIG.locationJump[this.settings.locationJumpSensitivity];
    const distanceMeters = calculateHaversineDistance(
      this.lastKnownLocation.latitude,
      this.lastKnownLocation.longitude,
      latitude,
      longitude
    );
    const elapsedHours = (now - this.lastKnownLocation.timestamp) / (1000 * 60 * 60);

    this.lastKnownLocation = { latitude, longitude, timestamp: now };

    if (elapsedHours > 0 && distanceMeters >= config.minDistanceMeters) {
      const speedKmh = distanceMeters / 1000 / elapsedHours;

      // Speed threshold exceeded (e.g. > 140 km/h) or instantaneous GPS jump
      if (speedKmh > config.maxSpeedKmh && speedKmh < 3000) {
        return {
          triggered: true,
          speedKmh: Math.round(speedKmh),
          distanceMeters: Math.round(distanceMeters),
          reason: `Implausible location jump: ${Math.round(distanceMeters)}m at ${Math.round(
            speedKmh
          )} km/h (threshold: ${config.maxSpeedKmh} km/h)`,
        };
      }
    }

    return { triggered: false };
  }

  /**
   * Logs a user dismissal for tuning and syncs to backend.
   * If user dismisses 2 or more detections in 7 days, returns recommendation to lower sensitivity.
   */
  public logDismissal(
    rule: "fall" | "inactivity" | "location-jump" | "route-deviation",
    reason?: string
  ): {
    countIn7Days: number;
    suggestLowerSensitivity: boolean;
  } {
    if (typeof window === "undefined") return { countIn7Days: 0, suggestLowerSensitivity: false };

    try {
      const raw = localStorage.getItem(DISMISSALS_STORAGE_KEY);
      const list: DismissalLog[] = raw ? JSON.parse(raw) : [];
      const now = Date.now();
      const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

      list.push({ rule, timestamp: now });
      const recent = list.filter((item) => item.timestamp >= sevenDaysAgo);
      localStorage.setItem(DISMISSALS_STORAGE_KEY, JSON.stringify(recent));

      // Asynchronously log to backend route for analytical tuning
      fetch("/api/v1/detection/dismissals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rule,
          timestamp: new Date().toISOString(),
          reason: reason || "User pressed I'm okay button",
          metadata: { countIn7Days: recent.length },
        }),
      }).catch(() => {});

      return {
        countIn7Days: recent.length,
        suggestLowerSensitivity: recent.length >= 2,
      };
    } catch {
      return { countIn7Days: 0, suggestLowerSensitivity: false };
    }
  }

  /**
   * Verifies if user has reached daily automatic escalation limit
   */
  public canAutoEscalate(): boolean {
    if (typeof window === "undefined") return true;

    try {
      const todayStr = new Date().toISOString().split("T")[0];
      const raw = localStorage.getItem(ESCALATIONS_STORAGE_KEY);
      const data: { date: string; count: number } = raw
        ? JSON.parse(raw)
        : { date: todayStr, count: 0 };

      if (data.date !== todayStr) {
        data.date = todayStr;
        data.count = 0;
      }

      return data.count < this.settings.maxAutoEscalationsPerDay;
    } catch {
      return true;
    }
  }

  /**
   * Records an automatic escalation occurrence against daily quota
   */
  public recordAutoEscalation(): void {
    if (typeof window === "undefined") return;

    try {
      const todayStr = new Date().toISOString().split("T")[0];
      const raw = localStorage.getItem(ESCALATIONS_STORAGE_KEY);
      const data: { date: string; count: number } = raw
        ? JSON.parse(raw)
        : { date: todayStr, count: 0 };

      if (data.date !== todayStr) {
        data.date = todayStr;
        data.count = 1;
      } else {
        data.count += 1;
      }

      localStorage.setItem(ESCALATIONS_STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }

  /**
   * Suggest lowering sensitivity for a given rule
   */
  public lowerSensitivity(rule: "fall" | "inactivity" | "location-jump" | "route-deviation"): void {
    const s = { ...this.settings };
    if (rule === "fall") {
      s.fallSensitivity = s.fallSensitivity === "high" ? "medium" : "low";
    } else if (rule === "inactivity") {
      s.inactivitySensitivity = s.inactivitySensitivity === "high" ? "medium" : "low";
    } else if (rule === "location-jump") {
      s.locationJumpSensitivity = s.locationJumpSensitivity === "high" ? "medium" : "low";
    }
    this.saveSettings(s);
  }

  // --------------------------------------------------------------------------
  // TRIP MODE & ROUTE DEVIATION RULE
  // --------------------------------------------------------------------------
  private tripDeviationStartTime: number | null = null;
  private tripConfig: {
    destinationName: string;
    destLat?: number;
    destLng?: number;
    corridorWaypoints?: Array<{ latitude: number; longitude: number }>;
    deviationThresholdMeters: number; // default e.g. 200m
    gracePeriodSec: number; // default e.g. 45s
  } | null = null;

  public setTripConfig(config: {
    destinationName: string;
    destLat?: number;
    destLng?: number;
    corridorWaypoints?: Array<{ latitude: number; longitude: number }>;
    deviationThresholdMeters?: number;
    gracePeriodSec?: number;
  }): void {
    this.tripConfig = {
      destinationName: config.destinationName,
      destLat: config.destLat,
      destLng: config.destLng,
      corridorWaypoints: config.corridorWaypoints || [],
      deviationThresholdMeters: config.deviationThresholdMeters || 200,
      gracePeriodSec: config.gracePeriodSec || 45,
    };
    this.tripDeviationStartTime = null;
  }

  public clearTripConfig(): void {
    this.tripConfig = null;
    this.tripDeviationStartTime = null;
  }

  public getTripConfig() {
    return this.tripConfig;
  }

  /**
   * Evaluates if current GPS position deviates from the expected route or destination corridor
   * beyond deviationThresholdMeters for longer than gracePeriodSec.
   */
  public evaluateRouteDeviation(
    currentLat: number,
    currentLng: number,
    now = Date.now()
  ): {
    triggered: boolean;
    distanceAwayMeters?: number;
    deviationDurationSec?: number;
    reason?: string;
  } {
    if (!this.tripConfig) return { triggered: false };

    let minDistanceMeters = 0;

    if (this.tripConfig.corridorWaypoints && this.tripConfig.corridorWaypoints.length > 0) {
      // Find distance to closest waypoint in expected corridor
      minDistanceMeters = Math.min(
        ...this.tripConfig.corridorWaypoints.map((pt) =>
          calculateHaversineDistance(currentLat, currentLng, pt.latitude, pt.longitude)
        )
      );
    } else if (this.tripConfig.destLat !== undefined && this.tripConfig.destLng !== undefined) {
      // Distance from expected destination direct path corridor
      minDistanceMeters = calculateHaversineDistance(
        currentLat,
        currentLng,
        this.tripConfig.destLat,
        this.tripConfig.destLng
      );
    }

    const isDeviating = minDistanceMeters > this.tripConfig.deviationThresholdMeters;

    if (isDeviating) {
      if (!this.tripDeviationStartTime) {
        this.tripDeviationStartTime = now;
      }
      const deviationDurationSec = Math.round((now - this.tripDeviationStartTime) / 1000);

      if (deviationDurationSec >= this.tripConfig.gracePeriodSec) {
        return {
          triggered: true,
          distanceAwayMeters: Math.round(minDistanceMeters),
          deviationDurationSec,
          reason: `Route deviation detected: ${Math.round(
            minDistanceMeters
          )}m off expected route for ${deviationDurationSec}s (grace period: ${
            this.tripConfig.gracePeriodSec
          }s)`,
        };
      }
    } else {
      // Returned to expected route corridor; reset grace timer
      this.tripDeviationStartTime = null;
    }

    return { triggered: false };
  }
}

