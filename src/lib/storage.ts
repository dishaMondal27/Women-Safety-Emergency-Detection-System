import crypto from "crypto";

const DEV_STORAGE_FALLBACK = "saathsure-dev-evidence-vault-secret-not-for-prod";

function getStorageEncryptionKey(): string {
  const secret = process.env.AUDIO_STORAGE_ENCRYPTION_KEY;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUDIO_STORAGE_ENCRYPTION_KEY must be configured in production");
  }
  return DEV_STORAGE_FALLBACK;
}
const IV_LENGTH = 16;

/**
 * Encrypts an audio/file buffer using AES-256-CBC (server-side encryption at rest)
 */
export function encryptEvidenceBuffer(buffer: Buffer): { encryptedData: Buffer; ivHex: string } {
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = crypto.createHash("sha256").update(getStorageEncryptionKey()).digest();
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  return {
    encryptedData: encrypted,
    ivHex: iv.toString("hex"),
  };
}

/**
 * Decrypts an encrypted audio/file buffer
 */
export function decryptEvidenceBuffer(encryptedBuffer: Buffer, ivHex: string): Buffer {
  const iv = Buffer.from(ivHex, "hex");
  const key = crypto.createHash("sha256").update(getStorageEncryptionKey()).digest();
  const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
  return Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);
}

/**
 * Generates an encrypted storage key matching S3 object path conventions
 * e.g. s3://saathsure-vault/events/:eventId/audio/chunk_:index.enc
 */
export function buildEvidenceStorageKey(eventId: string, chunkIndex: number): string {
  return `s3://saathsure-evidence-vault/events/${eventId}/audio/chunk_${chunkIndex}_${Date.now()}.enc`;
}
