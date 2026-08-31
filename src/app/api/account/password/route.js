import bcrypt from "bcryptjs";

import { prisma } from "@/lib/db";

import { getAuthUser } from "@/lib/auth";

import {
  successResponse,
  errorResponse,
} from "@/lib/api";

export async function PATCH(request) {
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

    const body =
      await request.json();

    const currentPassword =
      typeof body.currentPassword === "string"
        ? body.currentPassword
        : "";

    const newPassword =
      typeof body.newPassword === "string"
        ? body.newPassword
        : "";

    const confirmPassword =
      typeof body.confirmPassword === "string"
        ? body.confirmPassword
        : "";

    if (
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      return errorResponse(
        "All password fields are required",
        400
      );
    }

    if (newPassword.length < 6) {
      return errorResponse(
        "New password must be at least 6 characters",
        400
      );
    }

    if (
      newPassword !==
      confirmPassword
    ) {
      return errorResponse(
        "New password and confirmation do not match",
        400
      );
    }

    if (
      currentPassword ===
      newPassword
    ) {
      return errorResponse(
        "New password must be different from your current password",
        400
      );
    }

    const existingUser =
      await prisma.user.findUnique({
        where: {
          id: userId,
        },

        select: {
          id: true,
          password: true,
        },
      });

    if (!existingUser) {
      return errorResponse(
        "Account not found",
        404
      );
    }

    const passwordMatches =
      await bcrypt.compare(
        currentPassword,
        existingUser.password
      );

    if (!passwordMatches) {
      return errorResponse(
        "Current password is incorrect",
        400
      );
    }

    const hashedPassword =
      await bcrypt.hash(
        newPassword,
        12
      );

    await prisma.user.update({
      where: {
        id: userId,
      },

      data: {
        password:
          hashedPassword,
      },
    });

    return successResponse(
      {
        updated: true,
      },
      200
    );
  } catch (error) {
    console.error(
      "[Password PATCH]",
      error
    );

    return errorResponse(
      "Unable to change password",
      500
    );
  }
}