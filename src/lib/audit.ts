import { prisma } from "./prisma";
import { EvidenceAccessAuditLog, logEvidenceAccess, getUserAuditLogs } from "./store";

const MAX_AUDIT_LOGS = 100;

/**
 * Records an evidence access audit log in PostgreSQL (User.medicalId.auditLogs)
 * with in-memory fallback.
 */
export async function recordEvidenceAuditLog(
  entry: Omit<EvidenceAccessAuditLog, "id" | "timestamp">
): Promise<EvidenceAccessAuditLog> {
  const memEntry = logEvidenceAccess(entry);

  try {
    const user = await prisma.user.findUnique({
      where: { id: entry.userId },
      select: { medicalId: true },
    });

    if (user) {
      const currentMed =
        user.medicalId && typeof user.medicalId === "object" && !Array.isArray(user.medicalId)
          ? { ...(user.medicalId as Record<string, any>) }
          : {};
      const existingLogs: EvidenceAccessAuditLog[] = Array.isArray(currentMed.auditLogs)
        ? currentMed.auditLogs
        : [];
      const updatedLogs = [memEntry, ...existingLogs].slice(0, MAX_AUDIT_LOGS);

      await prisma.user.update({
        where: { id: entry.userId },
        data: {
          medicalId: {
            ...currentMed,
            auditLogs: updatedLogs as any,
          },
        },
      });
    }
  } catch {
    // Memory log already recorded above
  }

  return memEntry;
}

/**
 * Retrieves evidence access audit logs for a user from PostgreSQL,
 * falling back to in-memory logs when DB is unreachable.
 */
export async function fetchUserAuditLogs(userId: string): Promise<EvidenceAccessAuditLog[]> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { medicalId: true },
    });

    const med =
      user?.medicalId && typeof user.medicalId === "object" && !Array.isArray(user.medicalId)
        ? (user.medicalId as Record<string, any>)
        : null;
    if (med && Array.isArray(med.auditLogs)) {
      return med.auditLogs as EvidenceAccessAuditLog[];
    }
  } catch {}

  return getUserAuditLogs(userId);
}
