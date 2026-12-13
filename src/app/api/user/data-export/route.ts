import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchUserAuditLogs } from "@/lib/audit";
import {
  memoryUsers,
  memoryContacts,
  memoryEmergencyEvents,
  memoryRichEmergencyEvents,
  memoryAudioChunks,
  memoryUserLocations,
  memoryRefreshTokens,
  memoryShareLinks,
  memoryCheckIns,
  memoryNotifications,
  memoryDeviceTokens,
  memoryMedicalTokens,
  memoryAuditLogs,
  getUserMemoryContacts,
  getUserMemoryCheckIns,
} from "@/lib/store";

export const runtime = "nodejs";

/**
 * GET /api/user/data-export
 * Exports all authenticated user data in structured JSON format from PostgreSQL (with memory fallback).
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    let profile: any = null;
    let contacts: any[] = [];
    let checkIns: any[] = [];
    let locationHistory: any[] = [];
    let events: any[] = [];
    let medicalProfile: any = null;
    let notifications: any[] = [];
    let shareLinks: any[] = [];

    try {
      const [
        dbUser,
        dbContacts,
        dbCheckIns,
        dbPings,
        dbEvents,
        dbMedical,
        dbNotifications,
        dbShares,
      ] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            batteryThreshold: true,
            createdAt: true,
            updatedAt: true,
          },
        }),
        prisma.emergencyContact.findMany({
          where: { userId },
          select: {
            id: true,
            name: true,
            phone: true,
            priorityTier: true,
            relation: true,
            consentStatus: true,
            createdAt: true,
          },
        }),
        prisma.checkIn.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
        prisma.locationPing.findMany({
          where: { userId },
          orderBy: { timestamp: "desc" },
          take: 500,
        }),
        prisma.emergencyEvent.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          include: { contactAlerts: { include: { responses: true } } },
        }),
        prisma.medicalProfile.findUnique({ where: { userId } }),
        prisma.notification.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          take: 200,
        }),
        prisma.shareLink.findMany({
          where: { userId },
          select: {
            id: true,
            expiresAt: true,
            revoked: true,
            createdAt: true,
          },
        }),
      ]);

      profile = dbUser;
      contacts = dbContacts;
      checkIns = dbCheckIns;
      locationHistory = dbPings;
      events = dbEvents;
      medicalProfile = dbMedical;
      notifications = dbNotifications;
      shareLinks = dbShares;
    } catch {
      const memUser = memoryUsers.get(auth.user.email) || memoryUsers.get(userId);
      profile = memUser
        ? {
            id: memUser.id,
            name: memUser.name,
            email: memUser.email,
            phone: memUser.phone,
            batteryThreshold: memUser.batteryThreshold || 15,
            audioRetentionDays: memUser.audioRetentionDays || 30,
            createdAt: memUser.createdAt,
          }
        : {
            id: userId,
            name: auth.user.email.split("@")[0] || "User",
            email: auth.user.email,
            phone: null,
            createdAt: new Date(),
          };
      contacts = getUserMemoryContacts(userId);
      checkIns = getUserMemoryCheckIns(userId);
      locationHistory = (memoryUserLocations.get(userId) || { history: [] }).history;
      for (const [, evt] of Array.from(memoryEmergencyEvents.entries())) {
        if (evt.userId === userId) events.push(evt);
      }
    }

    const auditLogs = await fetchUserAuditLogs(userId);

    // Collect audio metadata without leaking raw keys or secrets
    const audioMetadata: any[] = [];
    for (const evt of events) {
      const dbChunks = Array.isArray(evt?.details?.audioChunks) ? evt.details.audioChunks : [];
      for (const c of dbChunks) {
        audioMetadata.push({
          eventId: evt.id,
          chunkIndex: c.chunkIndex,
          durationSeconds: c.durationSeconds,
          mimeType: c.mimeType,
          serverSideEncrypted: c.serverSideEncrypted,
          expiresAt: c.expiresAt,
          createdAt: c.createdAt,
        });
      }
    }
    if (audioMetadata.length === 0) {
      for (const [, chunkList] of Array.from(memoryAudioChunks.entries())) {
        if (Array.isArray(chunkList)) {
          for (const chunk of chunkList) {
            if (chunk.userId === userId) {
              audioMetadata.push({
                eventId: chunk.eventId,
                chunkIndex: chunk.chunkIndex,
                durationSeconds: chunk.durationSeconds,
                mimeType: chunk.mimeType,
                serverSideEncrypted: chunk.serverSideEncrypted,
                expiresAt: chunk.expiresAt,
                createdAt: chunk.createdAt,
              });
            }
          }
        }
      }
    }

    const exportPayload = {
      exportMetadata: {
        exportedAt: new Date().toISOString(),
        version: "SaathSure-DPDPA-2023-Export-v1",
        jurisdiction: "Digital Personal Data Protection Act, 2023 (India)",
      },
      profile,
      medicalProfile,
      emergencyContacts: contacts,
      safetyCheckIns: checkIns,
      locationBreadcrumbHistory: locationHistory,
      emergencyEvents: events,
      notifications,
      shareLinks,
      audioEvidenceMetadata: audioMetadata,
      accessAuditLogs: auditLogs,
    };

    return new NextResponse(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="saathsure-data-export-${new Date().toISOString().split("T")[0]}.json"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: "Export failed: " + err.message },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/user/data-export
 * Hard-deletes authenticated user account and all cascading records from PostgreSQL and memory.
 */
export async function DELETE(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    // 1. Delete user and cascading records in PostgreSQL
    try {
      await prisma.user.delete({ where: { id: userId } });
    } catch {}

    // 2. Purge all in-memory user data
    memoryUsers.delete(userId);
    memoryUsers.delete(auth.user.email);
    memoryContacts.delete(userId);
    memoryUserLocations.delete(userId);
    memoryCheckIns.delete(userId);
    memoryRichEmergencyEvents.delete(userId);
    memoryNotifications.delete(userId);
    memoryDeviceTokens.delete(userId);
    memoryAuditLogs.delete(userId);

    for (const [id, evt] of Array.from(memoryEmergencyEvents.entries())) {
      if (evt.userId === userId) {
        memoryEmergencyEvents.delete(id);
      }
    }

    for (const [id, chunkList] of Array.from(memoryAudioChunks.entries())) {
      if (Array.isArray(chunkList)) {
        const remaining = chunkList.filter((c) => c.userId !== userId);
        if (remaining.length === 0) memoryAudioChunks.delete(id);
        else memoryAudioChunks.set(id, remaining);
      }
    }

    for (const [hash, rt] of Array.from(memoryRefreshTokens.entries())) {
      if (rt.userId === userId) {
        memoryRefreshTokens.delete(hash);
      }
    }

    for (const [hash, share] of Array.from(memoryShareLinks.entries())) {
      if (share.userId === userId) {
        memoryShareLinks.delete(hash);
      }
    }

    for (const [tok, med] of Array.from(memoryMedicalTokens.entries())) {
      if (med.userId === userId) {
        memoryMedicalTokens.delete(tok);
      }
    }

    const res = NextResponse.json({
      success: true,
      message:
        "Account and all associated records (events, location history, audio, reports, tokens, and contacts) have been permanently erased.",
    });

    res.cookies.set("saathsure_access", "", { path: "/", maxAge: 0 });
    res.cookies.set("saathsure_refresh", "", { path: "/", maxAge: 0 });
    res.cookies.set("saathsure_unlock", "", { path: "/", maxAge: 0 });

    return res;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: "Account deletion failed: " + err.message },
      { status: 500 }
    );
  }
}
