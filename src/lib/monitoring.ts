/**
 * Sentry & Monitoring Integration for SaathSure
 * Provides unified error capture, performance telemetry, and event logging
 * across web, API route handlers, and native Capacitor environments.
 */

export interface ErrorReportContext {
  userId?: string;
  action?: string;
  eventId?: string;
  extra?: Record<string, any>;
  tags?: Record<string, string>;
}

// Global in-memory log buffer for admin inspection and Sentry dispatch simulation
export interface SentryCapturedEvent {
  id: string;
  timestamp: string;
  level: "error" | "warning" | "info" | "fatal";
  message: string;
  stack?: string;
  context?: ErrorReportContext;
  environment: string;
  platform: "web" | "api" | "android" | "ios";
}

declare global {
  // eslint-disable-next-line no-var
  var __capturedSentryEvents: SentryCapturedEvent[] | undefined;
}

export const capturedSentryEvents = global.__capturedSentryEvents || [];
if (process.env.NODE_ENV !== "production") {
  global.__capturedSentryEvents = capturedSentryEvents;
}

export const Sentry = {
  /**
   * Initializes Sentry client if DSN is set
   */
  init(options?: { dsn?: string; environment?: string }) {
    const dsn = options?.dsn || process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
    if (dsn) {
      console.log(`[Sentry] Initialized with DSN: ${dsn.slice(0, 10)}... (env: ${options?.environment || "production"})`);
    } else {
      console.log("[Sentry] Initialized in local/demo mode (events stored in memory buffer).");
    }
  },

  /**
   * Captures an exception and records diagnostic context
   */
  captureException(error: any, context?: ErrorReportContext): string {
    const eventId = "sentry-" + Date.now() + "-" + Math.random().toString(36).substring(2, 7);
    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    const isNode = typeof window === "undefined";
    const platform = isNode ? "api" : "web";

    const sentryEvent: SentryCapturedEvent = {
      id: eventId,
      timestamp: new Date().toISOString(),
      level: "error",
      message,
      stack,
      context,
      environment: process.env.NODE_ENV || "development",
      platform,
    };

    capturedSentryEvents.unshift(sentryEvent);
    if (capturedSentryEvents.length > 200) capturedSentryEvents.pop();

    console.error(`[Sentry Error ${eventId}] ${message}`, { context, stack });

    // In production with real DSN, forward to Sentry API
    const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
    if (dsn) {
      // Async fire-and-forget to Sentry ingest
      try {
        fetch(dsn, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sentryEvent),
        }).catch(() => {});
      } catch {}
    }

    return eventId;
  },

  /**
   * Captures a warning or informational message
   */
  captureMessage(message: string, level: "info" | "warning" | "fatal" = "info", context?: ErrorReportContext): string {
    const eventId = "sentry-msg-" + Date.now();
    const sentryEvent: SentryCapturedEvent = {
      id: eventId,
      timestamp: new Date().toISOString(),
      level,
      message,
      context,
      environment: process.env.NODE_ENV || "development",
      platform: typeof window === "undefined" ? "api" : "web",
    };

    capturedSentryEvents.unshift(sentryEvent);
    if (capturedSentryEvents.length > 200) capturedSentryEvents.pop();

    if (level === "fatal") {
      console.error(`[Sentry ${level.toUpperCase()}] ${message}`, context);
    } else {
      console.warn(`[Sentry ${level.toUpperCase()}] ${message}`, context);
    }

    return eventId;
  },

  /**
   * Set user context
   */
  setUser(user: { id: string; email?: string } | null) {
    if (typeof window !== "undefined") {
      (window as any).__sentryUser = user;
    }
  },
};
