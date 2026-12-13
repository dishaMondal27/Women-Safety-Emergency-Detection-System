import crypto from "crypto";
import { prisma } from "./prisma";
import {
  getUserMemoryContacts,
  memoryContactAlerts,
  MemoryContactAlert,
  memoryShareLinks,
} from "./store";
import { notifyUser } from "./notifications";
import { recordFailedAlertJob } from "./failedJobs";
import { checkAndRecordAlertCap } from "./costControl";
import { Sentry } from "./monitoring";

// Twilio server-only credentials
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER;
const APP_BASE_URL = process.env.CAP_SERVER_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

// Upstash QStash credentials
const QSTASH_TOKEN = process.env.QSTASH_TOKEN;
const QSTASH_CURRENT_SIGNING_KEY = process.env.QSTASH_CURRENT_SIGNING_KEY;
const QSTASH_NEXT_SIGNING_KEY = process.env.QSTASH_NEXT_SIGNING_KEY;

export interface TriggerAlertParams {
  eventId: string;
  userId: string;
  userName: string;
  tier: number; // 1, 2, or 3
  shareUrl: string;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
}

/**
 * Creates or retrieves a live location share link for the emergency
 */
export async function createEmergencyShareLink(userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  const linkId = "share-" + Date.now();
  const shareUrl = `${APP_BASE_URL}/share/${rawToken}`;

  try {
    await prisma.shareLink.create({
      data: {
        id: linkId,
        userId,
        tokenHash,
        expiresAt,
        revoked: false,
      },
    });
  } catch {
    memoryShareLinks.set(tokenHash, {
      id: linkId,
      userId,
      tokenHash,
      expiresAt,
      revoked: false,
      createdAt: new Date(),
    });
  }

  return shareUrl;
}

/**
 * Verify Twilio Webhook X-Twilio-Signature
 */
export function verifyTwilioSignature(
  url: string,
  params: Record<string, string>,
  expectedSignature: string
): boolean {
  if (!TWILIO_AUTH_TOKEN) {
    // Only allow unsigned webhook testing in non-production when Twilio is unconfigured
    return process.env.NODE_ENV !== "production";
  }
  if (!expectedSignature) return false;
  try {
    const data = Object.keys(params)
      .sort()
      .reduce((acc, key) => acc + key + params[key], url);

    const hmac = crypto
      .createHmac("sha1", TWILIO_AUTH_TOKEN)
      .update(Buffer.from(data, "utf-8"))
      .digest("base64");

    return hmac === expectedSignature;
  } catch (e) {
    return false;
  }
}

/**
 * Schedules escalation delayed callback via Upstash QStash
 * Does not use setTimeout!
 */
export async function scheduleQStashEscalation(
  eventId: string,
  nextTier: number,
  delaySeconds: number
): Promise<boolean> {
  if (!QSTASH_TOKEN) {
    console.log(`[QStash] (Dev simulation) Scheduled Tier ${nextTier} escalation in ${delaySeconds}s for event ${eventId}`);
    return false;
  }

  try {
    const destinationUrl = `${APP_BASE_URL}/api/sos/escalate`;
    const res = await fetch(`https://qstash.upstash.io/v2/publish/${destinationUrl}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${QSTASH_TOKEN}`,
        "Content-Type": "application/json",
        "Upstash-Delay": `${delaySeconds}s`,
      },
      body: JSON.stringify({
        eventId,
        tier: nextTier,
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn("[QStash] Scheduling error:", err);
    return false;
  }
}

export async function scheduleQStashCheckInCallback(
  checkInId: string,
  delaySeconds: number
): Promise<boolean> {
  if (!QSTASH_TOKEN) {
    console.log(`[QStash] (Dev simulation) Scheduled Check-in callback in ${delaySeconds}s for checkin ${checkInId}`);
    return false;
  }

  try {
    const destinationUrl = `${APP_BASE_URL}/api/checkin/callback`;
    const res = await fetch(`https://qstash.upstash.io/v2/publish/${destinationUrl}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${QSTASH_TOKEN}`,
        "Content-Type": "application/json",
        "Upstash-Delay": `${Math.max(1, Math.round(delaySeconds))}s`,
      },
      body: JSON.stringify({
        checkInId,
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn("[QStash] Checkin scheduling error:", err);
    return false;
  }
}

/**
 * Dispatches the full Step 10 alerting pipeline for missed check-in:
 * Creates emergency event, auto-creates live share link, alerts Tier-1 contacts concurrently
 * across SMS, Call, and Push, and schedules escalation.
 */
export async function triggerMissedCheckInAlerts(
  checkInId: string,
  userId: string,
  activityName?: string | null
): Promise<{ eventId: string; shareUrl: string }> {
  const eventId = "evt-missed-" + Date.now();
  let userName = "SaathSure User";
  let latestLoc: { latitude: number; longitude: number; address?: string } = {
    latitude: 23.5204,
    longitude: 87.3119,
    address: "Missed Check-In Alert: GPS tracking initiated",
  };
  try {
    const [u, lastPing] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
      prisma.locationPing.findFirst({
        where: { userId },
        orderBy: { timestamp: "desc" },
      }),
    ]);
    if (u?.name) userName = u.name;
    if (lastPing) {
      latestLoc = {
        latitude: lastPing.latitude,
        longitude: lastPing.longitude,
        address: "Missed Check-In Alert: Last known GPS coordinates",
      };
    }
  } catch {}
  const now = new Date();

  console.log(`[CheckIn Missed] Triggering Emergency Alert pipeline for missed check-in ${checkInId}`);

  // Create EmergencyEvent record
  try {
    await prisma.emergencyEvent.create({
      data: {
        id: eventId,
        userId,
        type: "missed-checkin",
        status: "active",
        isSilent: false,
        location: latestLoc,
        details: {
          checkInId,
          activityName: activityName || "Scheduled Safety Check-In",
          note: "User failed to confirm safe status by dueAt deadline.",
        },
        createdAt: now,
      },
    });
  } catch (err) {
    console.warn("[CheckIn Missed] EmergencyEvent DB create fallback", err);
  }

  // Auto-create live location share link
  const shareUrl = await createEmergencyShareLink(userId);

  // In-app & Push notify user
  await notifyUser(userId, "emergency_alert", {
    title: "⚠️ Safety Check-In Missed",
    message: "Check-in time expired without confirmation. Emergency circle has been alerted.",
    eventId,
    priority: "critical",
    data: { checkInId, shareUrl },
  });

  // Alert Tier-1 contacts immediately across SMS, Twilio call & Push
  await alertTierContacts({
    eventId,
    userId,
    userName,
    tier: 1,
    shareUrl,
    location: {
      latitude: latestLoc.latitude,
      longitude: latestLoc.longitude,
      address: "Safety Check-In Missed: " + (activityName || "Activity overdue"),
    },
  });

  // Schedule escalation in 120s
  await scheduleQStashEscalation(eventId, 2, 120);

  return { eventId, shareUrl };
}

/**
 * Send SMS through Twilio with name, live-location link and instructions:
 * 'Call 112 and share this link. Tap the link to respond.'
 */
async function sendTwilioSms(
  to: string,
  userName: string,
  shareUrl: string,
  alertId?: string
): Promise<{ success: boolean; sid?: string; error?: string }> {
  const messageBody = `🚨 EMERGENCY ALERT: ${userName} needs help! Live GPS Location: ${shareUrl}\nInstruction: Call 112 and share this link. Tap the link to respond.`;

  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_PHONE_NUMBER) {
    console.log(`[Twilio:SMS Simulation] To: ${to} | Body: ${messageBody}`);
    return { success: true, sid: "SM_mock_" + Date.now() };
  }

  try {
    const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64");
    const statusCallback = alertId
      ? `${APP_BASE_URL}/api/webhooks/twilio?alertId=${encodeURIComponent(alertId)}`
      : `${APP_BASE_URL}/api/webhooks/twilio`;
    const formData = new URLSearchParams();
    formData.append("To", to);
    formData.append("From", TWILIO_PHONE_NUMBER);
    formData.append("Body", messageBody);
    formData.append("StatusCallback", statusCallback);

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json.message || "Twilio SMS failed" };
    }
    return { success: true, sid: json.sid };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

/**
 * Send automated Twilio Voice Call with text-to-speech:
 * '[Name] has triggered an SOS on SaathSure. Check your SMS for her live location.'
 */
async function sendTwilioCall(
  to: string,
  userName: string,
  alertId?: string
): Promise<{ success: boolean; sid?: string; error?: string }> {
  const twiml = `<Response><Say voice="alice" language="en-IN">${userName} has triggered an SOS on SaathSure. Check your SMS for her live location. Repeating: ${userName} has triggered an emergency alert.</Say></Response>`;

  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_PHONE_NUMBER) {
    console.log(`[Twilio:Voice Simulation] To: ${to} | Voice Message: "${userName} has triggered an SOS on SaathSure..."`);
    return { success: true, sid: "CA_mock_" + Date.now() };
  }

  try {
    const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64");
    const statusCallback = alertId
      ? `${APP_BASE_URL}/api/webhooks/twilio?alertId=${encodeURIComponent(alertId)}`
      : `${APP_BASE_URL}/api/webhooks/twilio`;
    const formData = new URLSearchParams();
    formData.append("To", to);
    formData.append("From", TWILIO_PHONE_NUMBER);
    formData.append("Twiml", twiml);
    formData.append("StatusCallback", statusCallback);

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Calls.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json.message || "Twilio Call failed" };
    }
    return { success: true, sid: json.sid };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

/**
 * Alert all contacts for a specific tier concurrently across ALL channels (SMS, Call, Push)
 * Generates unique respond token per contact alert (hashed at rest) for /respond/[token]
 */
export async function alertTierContacts(params: TriggerAlertParams) {
  const { eventId, userId, userName, tier, shareUrl, location } = params;

  // Retrieve contacts for this tier
  let contacts: Array<{ id: string; name: string; phone: string; priorityTier: number }> = [];
  try {
    contacts = await prisma.emergencyContact.findMany({
      where: { userId, priorityTier: tier },
    });
  } catch {
    const all = getUserMemoryContacts(userId);
    contacts = all.filter((c) => c.priorityTier === tier);
  }

  if (contacts.length === 0) {
    console.log(`[AlertEngine] No contacts configured for Tier ${tier}`);
    return;
  }

  console.log(`[AlertEngine] Broadcasting to ${contacts.length} Tier-${tier} contacts simultaneously across SMS, Call, and Push`);

  let anyChannelSucceeded = false;

  for (const contact of contacts) {
    // Generate unique responder token per ContactAlert (32-byte hex, hashed at rest)
    const rawRespondToken = crypto.randomBytes(24).toString("hex");
    const respondTokenHash = crypto.createHash("sha256").update(rawRespondToken).digest("hex");
    const respondUrl = `${APP_BASE_URL}/respond/${rawRespondToken}`;

    // 1. Channel: SMS (with her name, needs help, live link, and instruction line)
    const smsOk = await dispatchAlertChannel({
      eventId,
      contactId: contact.id,
      tier,
      channel: "sms",
      respondTokenHash,
      dispatchFn: (alertId) => sendTwilioSms(contact.phone, userName, respondUrl, alertId),
    });
    if (smsOk) anyChannelSucceeded = true;

    // 2. Channel: Voice Call
    const callOk = await dispatchAlertChannel({
      eventId,
      contactId: contact.id,
      tier,
      channel: "call",
      respondTokenHash,
      dispatchFn: (alertId) => sendTwilioCall(contact.phone, userName, alertId),
    });
    if (callOk) anyChannelSucceeded = true;

    // 3. Channel: Push Notification
    const pushOk = await dispatchAlertChannel({
      eventId,
      contactId: contact.id,
      tier,
      channel: "push",
      respondTokenHash,
      dispatchFn: async () => {
        await notifyUser(userId, "emergency_alert", {
          title: `🚨 SOS from ${userName}`,
          message: `Live Location: ${respondUrl}. Call 112 and tap link to respond.`,
          eventId,
          priority: "critical",
          data: { respondUrl, location },
        });
        return { success: true };
      },
    });
    if (pushOk) anyChannelSucceeded = true;
  }

  // Fallback: If EVERY Tier-1 alert channel fails, immediately alert Tier-2 and alert the user
  if (tier === 1 && !anyChannelSucceeded && contacts.length > 0) {
    console.warn(`[AlertEngine] ALL Tier-1 channels failed for event ${eventId}! Triggering immediate Tier-2 escalation.`);
    Sentry.captureMessage(`ALL Tier-1 alert channels failed for event ${eventId}. Immediately escalating to Tier-2.`, "fatal");

    await notifyUser(userId, "emergency_alert", {
      title: "⚠️ Alert may not have reached your contacts. Call 112.",
      message: "Network delivery to your primary contacts failed. Escalating to backup contacts. Please dial 112 right now.",
      eventId,
      priority: "critical",
      data: { immediate112: true, tier1Failed: true },
    });

    // Immediately alert Tier-2
    await alertTierContacts({
      eventId,
      userId,
      userName,
      tier: 2,
      shareUrl,
      location,
    });
  }
}

/**
 * Dispatches an alert through a specific channel with idempotency guarantee
 */
async function dispatchAlertChannel({
  eventId,
  contactId,
  tier,
  channel,
  respondTokenHash,
  dispatchFn,
}: {
  eventId: string;
  contactId: string;
  tier: number;
  channel: "sms" | "call" | "push";
  respondTokenHash?: string;
  dispatchFn: (alertId: string) => Promise<{ success: boolean; error?: string; sid?: string }>;
}) {
  const alertKey = `${eventId}:${contactId}:${tier}:${channel}`;

  // Check unique constraint in DB or memory
  try {
    const existing = await prisma.contactAlert.findUnique({
      where: {
        eventId_contactId_tier_channel: {
          eventId,
          contactId,
          tier,
          channel,
        },
      },
    });
    if (existing) {
      console.log(`[AlertEngine] Idempotency: Alert ${alertKey} already exists. Skipping.`);
      return existing.status !== "failed";
    }

    const initial = await prisma.contactAlert.create({
      data: {
        id: "ca-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
        eventId,
        contactId,
        tier,
        channel,
        status: "sent",
        respondTokenHash,
      },
    });

    // Execute dispatch
    const result = await dispatchFn(initial.id);
    if (!result.success) {
      recordFailedAlertJob({
        eventId,
        contactId,
        contactPhone: "",
        contactName: "",
        tier,
        channel,
        payload: { eventId, tier, channel },
        errorMessage: result.error || "Channel dispatch failed",
      });
      await prisma.contactAlert.update({
        where: { id: initial.id },
        data: { status: "failed", error: result.error, retryCount: { increment: 1 } },
      });
      return false;
    } else {
      await prisma.contactAlert.update({
        where: { id: initial.id },
        data: { status: "delivered", deliveredAt: new Date() },
      });
      return true;
    }
  } catch (err: any) {
    // Memory fallback
    if (memoryContactAlerts.has(alertKey)) {
      return true;
    }
    const memAlert: MemoryContactAlert = {
      id: "ca-" + Date.now(),
      eventId,
      contactId,
      tier,
      channel,
      status: "sent",
      sentAt: new Date().toISOString(),
      retryCount: 0,
      respondTokenHash,
    };
    memoryContactAlerts.set(alertKey, memAlert);

    const result = await dispatchFn(memAlert.id);
    if (!result.success) {
      memAlert.status = "failed";
      memAlert.error = result.error;
      memAlert.retryCount = 1;
      recordFailedAlertJob({
        eventId,
        contactId,
        contactPhone: "",
        contactName: "",
        tier,
        channel,
        payload: { eventId, tier, channel },
        errorMessage: result.error || "Channel dispatch failed",
      });
      return false;
    } else {
      memAlert.status = "delivered";
      memAlert.deliveredAt = new Date().toISOString();
      return true;
    }
  }
}

/**
 * Escalation Engine:
 * - Checks if any contact has acknowledged
 * - If not, escalates to next tier (Tier 1 -> Tier 2 in 2 mins, Tier 3 in 5 mins)
 * - If all tiers exhausted without response, re-calls Tier-1 and alerts user to call 112
 */
export async function checkAndEscalate(eventId: string, currentTier: number) {
  // Check if event is already resolved or acknowledged
  let isAcknowledged = false;
  try {
    const acks = await prisma.contactAlert.count({
      where: { eventId, status: "acknowledged" },
    });
    isAcknowledged = acks > 0;
  } catch {
    for (const a of Array.from(memoryContactAlerts.values())) {
      if (a.eventId === eventId && a.status === "acknowledged") {
        isAcknowledged = true;
        break;
      }
    }
  }

  if (isAcknowledged) {
    console.log(`[Escalation] Event ${eventId} acknowledged. Stopping escalation.`);
    return;
  }

  // Get event details
  let event: any = null;
  try {
    event = await prisma.emergencyEvent.findUnique({
      where: { id: eventId },
      include: { user: true },
    });
  } catch {}

  if (!event || event.status === "resolved" || event.status === "false-alarm" || event.status === "pending_grace") {
    return;
  }

  const userName = event.user?.name || "SaathSure User";
  const shareUrl = await createEmergencyShareLink(event.userId);

  if (currentTier === 1) {
    // Escalate to Tier 2
    console.log(`[Escalation] No Tier-1 acknowledgment within 2 minutes. Escalating to Tier-2.`);
    await alertTierContacts({
      eventId,
      userId: event.userId,
      userName,
      tier: 2,
      shareUrl,
    });
    // Schedule Tier 3 in 3 minutes (total 5 mins from start)
    await scheduleQStashEscalation(eventId, 3, 180);
  } else if (currentTier === 2) {
    // Escalate to Tier 3
    console.log(`[Escalation] No Tier-2 acknowledgment within 5 minutes. Escalating to Tier-3.`);
    await alertTierContacts({
      eventId,
      userId: event.userId,
      userName,
      tier: 3,
      shareUrl,
    });
    // Schedule Final Re-call in 120s
    await scheduleQStashEscalation(eventId, 4, 120);
  } else {
    // All tiers exhausted: Call Tier-1 again and broadcast critical local notice:
    // 'No one has responded yet. Call 112.'
    console.log(`[Escalation] All tiers exhausted without response! Re-calling Tier-1 and advising 112.`);
    await alertTierContacts({
      eventId,
      userId: event.userId,
      userName,
      tier: 1,
      shareUrl,
    });

    await notifyUser(event.userId, "emergency_alert", {
      title: "⚠️ No one has responded yet. Call 112.",
      message: "Your emergency circle contacts haven't acknowledged the alert yet. Please dial 112 immediately.",
      eventId,
      priority: "critical",
      data: { advice: "CALL_112", shareUrl },
    });
  }
}

/**
 * Re-dispatches a failed ContactAlert (used by cron backup sweep).
 */
export async function retryContactAlert(alertId: string): Promise<boolean> {
  const alert = await prisma.contactAlert.findUnique({
    where: { id: alertId },
    include: { event: { include: { user: true } } },
  });
  if (!alert || !alert.event || alert.event.status !== "active") {
    return false;
  }

  const contact = await prisma.emergencyContact.findUnique({
    where: { id: alert.contactId },
  });
  if (!contact) return false;

  const userName = alert.event.user?.name || "SaathSure User";
  const shareUrl = await createEmergencyShareLink(alert.event.userId);
  const now = new Date();

  let result: { success: boolean; error?: string } = { success: false, error: "Unsupported channel" };
  if (alert.channel === "sms") {
    result = await sendTwilioSms(contact.phone, userName, shareUrl, alert.id);
  } else if (alert.channel === "call") {
    result = await sendTwilioCall(contact.phone, userName, alert.id);
  } else if (alert.channel === "push") {
    await notifyUser(alert.event.userId, "emergency_alert", {
      title: `🚨 SOS Retry from ${userName}`,
      message: `Live Location: ${shareUrl}. Call 112 and respond immediately.`,
      eventId: alert.eventId,
      priority: "critical",
      data: { shareUrl },
    });
    result = { success: true };
  }

  await prisma.contactAlert.update({
    where: { id: alert.id },
    data: {
      retryCount: { increment: 1 },
      sentAt: now,
      status: result.success ? "delivered" : "failed",
      deliveredAt: result.success ? now : undefined,
      error: result.success ? null : result.error || "Retry failed",
    },
  });

  return result.success;
}
