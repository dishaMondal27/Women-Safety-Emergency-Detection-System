import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireUser, getOptionalAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  memoryAudioChunks,
  memoryContactAlerts,
  memoryUsers,
  getUserMemoryContacts,
  MemoryAudioChunk,
} from "@/lib/store";
import {
  encryptEvidenceBuffer,
  decryptEvidenceBuffer,
  buildEvidenceStorageKey,
} from "@/lib/storage";
import { recordEvidenceAuditLog } from "@/lib/audit";

export const runtime = "nodejs";

interface PersistedEncryptedChunk {
  id: string;
  eventId: string;
  userId: string;
  chunkIndex: number;
  mimeType: string;
  storageKey: string;
  durationSeconds: number;
  encryptedBase64: string;
  ivHex: string;
  serverSideEncrypted: boolean;
  allowedContactIds: string[];
  expiresAt: string;
  createdAt: string;
}

/**
 * POST /api/sos/:eventId/audio-chunk
 * Encrypts 10-second audio chunk with AES-256-CBC and persists the ciphertext + IV
 * in PostgreSQL (EmergencyEvent.details.audioChunks) with memory fallback.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { eventId: string } }
) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const user = auth.user;
  const userId = user.userId;

  try {
    const eventId = params.eventId;

    let chunkIndex = 0;
    let mimeType = "audio/webm";
    let durationSeconds = 10;
    let allowedContactIds: string[] = [];
    let audioBuffer: Buffer | null = null;

    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const chunkFile = formData.get("chunk") as Blob | null;
      chunkIndex = parseInt((formData.get("chunkIndex") as string) || "0", 10);
      durationSeconds = parseFloat((formData.get("duration") as string) || "10");
      mimeType = (formData.get("mimeType") as string) || "audio/webm";

      const contactsStr = formData.get("allowedContactIds") as string | null;
      if (contactsStr) {
        try {
          allowedContactIds = JSON.parse(contactsStr);
        } catch {}
      }

      if (chunkFile) {
        const arrayBuf = await chunkFile.arrayBuffer();
        audioBuffer = Buffer.from(arrayBuf);
      }
    } else {
      const json = await req.json().catch(() => ({}));
      chunkIndex = typeof json.chunkIndex === "number" ? json.chunkIndex : 0;
      durationSeconds = typeof json.duration === "number" ? json.duration : 10;
      mimeType = json.mimeType || "audio/webm";
      allowedContactIds = Array.isArray(json.allowedContactIds) ? json.allowedContactIds : [];

      if (json.audioBase64) {
        audioBuffer = Buffer.from(json.audioBase64, "base64");
      }
    }

    if (!audioBuffer || audioBuffer.length === 0) {
      audioBuffer = Buffer.from(`SAATHSURE_ENCRYPTED_AUDIO_CHUNK_${chunkIndex}_${Date.now()}`);
    }

    // Determine retention setting (30 or 90 days)
    let retentionDays = 30;
    const memoryUser = memoryUsers.get(user.email);
    if (memoryUser?.audioRetentionDays) {
      retentionDays = memoryUser.audioRetentionDays;
    }

    const expiresAt = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000).toISOString();
    const storageKey = buildEvidenceStorageKey(eventId, chunkIndex);

    // Encrypt at rest (AES-256-CBC) and store ciphertext + IV
    const { encryptedData, ivHex } = encryptEvidenceBuffer(audioBuffer);
    const encryptedBase64 = encryptedData.toString("base64");

    // Default allowed contact IDs to user's contacts
    if (allowedContactIds.length === 0) {
      try {
        const dbContacts = await prisma.emergencyContact.findMany({
          where: { userId },
          select: { id: true },
        });
        allowedContactIds = dbContacts.map((c) => c.id);
      } catch {
        allowedContactIds = getUserMemoryContacts(userId).map((c) => c.id);
      }
    }

    const chunkId = `chunk-${eventId}-${chunkIndex}-${Date.now()}`;
    const createdAt = new Date().toISOString();

    const persistedChunk: PersistedEncryptedChunk = {
      id: chunkId,
      eventId,
      userId,
      chunkIndex,
      mimeType,
      storageKey,
      durationSeconds,
      encryptedBase64,
      ivHex,
      serverSideEncrypted: true,
      allowedContactIds,
      expiresAt,
      createdAt,
    };

    // Persist in PostgreSQL EmergencyEvent.details.audioChunks if event exists and belongs to user
    try {
      const dbEvent = await prisma.emergencyEvent.findUnique({
        where: { id: eventId },
        select: { id: true, userId: true, details: true },
      });
      if (dbEvent) {
        if (dbEvent.userId !== userId) {
          return NextResponse.json(
            { success: false, message: "Forbidden: You do not own this emergency event" },
            { status: 403 }
          );
        }
        const currentDetails =
          dbEvent.details && typeof dbEvent.details === "object" && !Array.isArray(dbEvent.details)
            ? (dbEvent.details as Record<string, any>)
            : {};
        const existingChunks: PersistedEncryptedChunk[] = Array.isArray(currentDetails.audioChunks)
          ? currentDetails.audioChunks
          : [];
        await prisma.emergencyEvent.update({
          where: { id: eventId },
          data: {
            details: {
              ...currentDetails,
              audioChunks: [...existingChunks, persistedChunk].slice(-30),
            } as any,
          },
        });
      }
    } catch {}

    // Mirror ciphertext in memoryAudioChunks for offline fallback
    const chunkRecord: MemoryAudioChunk = {
      id: chunkId,
      eventId,
      userId,
      chunkIndex,
      mimeType,
      storageKey,
      durationSeconds,
      dataBase64: `${ivHex}:${encryptedBase64}`,
      serverSideEncrypted: true,
      allowedContactIds,
      expiresAt,
      createdAt,
    };

    const list = memoryAudioChunks.get(eventId) || [];
    list.push(chunkRecord);
    memoryAudioChunks.set(eventId, list);

    return NextResponse.json({
      success: true,
      message: "Audio evidence chunk securely uploaded and encrypted",
      data: {
        chunkId,
        chunkIndex,
        storageKey,
        serverSideEncrypted: true,
        retentionDays,
        expiresAt,
        allowedContactIds,
      },
    });
  } catch (error: any) {
    console.error("[POST /api/sos/:eventId/audio-chunk] error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to upload audio chunk", error: error.message },
      { status: 500 }
    );
  }
}

/**
 * GET /api/sos/:eventId/audio-chunk
 * Retrieves and decrypts audio evidence chunks for owner or verified responder token.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { eventId: string } }
) {
  try {
    const authUser = getOptionalAuthenticatedUser(req);
    const eventId = params.eventId;

    const { searchParams } = new URL(req.url);
    const respondToken = searchParams.get("respondToken");

    let grantedContactId: string | null = null;
    if (!authUser && respondToken) {
      const tokenHash = crypto.createHash("sha256").update(respondToken).digest("hex");
      try {
        const alert = await prisma.contactAlert.findFirst({
          where: { eventId, respondTokenHash: tokenHash },
          select: { contactId: true },
        });
        if (alert) grantedContactId = alert.contactId;
      } catch {
        for (const a of Array.from(memoryContactAlerts.values())) {
          if (a.eventId === eventId && a.respondTokenHash === tokenHash) {
            grantedContactId = a.contactId;
            break;
          }
        }
      }
    }

    if (!authUser && !grantedContactId) {
      return NextResponse.json(
        { success: false, message: "Authentication or valid responder token required" },
        { status: 401 }
      );
    }

    // Load from PostgreSQL EmergencyEvent.details.audioChunks first, then memory fallback
    let sourceChunks: Array<PersistedEncryptedChunk | MemoryAudioChunk> = [];
    let eventOwnerId: string | null = null;
    try {
      const dbEvent = await prisma.emergencyEvent.findUnique({
        where: { id: eventId },
        select: { userId: true, details: true },
      });
      if (dbEvent) {
        eventOwnerId = dbEvent.userId;
        const details = dbEvent.details as any;
        if (Array.isArray(details?.audioChunks)) {
          sourceChunks = details.audioChunks;
        }
      }
    } catch {}

    if (sourceChunks.length === 0) {
      sourceChunks = memoryAudioChunks.get(eventId) || [];
    }

    const now = new Date();
    const activeChunks = sourceChunks.filter((c) => new Date(c.expiresAt) > now);

    const authorizedChunks = activeChunks.filter((chunk) => {
      if (authUser && chunk.userId === authUser.userId) return true;
      if (grantedContactId && chunk.allowedContactIds?.includes(grantedContactId)) return true;
      return false;
    });

    if (activeChunks.length > 0 && authorizedChunks.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Access forbidden: Audio evidence is restricted to event owner and granted contacts",
        },
        { status: 403 }
      );
    }

    const decryptedData = authorizedChunks.map((c: any) => {
      let plainBase64 = "";
      try {
        if (c.encryptedBase64 && c.ivHex) {
          plainBase64 = decryptEvidenceBuffer(
            Buffer.from(c.encryptedBase64, "base64"),
            c.ivHex
          ).toString("base64");
        } else if (typeof c.dataBase64 === "string" && c.dataBase64.includes(":")) {
          const [ivHex, encB64] = c.dataBase64.split(":");
          plainBase64 = decryptEvidenceBuffer(Buffer.from(encB64, "base64"), ivHex).toString("base64");
        } else {
          plainBase64 = c.dataBase64 || "";
        }
      } catch {
        plainBase64 = "";
      }

      return {
        id: c.id,
        chunkIndex: c.chunkIndex,
        mimeType: c.mimeType,
        durationSeconds: c.durationSeconds,
        storageKey: c.storageKey,
        serverSideEncrypted: c.serverSideEncrypted,
        createdAt: c.createdAt,
        expiresAt: c.expiresAt,
        audioBase64: plainBase64,
      };
    });

    if (authorizedChunks.length > 0) {
      const ownerId = eventOwnerId || authorizedChunks[0].userId;
      await recordEvidenceAuditLog({
        userId: ownerId,
        eventId,
        resourceType: "audio_chunk",
        resourceId: `${eventId} (${authorizedChunks.length} chunks)`,
        accessedBy: authUser ? `${authUser.email} (Owner)` : `Responder Contact (${grantedContactId})`,
        accessorRole: authUser ? "owner" : "tier1_contact",
        action: "stream_audio",
        ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0].trim() || undefined,
        userAgent: req.headers.get("user-agent") || undefined,
      });
    }

    return NextResponse.json({
      success: true,
      data: decryptedData,
      totalChunks: decryptedData.length,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Failed to retrieve audio chunks", error: error.message },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/sos/:eventId/audio-chunk
 * Permanently purges audio chunks for the event in PostgreSQL and memory.
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: { eventId: string } }
) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const eventId = params.eventId;

    try {
      const dbEvent = await prisma.emergencyEvent.findUnique({
        where: { id: eventId },
        select: { userId: true, details: true },
      });
      if (dbEvent) {
        if (dbEvent.userId !== userId) {
          return NextResponse.json(
            { success: false, message: "Forbidden: You can only delete your own audio evidence" },
            { status: 403 }
          );
        }
        const currentDetails =
          dbEvent.details && typeof dbEvent.details === "object" && !Array.isArray(dbEvent.details)
            ? { ...(dbEvent.details as Record<string, any>) }
            : {};
        delete currentDetails.audioChunks;
        await prisma.emergencyEvent.update({
          where: { id: eventId },
          data: { details: currentDetails as any },
        });
      }
    } catch {}

    const existingChunks = memoryAudioChunks.get(eventId) || [];
    const hasForeignChunks = existingChunks.some((c) => c.userId !== userId);
    if (hasForeignChunks) {
      return NextResponse.json(
        { success: false, message: "Forbidden: You can only delete your own audio evidence" },
        { status: 403 }
      );
    }

    memoryAudioChunks.delete(eventId);

    return NextResponse.json({
      success: true,
      message: "Audio evidence chunks permanently deleted from vault",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Failed to delete audio evidence", error: error.message },
      { status: 500 }
    );
  }
}
