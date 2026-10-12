import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { reorderSchema } from "@/lib/validation";
import { getUserMemoryContacts, memoryContacts } from "@/lib/store";

export const runtime = "nodejs";

/**
 * PATCH /api/contacts/reorder
 * Persists ordering of contacts for the authenticated user
 */
export async function PATCH(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();
    const parsed = reorderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "orderedIds array is required",
        },
        { status: 400 }
      );
    }

    const { orderedIds } = parsed.data;

    try {
      // Update priorities in parallel within transaction
      await prisma.$transaction(
        orderedIds.map((id, index) =>
          prisma.emergencyContact.updateMany({
            where: { id, userId },
            data: { priorityTier: index + 1 },
          })
        )
      );

      return NextResponse.json({
        success: true,
        message: "Contact order updated successfully",
        orderedIds,
      });
    } catch {
      const list = getUserMemoryContacts(userId);
      const sortedList: any[] = [];
      orderedIds.forEach((id, index) => {
        const item = list.find((c) => c.id === id);
        if (item) {
          item.priorityTier = index + 1;
          sortedList.push(item);
        }
      });
      // add any remaining
      list.forEach((item) => {
        if (!orderedIds.includes(item.id)) sortedList.push(item);
      });
      memoryContacts.set(userId, sortedList);

      return NextResponse.json({
        success: true,
        message: "Contact order updated successfully",
        orderedIds,
      });
    }
  } catch (err) {
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}
