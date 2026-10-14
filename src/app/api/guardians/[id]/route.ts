import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { updateGuardianSchema } from "@/lib/validation";
import { getUserMemoryContacts, memoryContacts } from "@/lib/store";

export const runtime = "nodejs";

/**
 * PATCH /api/guardians/[id]
 * Updates guardian name, relationship/relation, phone number, and avatarUrl.
 * Enforces strict per-user authorization: user can only edit their own guardians.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;
  const guardianId = params.id;

  try {
    const body = await req.json();
    const parsed = updateGuardianSchema.safeParse(body);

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

    const { name, phone, relation, relationship, priorityTier, avatarUrl } = parsed.data;

    const dataToUpdate: Record<string, any> = {};
    if (name !== undefined) dataToUpdate.name = name;
    if (phone !== undefined) dataToUpdate.phone = phone;
    if (relation !== undefined) dataToUpdate.relation = relation;
    else if (relationship !== undefined) dataToUpdate.relation = relationship;
    if (priorityTier !== undefined) dataToUpdate.priorityTier = priorityTier;
    if (avatarUrl !== undefined) dataToUpdate.avatarUrl = avatarUrl;

    // Check database contact
    try {
      const existing = await prisma.emergencyContact.findUnique({
        where: { id: guardianId },
      });

      if (!existing) {
        // Check if exists in memory store
        const memoryList = getUserMemoryContacts(userId);
        const memIndex = memoryList.findIndex((c) => c.id === guardianId);
        if (memIndex === -1) {
          return NextResponse.json(
            { success: false, message: "Guardian not found" },
            { status: 404 }
          );
        }

        memoryList[memIndex] = { ...memoryList[memIndex], ...dataToUpdate };
        return NextResponse.json({
          success: true,
          data: memoryList[memIndex],
          message: "Guardian updated successfully",
        });
      }

      // Per-user authorization: guardian must belong to current user
      if (existing.userId !== userId) {
        return NextResponse.json(
          {
            success: false,
            message: "Unauthorized: You can only edit your own guardians",
          },
          { status: 403 }
        );
      }

      const updated = await prisma.emergencyContact.update({
        where: { id: guardianId },
        data: dataToUpdate,
      });

      // Synchronize in-memory copy if present
      const memoryList = getUserMemoryContacts(userId);
      const memIndex = memoryList.findIndex((c) => c.id === guardianId);
      if (memIndex !== -1) {
        memoryList[memIndex] = { ...memoryList[memIndex], ...dataToUpdate };
      }

      return NextResponse.json({
        success: true,
        data: updated,
        message: "Guardian updated successfully",
      });
    } catch (dbErr: any) {
      // Fallback to memory store if DB query fails
      const memoryList = getUserMemoryContacts(userId);
      const memIndex = memoryList.findIndex((c) => c.id === guardianId);
      if (memIndex === -1) {
        return NextResponse.json(
          { success: false, message: "Guardian not found" },
          { status: 404 }
        );
      }

      memoryList[memIndex] = { ...memoryList[memIndex], ...dataToUpdate };
      return NextResponse.json({
        success: true,
        data: memoryList[memIndex],
        message: "Guardian updated successfully",
      });
    }
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/guardians/[id]
 * Deletes a guardian.
 * Enforces per-user authorization: user can only delete their own guardians.
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;
  const guardianId = params.id;

  try {
    try {
      const existing = await prisma.emergencyContact.findUnique({
        where: { id: guardianId },
      });

      if (!existing) {
        const memoryList = getUserMemoryContacts(userId);
        const memIndex = memoryList.findIndex((c) => c.id === guardianId);
        if (memIndex === -1) {
          return NextResponse.json(
            { success: false, message: "Guardian not found" },
            { status: 404 }
          );
        }

        const filtered = memoryList.filter((c) => c.id !== guardianId);
        memoryContacts.set(userId, filtered);

        return NextResponse.json({
          success: true,
          message: "Guardian deleted successfully",
        });
      }

      // Per-user authorization: guardian must belong to current user
      if (existing.userId !== userId) {
        return NextResponse.json(
          {
            success: false,
            message: "Unauthorized: You can only delete your own guardians",
          },
          { status: 403 }
        );
      }

      await prisma.emergencyContact.delete({
        where: { id: guardianId },
      });

      // Synchronize in-memory copy
      const memoryList = getUserMemoryContacts(userId);
      const filtered = memoryList.filter((c) => c.id !== guardianId);
      memoryContacts.set(userId, filtered);

      return NextResponse.json({
        success: true,
        message: "Guardian deleted successfully",
      });
    } catch (dbErr) {
      const memoryList = getUserMemoryContacts(userId);
      const filtered = memoryList.filter((c) => c.id !== guardianId);
      memoryContacts.set(userId, filtered);

      return NextResponse.json({
        success: true,
        message: "Guardian deleted successfully",
      });
    }
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
