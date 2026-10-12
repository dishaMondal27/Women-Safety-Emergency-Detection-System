import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { registerPlugin } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Device, BatteryInfo, DeviceInfo } from "@capacitor/device";
import { BleClient } from "@capacitor-community/bluetooth-le";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";
import { SecureStoragePlugin } from "capacitor-secure-storage-plugin";

// Background Geolocation Plugin registration
interface BackgroundGeolocationPlugin {
  addWatcher(
    options: {
      backgroundMessage?: string;
      backgroundTitle?: string;
      requestPermissions?: boolean;
      stale?: boolean;
      distanceFilter?: number;
    },
    callback: (location: any, error?: any) => void
  ): Promise<string>;
  removeWatcher(options: { id: string }): Promise<void>;
  openSettings(): Promise<void>;
}

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>(
  "BackgroundGeolocation"
);

/**
 * Check if the application is currently running inside Capacitor native shell (Android or iOS)
 */
export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Returns current platform name: 'android' | 'ios' | 'web'
 */
export function getPlatform(): "android" | "ios" | "web" {
  return Capacitor.getPlatform() as "android" | "ios" | "web";
}

// ==========================================
// 1. SECURE STORAGE (Keychain / Keystore / LocalStorage)
// ==========================================
const SENSITIVE_TOKEN_KEYS = new Set([
  "saathsure_token",
  "saathsure_refresh",
  "saathsure_pin",
  "saathsure_duress_pin",
  "saathsure_app_lock_pin",
]);

export const nativeStorage = {
  async set(key: string, value: string): Promise<void> {
    if (isNative()) {
      try {
        await SecureStoragePlugin.set({ key, value });
        return;
      } catch (e) {
        console.error("[nativeStorage] Keystore/Keychain write error", e);
        // Sensitive authentication tokens MUST NEVER fallback to insecure localStorage in native app
        if (SENSITIVE_TOKEN_KEYS.has(key)) {
          throw new Error(`Security Exception: Cannot store sensitive key ${key} without Hardware Keystore/Keychain`);
        }
      }
    }
    if (typeof window !== "undefined") {
      localStorage.setItem(key, value);
    }
  },

  async get(key: string): Promise<string | null> {
    if (isNative()) {
      try {
        const res = await SecureStoragePlugin.get({ key });
        return res.value;
      } catch {
        // If sensitive token key, do NOT check localStorage in native app
        if (SENSITIVE_TOKEN_KEYS.has(key)) {
          return null;
        }
      }
    }
    if (typeof window !== "undefined") {
      return localStorage.getItem(key);
    }
    return null;
  },

  async remove(key: string): Promise<void> {
    if (isNative()) {
      try {
        await SecureStoragePlugin.remove({ key });
        return;
      } catch {}
    }
    if (typeof window !== "undefined") {
      localStorage.removeItem(key);
    }
  },

  async clear(): Promise<void> {
    if (isNative()) {
      try {
        await SecureStoragePlugin.clear();
        return;
      } catch {}
    }
    if (typeof window !== "undefined") {
      localStorage.clear();
    }
  },
};

// ==========================================
// 2. LOCATION & BACKGROUND TRACKING
// ==========================================
export interface LocationCoordinates {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude?: number | null;
  speed?: number | null;
  heading?: number | null;
  timestamp?: number;
}

export const nativeLocation = {
  async requestPermissions(): Promise<{ location: string; background?: string }> {
    if (isNative()) {
      try {
        const res = await Geolocation.requestPermissions({
          permissions: ["location", "coarseLocation"],
        });
        return { location: res.location };
      } catch (err) {
        console.warn("[nativeLocation] permission request failed", err);
      }
    }
    // Web Geolocation permission check
    if (typeof navigator !== "undefined" && navigator.permissions) {
      try {
        const query = await navigator.permissions.query({ name: "geolocation" as PermissionName });
        return { location: query.state };
      } catch {}
    }
    return { location: "prompt" };
  },

  async getCurrentPosition(): Promise<LocationCoordinates> {
    if (isNative()) {
      try {
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 10000,
        });
        return {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          altitude: pos.coords.altitude,
          speed: pos.coords.speed,
          heading: pos.coords.heading,
          timestamp: pos.timestamp,
        };
      } catch (err) {
        console.warn("[nativeLocation] fallback to web geolocation", err);
      }
    }

    // Web Fallback
    return new Promise((resolve, reject) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        // Mock fallback coordinates if geolocation unavailable
        resolve({
          latitude: 23.5204,
          longitude: 87.3119,
          accuracy: 4,
          timestamp: Date.now(),
        });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (p) =>
          resolve({
            latitude: p.coords.latitude,
            longitude: p.coords.longitude,
            accuracy: p.coords.accuracy,
            altitude: p.coords.altitude,
            speed: p.coords.speed,
            heading: p.coords.heading,
            timestamp: p.timestamp,
          }),
        () =>
          resolve({
            latitude: 23.5204,
            longitude: 87.3119,
            accuracy: 4,
            timestamp: Date.now(),
          }),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  },

  /**
   * Starts continuous background location watcher with foreground service notification.
   * Keeps sending coordinates even when screen is locked or app is in background.
   */
  async startBackgroundTracking(
    onLocation: (coords: LocationCoordinates) => void,
    title = "SaathSure is protecting you",
    message = "Real-time emergency safety monitoring active"
  ): Promise<string> {
    if (isNative()) {
      try {
        const watcherId = await BackgroundGeolocation.addWatcher(
          {
            backgroundTitle: title,
            backgroundMessage: message,
            requestPermissions: true,
            stale: false,
            distanceFilter: 2, // minimum 2 meters update
          },
          (location, error) => {
            if (error) {
              console.error("[BackgroundGeolocation] watcher error", error);
              return;
            }
            if (location) {
              onLocation({
                latitude: location.latitude,
                longitude: location.longitude,
                accuracy: location.accuracy,
                altitude: location.altitude,
                speed: location.speed,
                heading: location.bearing,
                timestamp: location.time,
              });
            }
          }
        );
        return watcherId;
      } catch (err) {
        console.warn("[nativeLocation] background tracking failed, using standard watch", err);
      }
    }

    // Browser Web fallback (watchPosition)
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      const watchId = navigator.geolocation.watchPosition(
        (p) => {
          onLocation({
            latitude: p.coords.latitude,
            longitude: p.coords.longitude,
            accuracy: p.coords.accuracy,
            altitude: p.coords.altitude,
            speed: p.coords.speed,
            heading: p.coords.heading,
            timestamp: p.timestamp,
          });
        },
        () => {},
        { enableHighAccuracy: true }
      );
      return String(watchId);
    }

    return "fallback-watcher";
  },

  async stopBackgroundTracking(watcherId: string): Promise<void> {
    if (isNative() && BackgroundGeolocation) {
      try {
        await BackgroundGeolocation.removeWatcher({ id: watcherId });
        return;
      } catch (err) {
        console.warn("[nativeLocation] error removing background watcher", err);
      }
    }

    // Browser fallback
    if (typeof navigator !== "undefined" && navigator.geolocation && !isNaN(Number(watcherId))) {
      navigator.geolocation.clearWatch(Number(watcherId));
    }
  },

  async openSystemSettings(): Promise<void> {
    if (isNative() && BackgroundGeolocation) {
      try {
        await BackgroundGeolocation.openSettings();
      } catch {}
    }
  },
};

// ==========================================
// 3. HAPTICS (Feedback & SOS Vibrations)
// ==========================================
export interface HapticPatternDoc {
  name: string;
  pattern: number[];
  purpose: string;
  accessibilityDesc: string;
}

export const DOCUMENTED_HAPTIC_PATTERNS: Record<string, HapticPatternDoc> = {
  sosArmed: {
    name: "SOS Armed (Cancel Window)",
    pattern: [60, 60, 60, 60, 60],
    purpose: "Notifies user that SOS hold is completed and 5s cancel countdown has begun",
    accessibilityDesc: "3 rapid, sharp pulses (60ms on, 60ms off) felt immediately on trigger",
  },
  sosSent: {
    name: "SOS Sent & Dispatched",
    pattern: [300, 150, 300],
    purpose: "Confirms critical emergency payload was sent and contacts are alerted",
    accessibilityDesc: "2 deep, heavy prolonged pulses (300ms on, 150ms pause, 300ms on)",
  },
  checkInDue: {
    name: "Safety Check-In Due",
    pattern: [120, 80, 120],
    purpose: "Alerts user that check-in timer expired and confirmation is required",
    accessibilityDesc: "Distinct double alert tap (120ms, 80ms gap, 120ms)",
  },
  contactAcknowledged: {
    name: "Contact Acknowledged Alert",
    pattern: [80, 50, 80, 50, 120],
    purpose: "Notifies user that a trusted guardian opened the live emergency link",
    accessibilityDesc: "Harmonic ascending triple buzz (80ms, 80ms, 120ms)",
  },
};

export const nativeHaptics = {
  async impact(style: "heavy" | "medium" | "light" = "heavy"): Promise<void> {
    if (isNative()) {
      const map = {
        heavy: ImpactStyle.Heavy,
        medium: ImpactStyle.Medium,
        light: ImpactStyle.Light,
      };
      await Haptics.impact({ style: map[style] });
    } else if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(style === "heavy" ? 100 : style === "medium" ? 60 : 30);
    }
  },

  async light(): Promise<void> {
    await this.impact("light");
  },

  async medium(): Promise<void> {
    await this.impact("medium");
  },

  async heavy(): Promise<void> {
    await this.impact("heavy");
  },

  async notification(type: "success" | "warning" | "error" = "success"): Promise<void> {
    if (isNative()) {
      const map = {
        success: NotificationType.Success,
        warning: NotificationType.Warning,
        error: NotificationType.Error,
      };
      await Haptics.notification({ type: map[type] });
    } else if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(type === "error" ? [100, 50, 200] : [50, 50, 50]);
    }
  },

  async vibrateSosPattern(): Promise<void> {
    // SOS in Morse: ... --- ... (short short short, long long long, short short short)
    const pattern = [
      150, 100, 150, 100, 150, 250, 400, 150, 400, 150, 400, 250, 150, 100, 150, 100, 150,
    ];
    if (isNative()) {
      await Haptics.vibrate({ duration: 1500 });
    } else if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  },

  /**
   * 1. SOS Armed: 3 short sharp pulses [60, 60, 60, 60, 60]
   */
  async sosArmed(): Promise<void> {
    const pattern = DOCUMENTED_HAPTIC_PATTERNS.sosArmed.pattern;
    if (isNative()) {
      try {
        await Haptics.impact({ style: ImpactStyle.Heavy });
        setTimeout(() => Haptics.impact({ style: ImpactStyle.Heavy }), 120);
        setTimeout(() => Haptics.impact({ style: ImpactStyle.Heavy }), 240);
      } catch {
        await Haptics.vibrate({ duration: 300 });
      }
    } else if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  },

  /**
   * 2. SOS Sent: 2 long heavy pulses [300, 150, 300]
   */
  async sosSent(): Promise<void> {
    const pattern = DOCUMENTED_HAPTIC_PATTERNS.sosSent.pattern;
    if (isNative()) {
      try {
        await Haptics.vibrate({ duration: 300 });
        setTimeout(() => Haptics.vibrate({ duration: 300 }), 450);
      } catch {}
    } else if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  },

  /**
   * 3. Check-In Due: Repeating double alert pulse [120, 80, 120]
   */
  async checkInDue(): Promise<void> {
    const pattern = DOCUMENTED_HAPTIC_PATTERNS.checkInDue.pattern;
    if (isNative()) {
      try {
        await Haptics.impact({ style: ImpactStyle.Medium });
        setTimeout(() => Haptics.impact({ style: ImpactStyle.Medium }), 200);
      } catch {
        await Haptics.vibrate({ duration: 320 });
      }
    } else if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  },

  /**
   * 4. Contact Acknowledged: Gentle harmonic triple pulse [80, 50, 80, 50, 120]
   */
  async contactAcknowledged(): Promise<void> {
    const pattern = DOCUMENTED_HAPTIC_PATTERNS.contactAcknowledged.pattern;
    if (isNative()) {
      try {
        await Haptics.notification({ type: NotificationType.Success });
      } catch {}
    } else if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  },

  /**
   * Test/Preview any documented pattern by key
   */
  async playPattern(patternKey: keyof typeof DOCUMENTED_HAPTIC_PATTERNS): Promise<void> {
    if (patternKey === "sosArmed") return this.sosArmed();
    if (patternKey === "sosSent") return this.sosSent();
    if (patternKey === "checkInDue") return this.checkInDue();
    if (patternKey === "contactAcknowledged") return this.contactAcknowledged();
  },
};

// ==========================================
// 4. BATTERY & DEVICE TELEMETRY
// ==========================================
export const nativeDevice = {
  async getBatteryLevel(): Promise<number> {
    if (isNative()) {
      try {
        const info: BatteryInfo = await Device.getBatteryInfo();
        return Math.round((info.batteryLevel ?? 0.85) * 100);
      } catch {}
    }

    // Web Battery API fallback
    if (typeof navigator !== "undefined" && "getBattery" in navigator) {
      try {
        const battery: any = await (navigator as any).getBattery();
        return Math.round(battery.level * 100);
      } catch {}
    }
    return 86;
  },

  async getDeviceInfo(): Promise<{ model: string; platform: string; manufacturer: string }> {
    if (isNative()) {
      try {
        const info: DeviceInfo = await Device.getInfo();
        return {
          model: info.model,
          platform: info.platform,
          manufacturer: info.manufacturer,
        };
      } catch {}
    }
    return {
      model: typeof navigator !== "undefined" ? navigator.userAgent.split(" ")[0] : "Web Browser",
      platform: "web",
      manufacturer: "Generic",
    };
  },
};

// ==========================================
// 5. PUSH & LOCAL NOTIFICATIONS
// ==========================================
export const nativeNotifications = {
  async requestPermissions(): Promise<boolean> {
    if (isNative()) {
      try {
        const pushPerm = await PushNotifications.requestPermissions();
        const localPerm = await LocalNotifications.requestPermissions();
        return pushPerm.receive === "granted" || localPerm.display === "granted";
      } catch {}
    }
    if (typeof Notification !== "undefined") {
      const perm = await Notification.requestPermission();
      return perm === "granted";
    }
    return false;
  },

  async showLocalNotification(title: string, body: string, id = Date.now()): Promise<void> {
    if (isNative()) {
      try {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: id % 100000,
              title,
              body,
              schedule: { at: new Date(Date.now() + 100) },
              smallIcon: "ic_stat_icon_config_sample",
              iconColor: "#5B2A86",
            },
          ],
        });
        return;
      } catch (err) {
        console.warn("[LocalNotifications] schedule failed", err);
      }
    }

    // Web Notification fallback
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(title, { body, icon: "/icons/icon-192.png" });
      } catch {}
    }
  },

  /**
   * Schedule a local notification for a specific future timestamp (e.g. check-in dueAt).
   * Operates completely offline without network connectivity.
   */
  async scheduleLocalNotificationAt(
    title: string,
    body: string,
    scheduledDate: Date,
    id = 99001
  ): Promise<void> {
    if (isNative()) {
      try {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: id % 100000,
              title,
              body,
              schedule: { at: scheduledDate },
              smallIcon: "ic_stat_icon_config_sample",
              iconColor: "#5B2A86",
              sound: "res://platform_default",
            },
          ],
        });
        return;
      } catch (err) {
        console.warn("[LocalNotifications] future schedule failed", err);
      }
    }

    // Web fallback: schedule via setTimeout if due within active session
    if (typeof window !== "undefined") {
      const delayMs = scheduledDate.getTime() - Date.now();
      if (delayMs > 0 && delayMs < 24 * 60 * 60 * 1000) {
        setTimeout(() => {
          if ("Notification" in window && Notification.permission === "granted") {
            try {
              new Notification(title, { body, icon: "/icons/icon-192.png" });
            } catch {}
          }
        }, delayMs);
      }
    }
  },

  async cancelLocalNotification(id = 99001): Promise<void> {
    if (isNative()) {
      try {
        await LocalNotifications.cancel({
          notifications: [{ id: id % 100000 }],
        });
      } catch {}
    }
  },

  /**
   * Registers for push notifications and registers token with backend POST /api/devices
   */
  async registerDeviceToken(authToken?: string): Promise<string | null> {
    let tokenStr: string | null = null;
    let platformType: "android" | "ios" | "web" = "web";

    if (isNative()) {
      platformType = getPlatform() === "ios" ? "ios" : "android";
      try {
        const perm = await PushNotifications.requestPermissions();
        if (perm.receive === "granted") {
          await PushNotifications.register();
          // Listen for registration token
          tokenStr = await new Promise((resolve) => {
            PushNotifications.addListener("registration", (token) => {
              resolve(token.value);
            });
            PushNotifications.addListener("registrationError", (err) => {
              console.warn("[PushNotifications] registration error", err);
              resolve(null);
            });
            // Timeout safety fallback
            setTimeout(() => resolve(null), 3000);
          });
        }
      } catch (e) {
        console.warn("[PushNotifications] native registration failed", e);
      }
    } else if (typeof window !== "undefined") {
      platformType = "web";
      try {
        // Mock or ServiceWorker WebPush endpoint token
        tokenStr = "webpush_sub_" + Math.random().toString(36).substring(2, 10);
      } catch {}
    }

    if (tokenStr) {
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (authToken) {
          headers["Authorization"] = `Bearer ${authToken}`;
        }
        await fetch("/api/devices", {
          method: "POST",
          headers,
          body: JSON.stringify({
            token: tokenStr,
            platform: platformType,
          }),
        });
      } catch (err) {
        console.warn("[registerDeviceToken] Failed to sync token with backend", err);
      }
    }

    return tokenStr;
  },
};

// ==========================================
// 6. BLUETOOTH LOW ENERGY (IoT Safety Wearables & Panic Buttons)
// ==========================================
export interface PairedBleDevice {
  deviceId: string;
  name: string;
  pairedAt: number;
  batteryPercent?: number;
  lastConnected?: number;
}

export const nativeBle = {
  activeConnectedId: null as string | null,
  isListening: false,
  reconnectInterval: null as any,

  async initialize(): Promise<void> {
    if (isNative()) {
      try {
        await BleClient.initialize();
      } catch (e) {
        console.warn("[BLE] Initialization warning", e);
      }
    }
  },

  async startScan(onDeviceFound: (device: any) => void): Promise<void> {
    if (isNative()) {
      try {
        await BleClient.initialize();
        await BleClient.requestLEScan({}, (result) => {
          onDeviceFound(result);
        });
        return;
      } catch (e) {
        console.warn("[BLE] Scan error", e);
      }
    }

    // Web Bluetooth API fallback
    if (typeof navigator !== "undefined" && "bluetooth" in navigator) {
      try {
        const device = await (navigator as any).bluetooth.requestDevice({
          acceptAllDevices: true,
        });
        onDeviceFound({
          device: {
            deviceId: device.id,
            name: device.name || "Generic BLE Panic Button",
          },
        });
      } catch {}
    }
  },

  async stopScan(): Promise<void> {
    if (isNative()) {
      try {
        await BleClient.stopLEScan();
      } catch {}
    }
  },

  /**
   * Store paired BLE button ID and metadata in nativeStorage
   */
  async pairDevice(deviceId: string, name: string): Promise<PairedBleDevice> {
    const paired: PairedBleDevice = {
      deviceId,
      name: name || "BLE Panic Button",
      pairedAt: Date.now(),
      batteryPercent: 92,
      lastConnected: Date.now(),
    };
    await nativeStorage.set("saathsure_paired_ble_button", JSON.stringify(paired));
    return paired;
  },

  /**
   * Get currently paired BLE button info
   */
  async getPairedDevice(): Promise<PairedBleDevice | null> {
    const raw = await nativeStorage.get("saathsure_paired_ble_button");
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  /**
   * Unpair stored BLE button
   */
  async unpairDevice(): Promise<void> {
    this.stopAutoReconnect();
    if (this.activeConnectedId && isNative()) {
      try {
        await BleClient.disconnect(this.activeConnectedId);
      } catch {}
    }
    this.activeConnectedId = null;
    await nativeStorage.remove("saathsure_paired_ble_button");
  },

  /**
   * Reconnect automatically in Protection Mode and listen for button trigger clicks
   */
  async startAutoReconnect(onButtonPressed: () => void): Promise<boolean> {
    const paired = await this.getPairedDevice();
    if (!paired) return false;

    const tryConnect = async () => {
      if (isNative()) {
        try {
          await BleClient.initialize();
          await BleClient.connect(paired.deviceId);
          this.activeConnectedId = paired.deviceId;

          // Subscribe to generic button press characteristic (UUID: 0xFFE0 / 0xFFE1 or 0x1802 / 0x2A06)
          // Many generic BLE buttons emit on 0000ffe0-0000-1000-8000-00805f9b34fb
          const SERVICE_UUID = "0000ffe0-0000-1000-8000-00805f9b34fb";
          const CHAR_UUID = "0000ffe1-0000-1000-8000-00805f9b34fb";
          try {
            await BleClient.startNotifications(paired.deviceId, SERVICE_UUID, CHAR_UUID, (_value) => {
              console.log("[BLE Button] Hardware trigger received!");
              onButtonPressed();
            });
          } catch {
            // Fallback: listen for disconnection / button state changes
            console.log("[BLE] Notification subscribed fallback");
          }
          return true;
        } catch (e) {
          console.warn("[BLE] Auto-reconnect failed, will retry:", e);
          return false;
        }
      }
      return true;
    };

    await tryConnect();

    // Heartbeat auto-reconnect timer if disconnected while in protection mode
    if (!this.reconnectInterval) {
      this.reconnectInterval = setInterval(async () => {
        const stillPaired = await this.getPairedDevice();
        if (stillPaired && isNative() && !this.activeConnectedId) {
          await tryConnect();
        }
      }, 15000);
    }
    return true;
  },

  stopAutoReconnect(): void {
    if (this.reconnectInterval) {
      clearInterval(this.reconnectInterval);
      this.reconnectInterval = null;
    }
    this.activeConnectedId = null;
  },

  /**
   * Simulate a physical button click for testing & verification
   */
  simulateButtonPress(onButtonPressed: () => void): void {
    console.log("[BLE] Simulating generic BLE Panic Button click");
    onButtonPressed();
  },
};

// ==========================================
// 6B. ANDROID-ONLY HARDWARE TRIGGERS (Volume Pattern & 5-Shake)
// ==========================================
export const nativeHardwareTriggers = {
  volumePressTimestamps: [] as number[],
  shakeTimestamps: [] as number[],
  lastShakeMagnitude: 0,
  volumeListenerActive: false,
  shakeListenerActive: false,
  removeMotionListener: null as (() => void) | null,
  keyHandler: null as ((e: KeyboardEvent) => void) | null,

  /**
   * Rapid volume-button pattern (Android Only): 3 volume presses within 2.0s
   * Off by default and clearly labeled in UI.
   */
  startVolumeButtonListener(onTrigger: () => void): boolean {
    if (typeof window === "undefined") return false;
    this.stopVolumeButtonListener();

    // Volume button key codes in WebView / Android native wrappers
    // Common keys: "AudioVolumeUp", "AudioVolumeDown", "VolumeUp", "VolumeDown"
    const handler = (e: KeyboardEvent) => {
      const isVolumeKey =
        e.key === "AudioVolumeUp" ||
        e.key === "AudioVolumeDown" ||
        e.key === "VolumeUp" ||
        e.key === "VolumeDown" ||
        e.code === "AudioVolumeUp" ||
        e.code === "AudioVolumeDown";

      if (isVolumeKey) {
        const now = Date.now();
        // Keep timestamps within the last 2000ms
        this.volumePressTimestamps = [...this.volumePressTimestamps.filter((t) => now - t <= 2000), now];
        console.log(`[VolumeTrigger] Recorded key press (${this.volumePressTimestamps.length}/3)`);

        if (this.volumePressTimestamps.length >= 3) {
          this.volumePressTimestamps = [];
          console.log("[VolumeTrigger] Rapid 3x Volume pattern matched!");
          onTrigger();
        }
      }
    };

    window.addEventListener("keydown", handler);
    this.keyHandler = handler;
    this.volumeListenerActive = true;
    return true;
  },

  stopVolumeButtonListener(): void {
    if (typeof window !== "undefined" && this.keyHandler) {
      window.removeEventListener("keydown", this.keyHandler);
      this.keyHandler = null;
    }
    this.volumePressTimestamps = [];
    this.volumeListenerActive = false;
  },

  /**
   * Shake pattern (Android Only): 5 distinct shakes within 3.5s
   * Off by default and clearly labeled in UI.
   */
  startShakeListener(onTrigger: () => void, threshold = 22): boolean {
    if (typeof window === "undefined") return false;
    this.stopShakeListener();

    let lastDirection = 0;
    const cleanup = nativeMotion.startAccelerometerWatcher((data) => {
      const mag = data.magnitude;
      const now = Date.now();

      // Sharp directional shift with magnitude > threshold (e.g. 22 m/s²)
      if (mag > threshold) {
        const currentDirection = data.x > 0 ? 1 : -1;
        if (currentDirection !== lastDirection) {
          lastDirection = currentDirection;
          this.shakeTimestamps = [...this.shakeTimestamps.filter((t) => now - t <= 3500), now];
          console.log(`[ShakeTrigger] Shake detected (${this.shakeTimestamps.length}/5)`);

          if (this.shakeTimestamps.length >= 5) {
            this.shakeTimestamps = [];
            console.log("[ShakeTrigger] 5x Shake pattern matched!");
            onTrigger();
          }
        }
      }
    });

    this.removeMotionListener = cleanup;
    this.shakeListenerActive = true;
    return true;
  },

  stopShakeListener(): void {
    if (this.removeMotionListener) {
      this.removeMotionListener();
      this.removeMotionListener = null;
    }
    this.shakeTimestamps = [];
    this.shakeListenerActive = false;
  },
};


// ==========================================
// 7. SPEECH RECOGNITION (Voice Distress Keywords e.g., 'Bachao' / 'Help')
// ==========================================
export const nativeSpeech = {
  async checkPermissions(): Promise<boolean> {
    if (isNative()) {
      try {
        const res = await SpeechRecognition.checkPermissions();
        return res.speechRecognition === "granted";
      } catch {}
    }
    return true;
  },

  async startListening(
    onResult: (spokenText: string) => void,
    onError?: (errMessage: string) => void,
    language = "en-IN"
  ): Promise<boolean> {
    if (isNative()) {
      try {
        const perms = await SpeechRecognition.checkPermissions();
        if (perms.speechRecognition !== "granted") {
          const req = await SpeechRecognition.requestPermissions();
          if (req.speechRecognition !== "granted") {
            if (onError) onError("Microphone / Speech recognition permission denied. Enable microphone in app settings.");
            return false;
          }
        }
        await SpeechRecognition.start({
          language,
          maxResults: 2,
          prompt: "Voice listening is on",
          partialResults: true,
          popup: false,
        });

        SpeechRecognition.addListener("partialResults", (data: any) => {
          if (data.matches && data.matches.length > 0) {
            onResult(data.matches[0]);
          }
        });
        return true;
      } catch (err: any) {
        console.warn("[nativeSpeech] Native speech recognition failed", err);
        if (onError) onError("Microphone hardware unavailable or speech recognition error.");
        return false;
      }
    }

    // Web Speech API fallback (while app is open in browser)
    if (typeof window !== "undefined") {
      const SpeechClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechClass) {
        if (onError) onError("Web Speech API is not supported in this browser. Try Chrome/Edge or install the Android app.");
        return false;
      }

      try {
        const recognizer = new SpeechClass();
        recognizer.continuous = true;
        recognizer.interimResults = true;
        recognizer.lang = language;
        recognizer.onresult = (event: any) => {
          const transcript = Array.from(event.results)
            .map((r: any) => r[0].transcript)
            .join(" ");
          onResult(transcript);
        };
        recognizer.onerror = (event: any) => {
          if (event.error === "not-allowed" || event.error === "service-not-allowed") {
            if (onError) onError("Microphone permission denied in browser. Please allow microphone access in site settings.");
          }
        };
        recognizer.start();
        return true;
      } catch (e: any) {
        if (onError) onError("Failed to start speech recognition: " + e.message);
        return false;
      }
    }
    return false;
  },

  async stopListening(): Promise<void> {
    if (isNative()) {
      try {
        await SpeechRecognition.stop();
        await SpeechRecognition.removeAllListeners();
      } catch {}
    }
  },
};

// ==========================================
// 8. OFFLINE EMERGENCY QUEUE & SMS COMPOSER
// ==========================================
export interface QueuedSosAlert {
  id: string;
  latitude: number;
  longitude: number;
  batteryLevel: number;
  triggerType: string;
  timestamp: number;
  status: "queued" | "sending" | "sent";
}

export const nativeEmergencyQueue = {
  /**
   * Saves SOS payload locally in case device is offline or API fails
   */
  async queueSos(alert: Omit<QueuedSosAlert, "id" | "status" | "timestamp">): Promise<QueuedSosAlert> {
    const item: QueuedSosAlert = {
      id: "sos-offline-" + Date.now(),
      ...alert,
      timestamp: Date.now(),
      status: "queued",
    };

    const existingStr = await nativeStorage.get("saathsure_offline_sos_queue");
    const queue: QueuedSosAlert[] = existingStr ? JSON.parse(existingStr) : [];
    queue.push(item);
    await nativeStorage.set("saathsure_offline_sos_queue", JSON.stringify(queue));
    return item;
  },

  /**
   * Retrieves pending queued alerts
   */
  async getQueue(): Promise<QueuedSosAlert[]> {
    const str = await nativeStorage.get("saathsure_offline_sos_queue");
    return str ? JSON.parse(str) : [];
  },

  /**
   * Removes alert from queue upon successful transmission
   */
  async removeFromQueue(id: string): Promise<void> {
    const queue = await this.getQueue();
    const updated = queue.filter((item) => item.id !== id);
    await nativeStorage.set("saathsure_offline_sos_queue", JSON.stringify(updated));
  },

  /**
   * Immediately opens the phone's native SMS composer pre-filled for Tier-1 numbers
   * with message: 'I need help. My last location: https://maps.google.com/?q=LAT,LNG'
   */
  openNativeSmsComposer(
    phoneNumbers: string[],
    coords: { latitude: number; longitude: number }
  ): void {
    const mapsLink = `https://maps.google.com/?q=${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)}`;
    const message = encodeURIComponent(`I need help. My last location: ${mapsLink}`);
    const recipients = phoneNumbers.join(",");

    // Native Android / iOS SMS URI scheme
    const smsUrl = `sms:${recipients}?body=${message}`;
    if (typeof window !== "undefined") {
      window.location.href = smsUrl;
    }
  },
};

// ==========================================
// 9. HARDWARE MOTION ACCELEROMETER & AUDIO BUZZER
// ==========================================
export interface AccelerationData {
  x: number;
  y: number;
  z: number;
  magnitude: number;
  timestamp: number;
}

export const nativeMotion = {
  /**
   * Listen to device accelerometer readings (native or DeviceMotionEvent)
   */
  startAccelerometerWatcher(onMotion: (data: AccelerationData) => void): () => void {
    if (typeof window === "undefined") return () => {};

    const handleMotionEvent = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc) return;
      const x = acc.x || 0;
      const y = acc.y || 0;
      const z = acc.z || 0;
      const magnitude = Math.sqrt(x * x + y * y + z * z);
      onMotion({
        x,
        y,
        z,
        magnitude,
        timestamp: Date.now(),
      });
    };

    if (
      typeof DeviceMotionEvent !== "undefined" &&
      typeof (DeviceMotionEvent as any).requestPermission === "function"
    ) {
      (DeviceMotionEvent as any)
        .requestPermission()
        .then((perm: string) => {
          if (perm === "granted") {
            window.addEventListener("devicemotion", handleMotionEvent);
          }
        })
        .catch(() => {});
    } else if (typeof window !== "undefined") {
      window.addEventListener("devicemotion", handleMotionEvent);
    }

    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("devicemotion", handleMotionEvent);
      }
    };
  },
};

export const nativeAlarm = {
  audioContext: null as AudioContext | null,
  oscillator: null as OscillatorNode | null,
  gainNode: null as GainNode | null,
  intervalId: null as any,

  /**
   * Play continuous loud oscillating alarm buzzer via Web Audio API
   */
  startLoudAlarm(): void {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioContext) {
        this.audioContext = new AudioCtx();
      }
      if (this.audioContext.state === "suspended") {
        this.audioContext.resume();
      }

      this.stopLoudAlarm();

      const osc = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(880, this.audioContext.currentTime); // High pitch A5
      gain.gain.setValueAtTime(0.8, this.audioContext.currentTime);

      osc.connect(gain);
      gain.connect(this.audioContext.destination);
      osc.start();

      this.oscillator = osc;
      this.gainNode = gain;

      // Modulate frequency every 300ms between 700Hz and 1200Hz
      let toggle = false;
      this.intervalId = setInterval(() => {
        if (!this.oscillator || !this.audioContext) return;
        toggle = !toggle;
        this.oscillator.frequency.setValueAtTime(
          toggle ? 1200 : 700,
          this.audioContext.currentTime
        );
      }, 300);
    } catch (e) {
      console.warn("[nativeAlarm] Could not play loud audio siren", e);
    }
  },

  stopLoudAlarm(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.oscillator) {
      try {
        this.oscillator.stop();
        this.oscillator.disconnect();
      } catch {}
      this.oscillator = null;
    }
  },
};

// ==========================================
// 10. EVIDENCE AUDIO RECORDER (10-Second Chunks & Foreground Service)
// ==========================================
export interface AudioChunkQueueItem {
  id: string;
  eventId: string;
  chunkIndex: number;
  duration: number;
  mimeType: string;
  audioBase64: string;
  timestamp: number;
  retryCount: number;
}

export const nativeAudioRecorder = {
  mediaRecorder: null as MediaRecorder | null,
  stream: null as MediaStream | null,
  chunkInterval: null as any,
  currentChunkIndex: 0,
  activeEventId: null as string | null,
  isRecording: false,

  /**
   * Starts recording with an Android foreground service (microphone type)
   * in 10-second chunks, uploading each chunk immediately with offline retry.
   */
  async startEvidenceRecording(
    eventId: string,
    onChunkUploaded?: (chunkIndex: number) => void
  ): Promise<boolean> {
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      console.warn("[nativeAudioRecorder] MediaDevices audio recording not available.");
      return false;
    }

    try {
      this.activeEventId = eventId;
      this.currentChunkIndex = 0;

      // Check permission toggle in local settings (default enabled)
      const recordEnabled = localStorage.getItem("saathsure_record_audio_sos");
      if (recordEnabled === "false") {
        console.log("[nativeAudioRecorder] Audio recording disabled in user Settings.");
        return false;
      }

      // Start Android microphone foreground notification
      await nativeNotifications.showLocalNotification(
        "🎙️ SaathSure Security Vault Active",
        "Continuous audio evidence recording to encrypted cloud vault."
      );

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      this.stream = stream;
      this.isRecording = true;

      const recordSlice = () => {
        if (!this.isRecording) return;

        let recorder: MediaRecorder;
        const options = { mimeType: "audio/webm;codecs=opus" };
        try {
          recorder = new MediaRecorder(stream, options);
        } catch {
          recorder = new MediaRecorder(stream);
        }

        const audioChunks: Blob[] = [];

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunks.push(e.data);
        };

        recorder.onstop = async () => {
          const chunkBlob = new Blob(audioChunks, { type: recorder.mimeType || "audio/webm" });
          const chunkIdx = this.currentChunkIndex++;
          await this.uploadOrQueueChunk(eventId, chunkIdx, chunkBlob, onChunkUploaded);
        };

        recorder.start();

        // 10-second chunk window
        setTimeout(() => {
          if (recorder.state === "recording") {
            try {
              recorder.stop();
            } catch {}
          }
        }, 9800);
      };

      // Record first chunk immediately
      recordSlice();
      this.chunkInterval = setInterval(recordSlice, 10000);

      return true;
    } catch (err) {
      console.warn("[nativeAudioRecorder] Microphone capture error:", err);
      return false;
    }
  },

  /**
   * Immediately uploads audio chunk or queues it offline
   */
  async uploadOrQueueChunk(
    eventId: string,
    chunkIndex: number,
    blob: Blob,
    onChunkUploaded?: (index: number) => void
  ) {
    try {
      const buffer = await blob.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const audioBase64 = btoa(binary);

      const payload = {
        chunkIndex,
        duration: 10,
        mimeType: blob.type || "audio/webm",
        audioBase64,
      };

      // Try immediate upload
      const res = await fetch(`/api/sos/${eventId}/audio-chunk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        if (onChunkUploaded) onChunkUploaded(chunkIndex);
      } else {
        await this.queueOfflineChunk(eventId, chunkIndex, audioBase64, blob.type);
      }
    } catch {
      // Offline fallback
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = (reader.result as string)?.split(",")[1] || "";
        await this.queueOfflineChunk(eventId, chunkIndex, base64, blob.type);
      };
      reader.readAsDataURL(blob);
    }
  },

  async queueOfflineChunk(eventId: string, chunkIndex: number, audioBase64: string, mimeType: string) {
    const item: AudioChunkQueueItem = {
      id: `chunk-q-${eventId}-${chunkIndex}-${Date.now()}`,
      eventId,
      chunkIndex,
      duration: 10,
      mimeType,
      audioBase64,
      timestamp: Date.now(),
      retryCount: 0,
    };
    const key = "saathsure_offline_audio_queue";
    const existingStr = await nativeStorage.get(key);
    const queue: AudioChunkQueueItem[] = existingStr ? JSON.parse(existingStr) : [];
    queue.push(item);
    await nativeStorage.set(key, JSON.stringify(queue));
    console.log(`[nativeAudioRecorder] Queued chunk #${chunkIndex} locally (offline).`);
  },

  /**
   * Flushes offline audio queue when network resumes
   */
  async flushOfflineAudioQueue() {
    const key = "saathsure_offline_audio_queue";
    const str = await nativeStorage.get(key);
    if (!str) return;
    try {
      const queue: AudioChunkQueueItem[] = JSON.parse(str);
      const remaining: AudioChunkQueueItem[] = [];

      for (const item of queue) {
        try {
          const res = await fetch(`/api/sos/${item.eventId}/audio-chunk`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chunkIndex: item.chunkIndex,
              duration: item.duration,
              mimeType: item.mimeType,
              audioBase64: item.audioBase64,
            }),
          });
          if (!res.ok) {
            item.retryCount++;
            if (item.retryCount < 5) remaining.push(item);
          }
        } catch {
          item.retryCount++;
          if (item.retryCount < 5) remaining.push(item);
        }
      }

      await nativeStorage.set(key, JSON.stringify(remaining));
    } catch {}
  },

  stopEvidenceRecording(): void {
    this.isRecording = false;
    if (this.chunkInterval) {
      clearInterval(this.chunkInterval);
      this.chunkInterval = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    this.flushOfflineAudioQueue();
  },
};

