import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getUserMemoryContacts, memoryContacts } from "@/lib/store";

export const runtime = "nodejs";

/**
 * DELETE /api/v1/users/contacts/[id]
 * Deletes an emergency contact ensuring it strictly belongs to req.userId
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
      const deleted = await prisma.emergencyContact.deleteMany({
        where: {
          id: contactId,
          userId,
        },
      });

      if (deleted.count === 0) {
        return NextResponse.json({ success: false, message: "Contact not found" }, { status: 404 });
      }

      return NextResponse.json({ success: true, message: "Contact removed" });
    } catch {
      const list = getUserMemoryContacts(userId);
      const filtered = list.filter((c) => c.id !== contactId);
      memoryContacts.set(userId, filtered);
      return NextResponse.json({ success: true, message: "Contact removed" });
    }
  } catch (error) {
    return NextResponse.json({ success: false, message: "Failed to delete contact" }, { status: 500 });
  }
}
