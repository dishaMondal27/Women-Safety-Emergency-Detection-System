/**
 * Client-Side API Helper & Adapter Layer
 *
 * Connects frontend UI components to backend REST endpoints while preserving
 * existing UI interfaces from @/lib/mock.
 */

import {
  Guardian,
  SafeHaven,
  NotificationItem,
  HistoryIncident,
  MOCK_GUARDIANS,
  MOCK_SAFE_HAVENS,
  MOCK_NOTIFICATIONS,
  MOCK_HISTORY,
  MOCK_SAFETY_TIPS,
} from "@/lib/mock";
import { nativeStorage } from "@/lib/native";

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp("(^|;\\s*)(" + name + ")=([^;]*)"));
  return match ? decodeURIComponent(match[3]) : null;
}

function setCookie(name: string, value: string, maxAgeSeconds: number) {
  if (typeof document !== "undefined") {
    document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax`;
  }
}

function deleteCookie(name: string) {
  if (typeof document !== "undefined") {
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
}

let refreshPromise: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const refreshToken =
        (await nativeStorage.get("saathsure_refresh")) ||
        getCookie("saathsure_refresh");

      if (!refreshToken) {
        return null;
      }

      const res = await fetch("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) {
        return null;
      }

      const json = await res.json();
      const newAccess = json?.data?.accessToken;
      const newRefresh = json?.data?.refreshToken;

      if (newAccess) {
        try {
          await nativeStorage.set("saathsure_token", newAccess);
        } catch {}
        setCookie("saathsure_access", newAccess, 15 * 60);
      }

      if (newRefresh) {
        try {
          await nativeStorage.set("saathsure_refresh", newRefresh);
        } catch {}
        setCookie("saathsure_refresh", newRefresh, 7 * 24 * 60 * 60);
      }

      return newAccess || null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export function handleAuthExpiredRedirect() {
  if (typeof window !== "undefined") {
    try {
      nativeStorage.remove("saathsure_token").catch(() => {});
      nativeStorage.remove("saathsure_refresh").catch(() => {});
      nativeStorage.remove("saathsure_user").catch(() => {});
      nativeStorage.remove("saathsure_pin").catch(() => {});
      nativeStorage.remove("saathsure_duress_pin").catch(() => {});
      nativeStorage.remove("saathsure_app_lock_pin").catch(() => {});

      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k !== "saathsure_theme") {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();

      deleteCookie("saathsure_access");
      deleteCookie("saathsure_refresh");
      deleteCookie("saathsure_mock_user");
      deleteCookie("saathsure_disclaimer_accepted");
    } catch {}
    window.location.href = "/login";
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  try {
    let token = await nativeStorage.get("saathsure_token");
    if (!token) {
      token = getCookie("saathsure_access");
    }
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  } catch {
    // ignore
  }
  return headers;
}

/**
 * Executes a fetch request with automatic single token-refresh retry on 401.
 * If token refresh fails, triggers redirection to /login.
 */
export async function authenticatedFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const authHeaders = await getAuthHeaders();
  const initHeaders = (options.headers || {}) as Record<string, string>;

  const initialRes = await fetch(url, {
    ...options,
    headers: {
      ...initHeaders,
      ...authHeaders,
    },
  });

  if (initialRes.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      // Retry request once with the new access token
      const retryHeaders: Record<string, string> = {
        ...initHeaders,
        Authorization: `Bearer ${newToken}`,
      };
      const retryRes = await fetch(url, {
        ...options,
        headers: retryHeaders,
      });

      if (retryRes.status === 401) {
        handleAuthExpiredRedirect();
      }
      return retryRes;
    } else {
      // Refresh token is missing, invalid or expired
      handleAuthExpiredRedirect();
    }
  }

  return initialRes;
}

// Safety Tip type definition matching MOCK_SAFETY_TIPS structure
export interface SafetyTipItem {
  id: string;
  category: string;
  title: string;
  summary: string;
  readTime: string;
  highlight: string;
}

// Backend contact entity representation
export interface BackendEmergencyContact {
  id: string;
  userId?: string;
  name: string;
  phone: string;
  priorityTier: number;
  relation?: string | null;
  avatarUrl?: string | null;
  consentStatus?: "pending" | "verified" | "declined" | "opted_out";
  consentToken?: string | null;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

// Backend service item representation from /api/services/nearby
export interface BackendEmergencyServiceItem {
  id: string;
  name: string;
  category: "police" | "hospitals" | "pharmacies" | "safe_zones";
  latitude: number;
  longitude: number;
  distanceKm: number;
  distanceFormatted: string;
  address: string;
  phone: string;
  openStatus: string;
  source: "database" | "osm_places" | "curated";
}

// Backend notification entity from /api/notifications
export interface BackendNotification {
  id: string;
  userId: string;
  type: string;
  title?: string;
  message?: string;
  payload?: {
    title?: string;
    message?: string;
    eventId?: string;
    priority?: string;
    data?: any;
    [key: string]: any;
  } | any;
  readAt: string | null;
  createdAt: string;
}

// Backend emergency event entity from /api/emergency/events
export interface BackendEmergencyEvent {
  id: string;
  userId: string;
  type: string; // sos | detected-fall | inactivity | location-jump | missed-checkin | duress
  status: string; // active | resolved | false-alarm
  isSilent: boolean;
  location?: {
    latitude?: number;
    longitude?: number;
    address?: string;
    accuracy?: number;
    speed?: number;
  } | null;
  details?: {
    contactsNotified?: any[];
    acknowledgedBy?: any[];
    audioUrl?: string;
    report?: string;
    notes?: string;
    locationTrail?: any[];
  } | null;
  createdAt: string;
  resolvedAt?: string | null;
}

// Generic API response structure
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  unreadCount?: number;
  count?: number;
  errors?: any;
}

/* ==========================================================================
   ADAPTERS (Backend Data -> UI Mock Types)
   ========================================================================== */

const AVATAR_FALLBACKS = [
  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80",
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
  "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80",
];

export function adaptContactToGuardian(
  contact: BackendEmergencyContact,
  index: number = 0
): Guardian {
  const avatar = contact.avatarUrl || AVATAR_FALLBACKS[index % AVATAR_FALLBACKS.length];
  const consentStatus = contact.consentStatus || "pending";
  const isVerified = consentStatus === "verified";
  const isDeclined = consentStatus === "declined";

  return {
    id: contact.id,
    name: contact.name,
    relationship: contact.relation || "Emergency Contact",
    phone: contact.phone,
    avatar,
    status: isVerified ? "available" : "offline",
    statusText: isVerified ? "Connected" : isDeclined ? "Declined" : "Consent Pending",
    battery: 90,
    distance: "Active Protection",
    streamReady: true,
    priority: contact.priorityTier || index + 1,
    autoCallSos: true,
    silentMic: true,
    liveGps: true,
    consentStatus: contact.consentStatus || "pending",
    consentToken: contact.consentToken || null,
  };
}

export function adaptServiceToSafeHaven(
  item: BackendEmergencyServiceItem
): SafeHaven {
  let mappedType: SafeHaven["type"] = "police";
  if (item.category === "pharmacies") mappedType = "pharmacy";
  else if (item.category === "hospitals") mappedType = "hospital";
  else if (item.category === "safe_zones") mappedType = "metro";

  return {
    id: item.id,
    name: item.name,
    type: mappedType,
    distance: item.distanceFormatted || `${item.distanceKm.toFixed(1)} km`,
    address: item.address,
    is24x7: item.openStatus?.toLowerCase().includes("24x7") ?? true,
    verified: true,
    lat: item.latitude,
    lng: item.longitude,
  };
}

function formatRelativeTime(dateStr: string): string {
  try {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const minutes = Math.floor(diffMs / (1000 * 60));
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "Yesterday";
    return `${days}d ago`;
  } catch {
    return "Recent";
  }
}

export function adaptNotificationToNotificationItem(
  notif: BackendNotification
): NotificationItem {
  const payload = notif.payload || {};
  const title = notif.title || payload.title || "Safety Update";
  const message = notif.message || payload.message || "You have a new safety notification.";

  let type: NotificationItem["type"] = "system";
  if (notif.type === "emergency_alert" || notif.type === "fall_detected") {
    type = "alert";
  } else if (notif.type === "checkin_reminder" || notif.type === "checkin_started" || notif.type === "checkin_confirmed") {
    type = "checkin";
  } else if (notif.type === "guardian_added" || notif.type === "guardian_accepted") {
    type = "circle";
  }

  return {
    id: notif.id,
    title,
    message,
    time: formatRelativeTime(notif.createdAt),
    type,
    unread: !notif.readAt,
  };
}

function formatIncidentDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

export function adaptEmergencyEventToHistoryIncident(
  event: BackendEmergencyEvent
): HistoryIncident {
  const typeMap: Record<string, HistoryIncident["type"]> = {
    sos: "Manual SOS",
    "detected-fall": "Fall Detection",
    duress: "Voice Detection",
    "missed-checkin": "Routine Test",
    inactivity: "Routine Test",
    "location-jump": "Manual SOS",
  };

  const statusMap: Record<string, HistoryIncident["status"]> = {
    resolved: "resolved",
    "false-alarm": "false_alarm",
    active: "tested",
  };

  const contactsAlerted = event.details?.contactsNotified?.length || 4;
  const address = event.location?.address || "Active Protected Zone";

  return {
    id: event.id,
    title:
      event.type === "sos"
        ? "Manual SOS Alarm Trigger"
        : event.type === "detected-fall"
        ? "Fall & Impact Impact Detected"
        : event.type === "duress"
        ? "Duress / Covert PIN Trigger"
        : "Safety Telemetry Event",
    date: formatIncidentDate(event.createdAt),
    resolvedAt: event.resolvedAt
      ? `${formatIncidentDate(event.resolvedAt)} (Resolved)`
      : event.status === "active"
      ? "Active Monitoring"
      : "Resolved Safe",
    status: statusMap[event.status] || "resolved",
    type: typeMap[event.type] || "Manual SOS",
    guardiansAlerted: contactsAlerted,
    location: address,
  };
}

/* ==========================================================================
   CLIENT API METHODS
   ========================================================================== */

/**
 * 1. GUARDIANS / CONTACTS API
 */
export const contactsApi = {
  async getAll(): Promise<Guardian[]> {
    try {
      const res = await authenticatedFetch("/api/contacts", { method: "GET" });
      if (!res.ok) {
        if (res.status === 401) {
          return [];
        }
        throw new Error("Failed to fetch contacts");
      }
      const json: ApiResponse<BackendEmergencyContact[]> = await res.json();
      if (json.success && Array.isArray(json.data)) {
        return json.data.map(adaptContactToGuardian);
      }
      return [];
    } catch (err) {
      console.warn("[contactsApi.getAll] error fetching contacts:", err);
      return [];
    }
  },

  async create(contact: {
    name: string;
    phone: string;
    priorityTier?: number;
    relation?: string;
  }): Promise<{
    success: boolean;
    data?: Guardian;
    error?: string;
    invite?: {
      token: string;
      inviteUrl: string;
      smsSent: boolean;
      whatsAppUrl?: string;
      inviteText?: string;
    };
  }> {
    try {
      const res = await authenticatedFetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contact),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.message || "Failed to add guardian" };
      }
      return {
        success: true,
        data: adaptContactToGuardian(json.data),
        invite: json.invite,
      };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error" };
    }
  },

  async update(
    id: string,
    updates: Partial<{
      name: string;
      phone: string;
      priorityTier: number;
      relation: string;
    }>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await authenticatedFetch(`/api/contacts/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const json = await res.json();
      return { success: json.success, error: json.message };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error" };
    }
  },

  async delete(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await authenticatedFetch(`/api/contacts/${id}`, { method: "DELETE" });
      const json = await res.json();
      return { success: json.success, error: json.message };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error" };
    }
  },

  async patchGuardian(
    id: string,
    updates: {
      name?: string;
      phone?: string;
      relation?: string;
      relationship?: string;
      priorityTier?: number;
      avatarUrl?: string | null;
    }
  ): Promise<{ success: boolean; data?: Guardian; error?: string }> {
    try {
      const res = await authenticatedFetch(`/api/guardians/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.message || "Failed to update guardian" };
      }
      return { success: true, data: adaptContactToGuardian(json.data) };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error" };
    }
  },

  async deleteGuardian(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await authenticatedFetch(`/api/guardians/${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.message || "Failed to delete guardian" };
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error" };
    }
  },

  async reorder(orderedIds: string[]): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await authenticatedFetch("/api/contacts/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds }),
      });
      const json = await res.json();
      return { success: json.success, error: json.message };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error" };
    }
  },
};

/**
 * 2. NOTIFICATIONS API
 */
export const notificationsApi = {
  async getAll(): Promise<{ items: NotificationItem[]; unreadCount: number }> {
    try {
      const res = await fetch("/api/notifications", { method: "GET" });
      if (!res.ok) throw new Error("Failed to fetch notifications");
      const json: ApiResponse<BackendNotification[]> = await res.json();
      if (json.success && Array.isArray(json.data)) {
        return {
          items: json.data.map(adaptNotificationToNotificationItem),
          unreadCount: json.unreadCount ?? json.data.filter((n) => !n.readAt).length,
        };
      }
      return {
        items: [],
        unreadCount: 0,
      };
    } catch (err) {
      console.warn("[notificationsApi.getAll] error fetching notifications:", err);
      return {
        items: [],
        unreadCount: 0,
      };
    }
  },

  async markAsRead(notificationId?: string, markAll: boolean = false): Promise<boolean> {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId, markAll }),
      });
      const json = await res.json();
      return !!json.success;
    } catch {
      return false;
    }
  },
};

/**
 * 3. NEARBY SERVICES / SAFE HAVENS API
 */
export const safeHavensApi = {
  async getNearby(
    lat: number = 28.6328,
    lng: number = 77.2197,
    radiusKm: number = 10
  ): Promise<SafeHaven[]> {
    try {
      const url = `/api/services/nearby?lat=${lat}&lng=${lng}&radius=${radiusKm}`;
      const res = await fetch(url, { method: "GET" });
      if (!res.ok) throw new Error("Failed to fetch nearby services");
      const json: ApiResponse<BackendEmergencyServiceItem[]> = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        return json.data.map(adaptServiceToSafeHaven);
      }
      return MOCK_SAFE_HAVENS;
    } catch (err) {
      console.warn("[safeHavensApi.getNearby] falling back to mock safe havens:", err);
      return MOCK_SAFE_HAVENS;
    }
  },
};

/**
 * 4. EMERGENCY HISTORY API
 */
export const emergencyHistoryApi = {
  async getAll(): Promise<HistoryIncident[]> {
    try {
      const res = await fetch("/api/emergency/events", { method: "GET" });
      if (!res.ok) throw new Error("Failed to fetch emergency events");
      const json: ApiResponse<BackendEmergencyEvent[]> = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        return json.data.map(adaptEmergencyEventToHistoryIncident);
      }
      return MOCK_HISTORY;
    } catch (err) {
      console.warn("[emergencyHistoryApi.getAll] falling back to mock history:", err);
      return MOCK_HISTORY;
    }
  },
};

/**
 * 5. SAFETY TIPS API
 */
export const safetyTipsApi = {
  async getAll(): Promise<SafetyTipItem[]> {
    try {
      const res = await fetch("/api/tips", { method: "GET" });
      if (!res.ok) throw new Error("Failed to fetch safety tips");
      const json: ApiResponse<SafetyTipItem[]> = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        return json.data;
      }
      return MOCK_SAFETY_TIPS;
    } catch (err) {
      console.warn("[safetyTipsApi.getAll] falling back to mock safety tips:", err);
      return MOCK_SAFETY_TIPS;
    }
  },
};

/**
 * 6. USER PROFILE API
 */
export const userProfileApi = {
  async getProfile(): Promise<{ success: boolean; data?: any; error?: string }> {
    try {
      const res = await authenticatedFetch("/api/v1/users/me", { method: "GET" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.message || "Failed to load profile" };
      }
      return { success: true, data: json.data };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error" };
    }
  },

  async updateProfile(updates: {
    name?: string;
    email?: string;
    phone?: string;
    avatarUrl?: string;
  }): Promise<{ success: boolean; data?: any; error?: string }> {
    try {
      const res = await authenticatedFetch("/api/v1/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.message || "Failed to update profile" };
      }
      return { success: true, data: json.data };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error" };
    }
  },
};
