import { errorResponse, successResponse } from "@/lib/api";
import { getAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const ALLOWED_STATUSES = new Set([
  "APPROVED",
  "DECLINED",
]);

async function updateApplicationStatus(request) {
  const user = getAuthUser(request);

  if (!user) {
    return errorResponse("UNAUTHORIZED", 401);
  }

  if (user.role !== "EMPLOYER") {
    return errorResponse("FORBIDDEN", 403);
  }

  const body = await request.json();

  const applicationId = parseInt(
    body.appid ?? body.id,
    10
  );

  const status =
    typeof body.status === "string"
      ? body.status.toUpperCase()
      : "";

  if (Number.isNaN(applicationId)) {
    return errorResponse(
      "Invalid application ID",
      400
    );
  }

  if (!ALLOWED_STATUSES.has(status)) {
    return errorResponse(
      "Invalid application status",
      400
    );
  }

  try {
    const existingApplication =
      await prisma.application.findUnique({
        where: {
          id: applicationId,
        },

        select: {
          id: true,

          job: {
            select: {
              employerId: true,
            },
          },
        },
      });

    if (!existingApplication) {
      return errorResponse(
        "Application does not exist",
        404
      );
    }

    if (
      existingApplication.job.employerId !==
      user.id
    ) {
      return errorResponse(
        "FORBIDDEN: Can only manage applications for your jobs",
        403
      );
    }

    const updatedApplication =
      await prisma.application.update({
        where: {
          id: applicationId,
        },

        data: {
          status,
        },
      });

    return successResponse(
      {
        message:
          "Application status updated successfully",

        data: updatedApplication,
      },
      200
    );
  } catch (err) {
    console.error(
      "[Application Status]",
      err
    );

    return errorResponse(
      "Error updating application status",
      500
    );
  }
}

export async function PATCH(request) {
  return updateApplicationStatus(request);
}

export async function PUT(request) {
  return updateApplicationStatus(request);
}