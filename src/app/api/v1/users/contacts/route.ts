import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { emergencyContactSchema } from "@/lib/validation";
import { getUserMemoryContacts } from "@/lib/store";

export const runtime = "nodejs";

/**
 * GET /api/v1/users/contacts
 * Returns emergency contacts strictly scoped to req.userId
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const contacts = await prisma.emergencyContact.findMany({
      where: { userId },
      orderBy: { priorityTier: "asc" },
    });
    return NextResponse.json({ success: true, data: contacts });
  } catch {
    const contacts = getUserMemoryContacts(userId);
    return NextResponse.json({ success: true, data: contacts });
  }
}

/**
 * POST /api/v1/users/contacts
 * Creates an emergency contact strictly scoped to req.userId
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();
    const parseResult = emergencyContactSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed",
          errors: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { name, phone, priorityTier, relation } = parseResult.data;

    try {
      const contact = await prisma.emergencyContact.create({
        data: {
          userId,
          name,
          phone,
          priorityTier,
          relation,
        },
      });

      return NextResponse.json({ success: true, data: contact }, { status: 201 });
    } catch {
      const list = getUserMemoryContacts(userId);
      const contact = {
        id: "c-" + Date.now(),
        userId,
        name,
        phone,
        priorityTier,
        relation: relation || null,
        createdAt: new Date(),
      };
      list.push(contact);
      return NextResponse.json({ success: true, data: contact }, { status: 201 });
    }
  } catch (error) {
    return NextResponse.json({ success: false, message: "Failed to add emergency contact" }, { status: 500 });
  }
}
