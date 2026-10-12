import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { emergencyContactSchema } from "@/lib/validation";
import { getUserMemoryContacts, memoryContacts } from "@/lib/store";

export const runtime = "nodejs";

/**
 * PUT /api/contacts/[id]
 * Edit contact name, phone, priorityTier, relation
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;
  const contactId = params.id;

  try {
    const body = await req.json();
    const parsed = emergencyContactSchema.partial().safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    try {
      const updated = await prisma.emergencyContact.updateMany({
        where: { id: contactId, userId },
        data: parsed.data,
      });

      if (updated.count === 0) {
        return NextResponse.json(
          { success: false, message: "Contact not found" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        message: "Contact updated successfully",
      });
    } catch {
      const list = getUserMemoryContacts(userId);
      const index = list.findIndex((c) => c.id === contactId);
      if (index === -1) {
        return NextResponse.json(
          { success: false, message: "Contact not found" },
          { status: 404 }
        );
      }
      list[index] = { ...list[index], ...parsed.data };
      return NextResponse.json({ success: true, data: list[index] });
    }
  } catch (err) {
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/contacts/[id]
 * Deletes contact scoped to req.userId
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;
  const contactId = params.id;

  try {
    try {
      const result = await prisma.emergencyContact.deleteMany({
        where: { id: contactId, userId },
      });

      if (result.count === 0) {
        return NextResponse.json(
          { success: false, message: "Contact not found" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        message: "Contact deleted successfully",
      });
    } catch {
      const list = getUserMemoryContacts(userId);
      const filtered = list.filter((c) => c.id !== contactId);
      memoryContacts.set(userId, filtered);
      return NextResponse.json({
        success: true,
        message: "Contact deleted successfully",
      });
    }
  } catch (err) {
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}
