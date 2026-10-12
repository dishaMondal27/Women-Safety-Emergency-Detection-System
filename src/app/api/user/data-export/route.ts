import { NextRequest, NextResponse } from "next/server";
import {
  memoryUsers,
  memoryContacts,
  memoryEmergencyEvents,
  memoryAudioChunks,
  memoryUserLocations,
  memoryRefreshTokens,
  memoryShareLinks,
  memoryCheckIns,
  getUserMemoryContacts,
  getUserMemoryCheckIns,
  getUserAuditLogs,
} from "@/lib/store";

export const runtime = "nodejs";

/**
 * GET /api/user/data-export
 * Exports all user data in structured JSON format
 */
export async function GET(req: NextRequest) {
  try {
    const userId = "default-user";
    const user = memoryUsers.get(userId) || {
      id: userId,
      name: "Disha Sharma",
      email: "disha@saathsure.app",
      phone: "+91 98765 43210",
      createdAt: new Date(),
    };

    const contacts = getUserMemoryContacts(userId);
    const checkIns = getUserMemoryCheckIns(userId);
    const auditLogs = getUserAuditLogs(userId);
    const locationData = memoryUserLocations.get(userId) || { latest: null, history: [] };

    // Collect emergency events and audio chunk metadata
    const events: any[] = [];
    for (const [_, evt] of memoryEmergencyEvents.entries()) {
      if (evt.userId === userId) events.push(evt);
    }

    const audioMetadata: any[] = [];
    for (const [_, chunkList] of memoryAudioChunks.entries()) {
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

    const exportPayload = {
      exportMetadata: {
        exportedAt: new Date().toISOString(),
        version: "SaathSure-DPDPA-2023-Export-v1",
        jurisdiction: "Digital Personal Data Protection Act, 2023 (India)",
      },
      profile: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        batteryThreshold: (user as any).batteryThreshold || 15,
        audioRetentionDays: (user as any).audioRetentionDays || 30,
        createdAt: user.createdAt,
      },
      emergencyContacts: contacts,
      safetyCheckIns: checkIns,
      locationBreadcrumbHistory: locationData.history,
      emergencyEvents: events,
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
 * Hard-deletes user account, events, location breadcrumbs, audio chunks, tokens, and contacts.
 */
export async function DELETE(req: NextRequest) {
  try {
    const userId = "default-user";

    // 1. Delete user from memory
    memoryUsers.delete(userId);

    // 2. Delete contacts
    memoryContacts.delete(userId);

    // 3. Delete location points
    memoryUserLocations.delete(userId);

    // 4. Delete emergency events
    for (const [id, evt] of Array.from(memoryEmergencyEvents.entries())) {
      if (evt.userId === userId) {
        memoryEmergencyEvents.delete(id);
      }
    }

    // 5. Delete audio chunks
    for (const [id, chunkList] of Array.from(memoryAudioChunks.entries())) {
      if (Array.isArray(chunkList)) {
        const remaining = chunkList.filter((c) => c.userId !== userId);
        if (remaining.length === 0) {
          memoryAudioChunks.delete(id);
        } else {
          memoryAudioChunks.set(id, remaining);
        }
      }
    }

    // 6. Delete tokens and checkins
    memoryRefreshTokens.delete(userId);
    memoryCheckIns.delete(userId);

    for (const [hash, share] of Array.from(memoryShareLinks.entries())) {
      if (share.userId === userId) {
        memoryShareLinks.delete(hash);
      }
    }

    return NextResponse.json({
      success: true,
      message:
        "Account and all associated records (events, location history, audio, reports, tokens, and contacts) have been permanently erased.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: "Account deletion failed: " + err.message },
      { status: 500 }
    );
  }
}
