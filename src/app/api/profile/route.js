import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth";
import {
  successResponse,
  errorResponse,
} from "@/lib/api";

export async function GET(request) {
  const user = getAuthUser(request);

  if (!user) {
    return errorResponse("UNAUTHORIZED", 401);
  }

  if (user.role !== "SEEKER") {
    return errorResponse(
      "Only job seekers can access this profile",
      403
    );
  }

  try {
    const profile =
      await prisma.user.findUnique({
        where: {
          id: Number(user.id),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          cvFileName: true,
          cvMimeType: true,
          cvSize: true,
          skills: {
            select: {
              id: true,
              name: true,
            },
            orderBy: {
              name: "asc",
            },
          },
        },
      });

    if (!profile) {
      return errorResponse(
        "Profile not found",
        404
      );
    }

    return successResponse(
      profile,
      200
    );
  } catch (error) {
    console.error(
      "[Profile GET]",
      error
    );

    return errorResponse(
      "Unable to load profile",
      500
    );
  }
}

export async function PATCH(request) {
  const user = getAuthUser(request);

  if (!user) {
    return errorResponse("UNAUTHORIZED", 401);
  }

  if (user.role !== "SEEKER") {
    return errorResponse(
      "Only job seekers can update this profile",
      403
    );
  }

  try {
    const body = await request.json();

    const name =
      typeof body.name === "string"
        ? body.name.trim()
        : "";

    const skills = Array.isArray(
      body.skills
    )
      ? body.skills
          .map((skill) =>
            typeof skill === "string"
              ? skill.trim()
              : ""
          )
          .filter(Boolean)
      : [];

    if (!name) {
      return errorResponse(
        "Full name is required",
        400
      );
    }

    if (name.length > 150) {
      return errorResponse(
        "Name must be 150 characters or less",
        400
      );
    }

    const userId = Number(user.id);

    await prisma.$transaction(
      async (tx) => {
        await tx.user.update({
          where: {
            id: userId,
          },
          data: {
            name,
          },
        });

        await tx.skill.deleteMany({
          where: {
            userId,
          },
        });

        if (skills.length > 0) {
          await tx.skill.createMany({
            data: [
              ...new Set(skills),
            ].map((name) => ({
              userId,
              name,
            })),
          });
        }
      }
    );

    const updated =
      await prisma.user.findUnique({
        where: {
          id: userId,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          cvFileName: true,
          cvMimeType: true,
          cvSize: true,
          skills: {
            select: {
              id: true,
              name: true,
            },
            orderBy: {
              name: "asc",
            },
          },
        },
      });

    return successResponse(
      updated,
      200
    );
  } catch (error) {
    console.error(
      "[Profile PATCH]",
      error
    );

    return errorResponse(
      "Unable to update profile",
      500
    );
  }
}