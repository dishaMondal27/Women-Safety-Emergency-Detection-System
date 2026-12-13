import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().email("Invalid email format").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  phone: z.string().optional(),
  medicalId: z
    .object({
      bloodGroup: z.string().optional(),
      allergies: z.array(z.string()).optional(),
      emergencyNotes: z.string().optional(),
    })
    .optional(),
  batteryThreshold: z.number().int().min(5).max(50).optional(),
  duressPin: z.string().regex(/^\d{4,6}$/, "Duress PIN must be 4 to 6 digits").optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Email or phone number is required"),
  password: z.string().min(1, "Password is required"),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

export const emergencyContactSchema = z.object({
  name: z.string().min(1, "Name is required"),
  phone: z.string().min(5, "Phone number is required"),
  priorityTier: z.number().int().min(1).max(3).default(1),
  relation: z.string().optional(),
  avatarUrl: z.string().nullable().optional(),
});

export const updateGuardianSchema = z.object({
  name: z.string().min(1, "Name cannot be empty").optional(),
  phone: z.string().min(5, "Phone number must be at least 5 digits").optional(),
  relation: z.string().optional(),
  relationship: z.string().optional(),
  priorityTier: z.number().int().min(1).max(3).optional(),
  avatarUrl: z.string().nullable().optional(),
});

export const reorderSchema = z.object({
  orderedIds: z.array(z.string()).min(1),
});

export const createShareLinkSchema = z.object({
  expiresInHours: z.number().int().min(1).max(168).default(24),
  allowedContactIds: z.array(z.string()).optional(),
});

export const respondPayloadSchema = z.object({
  responderName: z.string().min(1, "Name is required").max(60),
  responderPhone: z.string().min(5, "Phone is required").max(20),
  message: z.string().min(1, "Message is required").max(500),
  etaMinutes: z.number().int().min(0).max(360).optional(),
});

export const createMedicalTokenSchema = z.object({
  expiresInHours: z.number().int().min(1).max(72).default(48),
});

export const medicalProfileSchema = z.object({
  bloodType: z.string().optional().nullable(),
  allergies: z.string().optional().nullable(),
  medications: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  emergencyContactName: z.string().optional().nullable(),
  emergencyContactRelation: z.string().optional().nullable(),
  emergencyContactPhone: z.string().optional().nullable(),
  shareConsent: z.boolean().default(false),
});
