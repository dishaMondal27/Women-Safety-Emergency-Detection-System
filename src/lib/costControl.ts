/**
 * Cost Controls & Daily Caps for SaathSure
 * 
 * Rules:
 * - Real SOS alerts, duress events, and missed check-in escalations MUST NEVER BE BLOCKED.
 * - Per-user daily caps on non-critical events:
 *     - Test alerts: 3 per day
 *     - Low battery notifications: 2 per day
 *     - Soft alerts (e.g. routine check-in reminders): 5 per day
 * - Global Twilio spend cap tracking with automatic owner alerting.
 */

import { Sentry } from "./monitoring";

export interface UserDailyUsage {
  testAlerts: number;
  lowBatteryAlerts: number;
  softAlerts: number;
  resetDate: string; // YYYY-MM-DD
}

const userDailyUsageMap = new Map<string, UserDailyUsage>();

// Global Twilio spend tracker (in USD)
let globalTwilioSpendTodayUsd = 0.0;
let globalTwilioSpendDate = new Date().toISOString().split("T")[0];
const GLOBAL_TWILIO_DAILY_SPEND_ALERT_LIMIT_USD = 25.0; // Alert owner if daily spend exceeds $25
let hasAlertedOwnerForSpendToday = false;

function getTodayString(): string {
  return new Date().toISOString().split("T")[0];
}

function getUserUsage(userId: string): UserDailyUsage {
  const today = getTodayString();
  const existing = userDailyUsageMap.get(userId);
  if (!existing || existing.resetDate !== today) {
    const fresh: UserDailyUsage = {
      testAlerts: 0,
      lowBatteryAlerts: 0,
      softAlerts: 0,
      resetDate: today,
    };
    userDailyUsageMap.set(userId, fresh);
    return fresh;
  }
  return existing;
}

export type AlertCostCategory =
  | "real_sos" // NEVER capped
  | "duress" // NEVER capped
  | "missed_checkin" // NEVER capped
  | "test_alert" // Max 3 / day
  | "low_battery" // Max 2 / day
  | "soft_alert"; // Max 5 / day

export function checkAndRecordAlertCap(
  userId: string,
  category: AlertCostCategory,
  estimatedCostUsd = 0.05
): { allowed: boolean; reason?: string; currentCount?: number; limit?: number } {
  // CRITICAL SAFETY RULE: Never block real SOS, duress, or missed check-in!
  if (category === "real_sos" || category === "duress" || category === "missed_checkin") {
    recordTwilioSpend(estimatedCostUsd);
    return { allowed: true };
  }

  const usage = getUserUsage(userId);

  if (category === "test_alert") {
    const LIMIT = 3;
    if (usage.testAlerts >= LIMIT) {
      return {
        allowed: false,
        reason: `Daily test alert limit reached (${LIMIT}/day). Real emergency alerts remain 100% active.`,
        currentCount: usage.testAlerts,
        limit: LIMIT,
      };
    }
    usage.testAlerts++;
    recordTwilioSpend(estimatedCostUsd);
    return { allowed: true, currentCount: usage.testAlerts, limit: LIMIT };
  }

  if (category === "low_battery") {
    const LIMIT = 2;
    if (usage.lowBatteryAlerts >= LIMIT) {
      return {
        allowed: false,
        reason: `Daily low battery alert limit reached (${LIMIT}/day). Real emergency alerts remain 100% active.`,
        currentCount: usage.lowBatteryAlerts,
        limit: LIMIT,
      };
    }
    usage.lowBatteryAlerts++;
    recordTwilioSpend(estimatedCostUsd);
    return { allowed: true, currentCount: usage.lowBatteryAlerts, limit: LIMIT };
  }

  if (category === "soft_alert") {
    const LIMIT = 5;
    if (usage.softAlerts >= LIMIT) {
      return {
        allowed: false,
        reason: `Daily soft alert limit reached (${LIMIT}/day). Real emergency alerts remain 100% active.`,
        currentCount: usage.softAlerts,
        limit: LIMIT,
      };
    }
    usage.softAlerts++;
    recordTwilioSpend(estimatedCostUsd);
    return { allowed: true, currentCount: usage.softAlerts, limit: LIMIT };
  }

  return { allowed: true };
}

export function recordTwilioSpend(costUsd: number) {
  const today = getTodayString();
  if (globalTwilioSpendDate !== today) {
    globalTwilioSpendDate = today;
    globalTwilioSpendTodayUsd = 0.0;
    hasAlertedOwnerForSpendToday = false;
  }

  globalTwilioSpendTodayUsd += costUsd;

  if (
    globalTwilioSpendTodayUsd >= GLOBAL_TWILIO_DAILY_SPEND_ALERT_LIMIT_USD &&
    !hasAlertedOwnerForSpendToday
  ) {
    hasAlertedOwnerForSpendToday = true;
    const msg = `⚠️ Twilio Spend Alert: Global daily spend has reached $${globalTwilioSpendTodayUsd.toFixed(2)} (threshold: $${GLOBAL_TWILIO_DAILY_SPEND_ALERT_LIMIT_USD.toFixed(2)}).`;
    console.warn(`[CostControl] ${msg}`);
    Sentry.captureMessage(msg, "warning", {
      extra: { globalTwilioSpendTodayUsd, limit: GLOBAL_TWILIO_DAILY_SPEND_ALERT_LIMIT_USD },
    });
  }
}

export function getCostMetrics() {
  const today = getTodayString();
  if (globalTwilioSpendDate !== today) {
    globalTwilioSpendDate = today;
    globalTwilioSpendTodayUsd = 0.0;
    hasAlertedOwnerForSpendToday = false;
  }

  return {
    today,
    globalTwilioSpendTodayUsd: parseFloat(globalTwilioSpendTodayUsd.toFixed(3)),
    spendLimitThresholdUsd: GLOBAL_TWILIO_DAILY_SPEND_ALERT_LIMIT_USD,
    isSpendThresholdExceeded: hasAlertedOwnerForSpendToday,
    totalTrackedUsersToday: userDailyUsageMap.size,
  };
}
