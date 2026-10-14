// In-memory demo fallback store for environments where PostgreSQL is not running

export interface MemoryUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  phone?: string | null;
  medicalId?: {
    bloodGroup?: string;
    allergies?: string[];
    medications?: string[];
    emergencyNotes?: string;
  };
  batteryThreshold?: number;
  duressPin?: string | null;
  recordAudioSos?: boolean;
  audioRetentionDays?: number; // 30 or 90, default 30
  createdAt: Date;
}

export interface MemoryAudioChunk {
  id: string;
  eventId: string;
  userId: string;
  chunkIndex: number;
  mimeType: string;
  storageKey: string;
  durationSeconds: number;
  dataBase64?: string;
  serverSideEncrypted: boolean;
  allowedContactIds?: string[];
  expiresAt: string; // ISO date based on retention
  createdAt: string;
}

export interface MemoryMedicalToken {
  token: string;
  userId: string;
  expiresAt: string;
  revoked: boolean;
  createdAt: string;
}

export interface MemoryRefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revoked: boolean;
}

export interface MemoryContact {
  id: string;
  userId: string;
  name: string;
  phone: string;
  priorityTier: number;
  relation?: string | null;
  consentStatus?: "pending" | "verified" | "declined" | "opted_out";
  consentToken?: string | null;
  createdAt?: Date;
}

export interface MemoryEmergencyEvent {
  id: string;
  userId: string;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  batteryLevel: number | null;
  triggerType: string;
  status: "PENDING_GRACE" | "ACTIVE" | "CANCELLED" | "RESOLVED";
  createdAt: string;
  confirmedAt?: string;
  notifiedContactsCount: number;
}

export interface ShareLinkRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revoked: boolean;
  createdAt: Date;
}

export interface LocationPoint {
  latitude: number;
  longitude: number;
  accuracy?: number;
  address?: string;
  speed?: number;
  batteryLevel?: number;
  timestamp: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __memoryUsers: Map<string, MemoryUser> | undefined;
  // eslint-disable-next-line no-var
  var __memoryRefreshTokens: Map<string, MemoryRefreshToken> | undefined;
  // eslint-disable-next-line no-var
  var __memoryContacts: Map<string, MemoryContact[]> | undefined;
  // eslint-disable-next-line no-var
  var __memoryEmergencyEvents: Map<string, MemoryEmergencyEvent> | undefined;
  // eslint-disable-next-line no-var
  var __memoryShareLinks: Map<string, ShareLinkRecord> | undefined;
  // eslint-disable-next-line no-var
  var __memoryUserLocations: Map<string, { latest: LocationPoint; history: LocationPoint[] }> | undefined;
}

export const memoryUsers = global.__memoryUsers || new Map<string, MemoryUser>();
export const memoryRefreshTokens = global.__memoryRefreshTokens || new Map<string, MemoryRefreshToken>();
export const memoryContacts = global.__memoryContacts || new Map<string, MemoryContact[]>();
export const memoryEmergencyEvents = global.__memoryEmergencyEvents || new Map<string, MemoryEmergencyEvent>();
export const memoryShareLinks = global.__memoryShareLinks || new Map<string, ShareLinkRecord>();
export const memoryUserLocations = global.__memoryUserLocations || new Map<string, { latest: LocationPoint; history: LocationPoint[] }>();

if (process.env.NODE_ENV !== "production") {
  global.__memoryUsers = memoryUsers;
  global.__memoryRefreshTokens = memoryRefreshTokens;
  global.__memoryContacts = memoryContacts;
  global.__memoryEmergencyEvents = memoryEmergencyEvents;
  global.__memoryShareLinks = memoryShareLinks;
  global.__memoryUserLocations = memoryUserLocations;
}

// Seed default contacts for user if not yet initialized
export function getUserMemoryContacts(userId: string): MemoryContact[] {
  if (!memoryContacts.has(userId)) {
    if (userId === "user-default-disha") {
      memoryContacts.set(userId, [
        {
          id: "c-1-" + userId,
          userId,
          name: "Mom",
          phone: "+91 98765 43210",
          priorityTier: 1,
          relation: "Mother",
        },
        {
          id: "c-2-" + userId,
          userId,
          name: "Dad",
          phone: "+91 87654 32109",
          priorityTier: 1,
          relation: "Father",
        },
        {
          id: "c-3-" + userId,
          userId,
          name: "Riya",
          phone: "+91 76543 21098",
          priorityTier: 2,
          relation: "Friend",
        },
        {
          id: "c-4-" + userId,
          userId,
          name: "Sister",
          phone: "+91 65432 10987",
          priorityTier: 3,
          relation: "Sister",
        },
      ]);
    } else {
      memoryContacts.set(userId, []);
    }
  }
  return memoryContacts.get(userId)!;
}

export interface MemorySafeZone {
  id: string;
  name: string;
  description?: string;
  latitude: number;
  longitude: number;
  address: string;
  phone?: string;
  openStatus: string;
  verified: boolean;
}

export const defaultSafeZones: MemorySafeZone[] = [
  {
    id: "sz-1",
    name: "SaathSure Safe Haven & Women Shelter",
    description: "24/7 Monitored Safe Sanctuary with Security Guards",
    latitude: 23.5235,
    longitude: 87.3155,
    address: "Bani Pur Commercial Plaza, Sector 1, Durgapur",
    phone: "1091 / 0343-2554411",
    openStatus: "Open 24x7",
    verified: true,
  },
  {
    id: "sz-2",
    name: "Pink Police & Women Assistance Booth",
    description: "Designated Rapid Response Safety Kiosk",
    latitude: 23.5185,
    longitude: 87.3082,
    address: "Gandhi More Crossing, Durgapur",
    phone: "112 / 100",
    openStatus: "Open 24x7",
    verified: true,
  },
  {
    id: "sz-3",
    name: "Metro Transit Safe Station Hub",
    description: "CCTV surveillance & security assistance personnel",
    latitude: 23.5271,
    longitude: 87.3225,
    address: "City Center Metro Concourse, Durgapur",
    phone: "0343-2549999",
    openStatus: "Open 24x7",
    verified: true,
  },
  {
    id: "sz-4",
    name: "Red Cross Emergency Helpdesk",
    description: "First-aid, emergency refuge & guardian contact desk",
    latitude: 23.5152,
    longitude: 87.3045,
    address: "Red Cross Building, Near Medical College",
    phone: "0343-2521100",
    openStatus: "Emergency",
    verified: true,
  },
];

export interface MemoryNotification {
  id: string;
  userId: string;
  type: string;
  title?: string;
  message?: string;
  payload?: {
    title?: string;
    message?: string;
    eventId?: string;
    priority?: "low" | "normal" | "high" | "critical";
    data?: any;
  };
  readAt?: string | null;
  createdAt: string;
}

export interface MemoryDeviceToken {
  id: string;
  userId: string;
  platform: "android" | "ios" | "web";
  token: string;
  createdAt: string;
}

export interface StoredEmergencyEvent {
  id: string;
  userId: string;
  type: "sos" | "detected-fall" | "inactivity" | "location-jump" | "missed-checkin" | "duress";
  status: "active" | "resolved" | "false-alarm";
  isSilent: boolean;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
    accuracy?: number;
    speed?: number;
  } | null;
  details?: {
    contactsNotified?: Array<{ name: string; phone: string; tier: number; status: string; time: string }>;
    acknowledgedBy?: Array<{ name: string; time: string; channel: string }>;
    audioUrl?: string;
    report?: string;
    notes?: string;
    locationTrail?: Array<{ latitude: number; longitude: number; time: string; address?: string }>;
  } | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface MemoryContactAlert {
  id: string;
  eventId: string;
  contactId: string;
  tier: number;
  channel: "sms" | "call" | "push";
  status: "pending" | "sent" | "delivered" | "failed" | "acknowledged";
  sentAt: string;
  deliveredAt?: string | null;
  acknowledgedAt?: string | null;
  error?: string | null;
  retryCount: number;
  respondTokenHash?: string | null;
}

export interface MemoryContactResponse {
  id: string;
  alertId: string;
  eventId: string;
  contactName: string;
  statusText: string;
  createdAt: string;
}

export interface MemoryCheckIn {
  id: string;
  userId: string;
  startedAt: string;
  dueAt: string;
  status: "active" | "confirmed-safe" | "missed" | "cancelled";
  trustedContactId?: string | null;
  activityName?: string | null;
  durationMinutes: number;
  pingCount: number;
  lastPingAt?: string | null;
  confirmedAt?: string | null;
  cancelledAt?: string | null;
  missedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __memoryNotifications: Map<string, MemoryNotification[]> | undefined;
  // eslint-disable-next-line no-var
  var __memoryDeviceTokens: Map<string, MemoryDeviceToken[]> | undefined;
  // eslint-disable-next-line no-var
  var __memoryRichEmergencyEvents: Map<string, StoredEmergencyEvent[]> | undefined;
  // eslint-disable-next-line no-var
  var __memoryContactAlerts: Map<string, MemoryContactAlert> | undefined;
  // eslint-disable-next-line no-var
  var __memoryContactResponses: Map<string, MemoryContactResponse[]> | undefined;
  // eslint-disable-next-line no-var
  var __memoryCheckIns: Map<string, MemoryCheckIn[]> | undefined;
  // eslint-disable-next-line no-var
  var __memoryAudioChunks: Map<string, MemoryAudioChunk[]> | undefined;
  // eslint-disable-next-line no-var
  var __memoryMedicalTokens: Map<string, MemoryMedicalToken> | undefined;
}

export const memoryNotifications = global.__memoryNotifications || new Map<string, MemoryNotification[]>();
export const memoryDeviceTokens = global.__memoryDeviceTokens || new Map<string, MemoryDeviceToken[]>();
export const memoryRichEmergencyEvents = global.__memoryRichEmergencyEvents || new Map<string, StoredEmergencyEvent[]>();
export const memoryContactAlerts = global.__memoryContactAlerts || new Map<string, MemoryContactAlert>();
export const memoryContactResponses = global.__memoryContactResponses || new Map<string, MemoryContactResponse[]>();
export const memoryCheckIns = global.__memoryCheckIns || new Map<string, MemoryCheckIn[]>();
export const memoryAudioChunks = global.__memoryAudioChunks || new Map<string, MemoryAudioChunk[]>();
export const memoryMedicalTokens = global.__memoryMedicalTokens || new Map<string, MemoryMedicalToken>();

if (process.env.NODE_ENV !== "production") {
  global.__memoryNotifications = memoryNotifications;
  global.__memoryDeviceTokens = memoryDeviceTokens;
  global.__memoryRichEmergencyEvents = memoryRichEmergencyEvents;
  global.__memoryContactAlerts = memoryContactAlerts;
  global.__memoryContactResponses = memoryContactResponses;
  global.__memoryCheckIns = memoryCheckIns;
  global.__memoryAudioChunks = memoryAudioChunks;
  global.__memoryMedicalTokens = memoryMedicalTokens;
}

// Seed mock notifications and initial emergency history for demo users
export function getUserMemoryNotifications(userId: string): MemoryNotification[] {
  if (!memoryNotifications.has(userId)) {
    memoryNotifications.set(userId, [
      {
        id: "notif-1",
        userId,
        type: "emergency_alert",
        title: "Safety System Ready",
        message: "SaathSure Protection Shell is active with background GPS protection.",
        payload: {
          title: "Safety System Ready",
          message: "SaathSure Protection Shell is active with background GPS protection.",
          priority: "normal",
        },
        readAt: null,
        createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
      },
      {
        id: "notif-2",
        userId,
        type: "checkin_reminder",
        title: "Check-in Reminder",
        message: "Scheduled evening commute check-in scheduled for 8:00 PM.",
        payload: {
          title: "Check-in Reminder",
          message: "Scheduled evening commute check-in scheduled for 8:00 PM.",
          priority: "low",
        },
        readAt: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
        createdAt: new Date(Date.now() - 1000 * 60 * 75).toISOString(),
      },
    ]);
  }
  return memoryNotifications.get(userId)!;
}

export function getUserMemoryEmergencyEvents(userId: string): StoredEmergencyEvent[] {
  if (!memoryRichEmergencyEvents.has(userId)) {
    memoryRichEmergencyEvents.set(userId, [
      {
        id: "evt-hist-1",
        userId,
        type: "sos",
        status: "resolved",
        isSilent: false,
        location: {
          latitude: 23.5204,
          longitude: 87.3119,
          address: "Bani Pur Main Crossing, Durgapur, West Bengal",
          accuracy: 4.5,
          speed: 0,
        },
        details: {
          contactsNotified: [
            { name: "Mom", phone: "+91 98765 43210", tier: 1, status: "Delivered & Called", time: "18:40" },
            { name: "Dad", phone: "+91 87654 32109", tier: 1, status: "Delivered SMS", time: "18:40" },
            { name: "Riya", phone: "+91 76543 21098", tier: 2, status: "Delivered WhatsApp", time: "18:41" },
          ],
          acknowledgedBy: [
            { name: "Mom", time: "18:42", channel: "Direct Call" },
            { name: "Riya", time: "18:43", channel: "Live Link Opened" },
          ],
          audioUrl: "https://saathsure.app/vault/recordings/sample-ambient.mp3",
          report: "Emergency SOS triggered via 3-second hold. Safe word confirmed and resolved after family reached destination.",
          locationTrail: [
            { latitude: 23.5204, longitude: 87.3119, time: "18:40", address: "Bani Pur Main Crossing" },
            { latitude: 23.5218, longitude: 87.3135, time: "18:45", address: "Near Durga Mandir" },
            { latitude: 23.5235, longitude: 87.3155, time: "18:50", address: "Commercial Plaza (Safe Zone)" },
          ],
        },
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
        resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2 + 1000 * 60 * 25).toISOString(),
      },
      {
        id: "evt-hist-2",
        type: "detected-fall",
        userId,
        status: "false-alarm",
        isSilent: false,
        location: {
          latitude: 23.5271,
          longitude: 87.3225,
          address: "City Center Metro Concourse, Durgapur",
          accuracy: 5.2,
        },
        details: {
          contactsNotified: [
            { name: "Mom", phone: "+91 98765 43210", tier: 1, status: "Pending Alert", time: "14:15" },
          ],
          acknowledgedBy: [
            { name: "Self", time: "14:15", channel: "Cancelled within 10s Grace Period" },
          ],
          report: "High-impact fall pattern detected by accelerometer while jogging. Dismissed by user during grace countdown.",
        },
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
        resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5 + 1000 * 15).toISOString(),
      },
      {
        id: "evt-hist-3",
        type: "missed-checkin",
        userId,
        status: "resolved",
        isSilent: false,
        location: {
          latitude: 23.5185,
          longitude: 87.3082,
          address: "Gandhi More Crossing, Durgapur",
          accuracy: 6.0,
        },
        details: {
          contactsNotified: [
            { name: "Dad", phone: "+91 87654 32109", tier: 1, status: "Checkin Alert SMS", time: "21:05" },
          ],
          acknowledgedBy: [
            { name: "Dad", time: "21:08", channel: "Inbound Call" },
          ],
          report: "Commute check-in window passed by 10 minutes. Guardian alerted with live tracking location.",
        },
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 9).toISOString(),
        resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 9 + 1000 * 60 * 20).toISOString(),
      },
      {
        id: "evt-hist-4",
        type: "duress",
        userId,
        status: "resolved",
        isSilent: true, // SILENT DURESS EVENT
        location: {
          latitude: 23.5152,
          longitude: 87.3045,
          address: "Red Cross Road, Durgapur",
          accuracy: 3.8,
        },
        details: {
          contactsNotified: [
            { name: "Mom", phone: "+91 98765 43210", tier: 1, status: "Silent Coercion Dispatch", time: "23:10" },
            { name: "Dad", phone: "+91 87654 32109", tier: 1, status: "Silent Police Alert", time: "23:10" },
          ],
          acknowledgedBy: [
            { name: "Pink Police", time: "23:15", channel: "Patrol Dispatched" },
          ],
          report: "Duress PIN (coercion code) entered. Silent alarm triggered without screen/sound cues.",
          locationTrail: [
            { latitude: 23.5152, longitude: 87.3045, time: "23:10", address: "Red Cross Road" },
            { latitude: 23.5185, longitude: 87.3082, time: "23:18", address: "Gandhi More Crossing" },
          ],
        },
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 12).toISOString(),
        resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 12 + 1000 * 60 * 45).toISOString(),
      },
    ]);
  }
  return memoryRichEmergencyEvents.get(userId)!;
}

export function getUserMemoryCheckIns(userId: string): MemoryCheckIn[] {
  if (!memoryCheckIns.has(userId)) {
    memoryCheckIns.set(userId, [
      {
        id: "chk-demo-1",
        userId,
        startedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
        dueAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
        status: "confirmed-safe",
        durationMinutes: 30,
        activityName: "Evening jog in Bani Pur park",
        trustedContactId: "c-1-" + userId,
        pingCount: 0,
        confirmedAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
        updatedAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
      },
      {
        id: "chk-demo-2",
        userId,
        startedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
        dueAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3 + 1000 * 60 * 60).toISOString(),
        status: "confirmed-safe",
        durationMinutes: 60,
        activityName: "Late cab commute from City Center",
        trustedContactId: "c-2-" + userId,
        pingCount: 1,
        lastPingAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3 + 1000 * 60 * 45).toISOString(),
        confirmedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3 + 1000 * 60 * 50).toISOString(),
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3 + 1000 * 60 * 50).toISOString(),
      },
      {
        id: "chk-demo-3",
        userId,
        startedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString(),
        dueAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7 + 1000 * 60 * 15).toISOString(),
        status: "cancelled",
        durationMinutes: 15,
        activityName: "Walk to grocery store",
        pingCount: 0,
        cancelledAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7 + 1000 * 60 * 8).toISOString(),
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString(),
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7 + 1000 * 60 * 8).toISOString(),
      },
    ]);
  }
  return memoryCheckIns.get(userId)!;
}

export interface MemoryCommunityReport {
  id: string;
  category: "verbal_harassment" | "stalking_following" | "physical_threat" | "poor_lighting" | "suspicious_group" | "isolated_area";
  approxLatitude: number;
  approxLongitude: number;
  timeOfDay: "morning" | "afternoon" | "evening" | "night";
  deviceIdHash: string;
  flaggedAbuse: boolean;
  abuseReportCount: number;
  moderated: boolean;
  createdAt: string;
  publishedAt: string;
}

export const memoryCommunityReports: MemoryCommunityReport[] = [
  {
    id: "rep-1",
    category: "poor_lighting",
    approxLatitude: 23.524,
    approxLongitude: 87.316,
    timeOfDay: "night",
    deviceIdHash: "dev-hash-a1",
    flaggedAbuse: false,
    abuseReportCount: 0,
    moderated: false,
    createdAt: new Date(Date.now() - 3600000 * 24 * 3).toISOString(),
    publishedAt: new Date(Date.now() - 3600000 * 24 * 3 + 1800000).toISOString(),
  },
  {
    id: "rep-2",
    category: "suspicious_group",
    approxLatitude: 23.524,
    approxLongitude: 87.316,
    timeOfDay: "night",
    deviceIdHash: "dev-hash-a2",
    flaggedAbuse: false,
    abuseReportCount: 0,
    moderated: false,
    createdAt: new Date(Date.now() - 3600000 * 24 * 2).toISOString(),
    publishedAt: new Date(Date.now() - 3600000 * 24 * 2 + 1800000).toISOString(),
  },
  {
    id: "rep-3",
    category: "verbal_harassment",
    approxLatitude: 23.524,
    approxLongitude: 87.316,
    timeOfDay: "evening",
    deviceIdHash: "dev-hash-a3",
    flaggedAbuse: false,
    abuseReportCount: 0,
    moderated: false,
    createdAt: new Date(Date.now() - 3600000 * 24 * 1).toISOString(),
    publishedAt: new Date(Date.now() - 3600000 * 24 * 1 + 1800000).toISOString(),
  },
  {
    id: "rep-4",
    category: "isolated_area",
    approxLatitude: 23.518,
    approxLongitude: 87.308,
    timeOfDay: "evening",
    deviceIdHash: "dev-hash-b1",
    flaggedAbuse: false,
    abuseReportCount: 0,
    moderated: false,
    createdAt: new Date(Date.now() - 3600000 * 24 * 5).toISOString(),
    publishedAt: new Date(Date.now() - 3600000 * 24 * 5 + 1800000).toISOString(),
  },
  {
    id: "rep-5",
    category: "poor_lighting",
    approxLatitude: 23.518,
    approxLongitude: 87.308,
    timeOfDay: "night",
    deviceIdHash: "dev-hash-b2",
    flaggedAbuse: false,
    abuseReportCount: 0,
    moderated: false,
    createdAt: new Date(Date.now() - 3600000 * 24 * 4).toISOString(),
    publishedAt: new Date(Date.now() - 3600000 * 24 * 4 + 1800000).toISOString(),
  },
  {
    id: "rep-6",
    category: "stalking_following",
    approxLatitude: 23.518,
    approxLongitude: 87.308,
    timeOfDay: "night",
    deviceIdHash: "dev-hash-b3",
    flaggedAbuse: false,
    abuseReportCount: 0,
    moderated: false,
    createdAt: new Date(Date.now() - 3600000 * 24 * 2).toISOString(),
    publishedAt: new Date(Date.now() - 3600000 * 24 * 2 + 1800000).toISOString(),
  },
  {
    id: "rep-7",
    category: "verbal_harassment",
    approxLatitude: 23.518,
    approxLongitude: 87.308,
    timeOfDay: "night",
    deviceIdHash: "dev-hash-b4",
    flaggedAbuse: false,
    abuseReportCount: 0,
    moderated: false,
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    publishedAt: new Date(Date.now() - 3600000 * 11).toISOString(),
  },
  {
    id: "rep-isolated-1",
    category: "poor_lighting",
    approxLatitude: 23.529,
    approxLongitude: 87.322,
    timeOfDay: "night",
    deviceIdHash: "dev-hash-c1",
    flaggedAbuse: false,
    abuseReportCount: 0,
    moderated: false,
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    publishedAt: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
];

declare global {
  // eslint-disable-next-line no-var
  var __memoryCommunityReports: MemoryCommunityReport[] | undefined;
}

if (!global.__memoryCommunityReports) {
  global.__memoryCommunityReports = memoryCommunityReports;
}

export interface EvidenceAccessAuditLog {
  id: string;
  userId: string;
  eventId?: string;
  resourceType: "audio_chunk" | "incident_report" | "medical_id" | "location_breadcrumbs";
  resourceId: string;
  accessedBy: string;
  accessorRole: "owner" | "tier1_contact" | "tier2_contact" | "doctor_qr" | "investigator";
  ipAddress?: string;
  userAgent?: string;
  action: "stream_audio" | "download_report" | "view_medical" | "live_track";
  timestamp: string;
}

export const memoryAuditLogs = new Map<string, EvidenceAccessAuditLog[]>();

declare global {
  // eslint-disable-next-line no-var
  var __memoryAuditLogs: Map<string, EvidenceAccessAuditLog[]> | undefined;
}

if (!global.__memoryAuditLogs) {
  global.__memoryAuditLogs = memoryAuditLogs;
}

export function getUserAuditLogs(userId: string): EvidenceAccessAuditLog[] {
  const store = global.__memoryAuditLogs || memoryAuditLogs;
  if (!store.has(userId)) {
    store.set(userId, [
      {
        id: "aud-1",
        userId,
        resourceType: "audio_chunk",
        resourceId: "chunk-0-evt-demo",
        accessedBy: "Mom (Primary Contact)",
        accessorRole: "tier1_contact",
        action: "stream_audio",
        ipAddress: "152.58.14.92 (Jio, Durgapur)",
        userAgent: "Mobile Safari (iOS 17.4)",
        timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
      {
        id: "aud-2",
        userId,
        resourceType: "incident_report",
        resourceId: "report-evt-demo-pdf",
        accessedBy: "Disha Sharma (You)",
        accessorRole: "owner",
        action: "download_report",
        ipAddress: "103.21.124.18 (ACT, Kolkata)",
        userAgent: "SaathSure Native App (Android 14)",
        timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
      },
      {
        id: "aud-3",
        userId,
        resourceType: "medical_id",
        resourceId: "medical-qr-token-9f82",
        accessedBy: "Emergency Paramedic / Responder",
        accessorRole: "doctor_qr",
        action: "view_medical",
        ipAddress: "49.37.192.11 (Airtel, Durgapur)",
        userAgent: "Chrome Mobile 123.0",
        timestamp: new Date(Date.now() - 3600000 * 24).toISOString(),
      },
    ]);
  }
  return store.get(userId)!;
}

export function logEvidenceAccess(log: Omit<EvidenceAccessAuditLog, "id" | "timestamp">) {
  const store = global.__memoryAuditLogs || memoryAuditLogs;
  const list = store.get(log.userId) || [];
  const entry: EvidenceAccessAuditLog = {
    id: "aud-" + Date.now() + "-" + Math.random().toString(36).substring(7),
    ...log,
    timestamp: new Date().toISOString(),
  };
  list.unshift(entry);
  store.set(log.userId, list);
  return entry;
}



