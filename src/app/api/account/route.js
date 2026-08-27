import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth";
import {
  successResponse,
  errorResponse,
} from "@/lib/api";
import { cookies } from "next/headers";

export async function DELETE(request) {
  const user = getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  try {
    const userId = Number(user.id);

    if (!Number.isInteger(userId)) {
      return errorResponse(
        "Invalid user account",
        400
      );
    }

    // =========================================================
    // MAKE SURE ACCOUNT EXISTS
    // =========================================================

    const existingUser =
      await prisma.user.findUnique({
        where: {
          id: userId,
        },

        select: {
          id: true,
        },
      });

    if (!existingUser) {
      return errorResponse(
        "Account not found",
        404
      );
    }

    // =========================================================
    // DELETE ACCOUNT
    // =========================================================
    //
    // Existing Prisma cascade relationships will remove
    // the user's related records according to your schema.
    //

    await prisma.user.delete({
      where: {
        id: userId,
      },
    });

    // =========================================================
    // CLEAR SERVER-SIDE AUTH COOKIE
    // =========================================================
    //
    // This is important because auth-token is HTTP-only.
    // Removing localStorage alone cannot remove this cookie.
    //

    const cookieStore =
      await cookies();

    cookieStore.delete(
      "auth-token"
    );

    // =========================================================
    // SUCCESS
    // =========================================================

    return successResponse(
      {
        deleted: true,
      },
      200
    );
  } catch (error) {
    console.error(
      "[Account DELETE]",
      error
    );

    return errorResponse(
      "Unable to delete account. Please try again.",
      500
    );
  }
}