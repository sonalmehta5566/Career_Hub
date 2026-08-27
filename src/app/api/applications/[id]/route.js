import { errorResponse, successResponse } from "@/lib/api";
import { getAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const ALLOWED_STATUSES = new Set(["APPROVED", "DECLINED"]);

async function updateApplicationStatus(request, params) {
  const { id } = await params;
  const applicationId = parseInt(id, 10);

  if (Number.isNaN(applicationId)) {
    return errorResponse("Invalid application ID", 400);
  }

  const user = getAuthUser(request);
  if (!user) return errorResponse("UNAUTHORIZED", 401);
  if (user.role !== "EMPLOYER") return errorResponse("FORBIDDEN", 403);

  const body = await request.json();
  const status = typeof body.status === "string" ? body.status.toUpperCase() : "";
  const hasStatus = typeof body.status === "string";
  const hasRating = body.employerRating !== undefined;
  const hasNotes = body.candidateNotes !== undefined;

  if (!hasStatus && !hasRating && !hasNotes) {
    return errorResponse("No valid update fields provided", 400);
  }

  if (hasStatus && !ALLOWED_STATUSES.has(status)) {
    return errorResponse("Invalid application status", 400);
  }

  try {
    const existingApplication = await prisma.application.findUnique({
      where: { id: applicationId },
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
      return errorResponse("Application does not exist", 404);
    }

    if (existingApplication.job.employerId !== user.id) {
      return errorResponse("FORBIDDEN: Can only manage applications for your jobs", 403);
    }

    const updateData = {};

    if (hasStatus) {
      updateData.status = status;
    }

    if (hasRating) {
      if (body.employerRating === null) {
        updateData.employerRating = null;
      } else {
      const parsedRating = Number(body.employerRating);
      if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        return errorResponse("employerRating must be an integer between 1 and 5", 400);
      }
      updateData.employerRating = parsedRating;
      }
    }

    if (hasNotes) {
      if (body.candidateNotes !== null && typeof body.candidateNotes !== "string") {
        return errorResponse("candidateNotes must be a string or null", 400);
      }
      const trimmedNotes = body.candidateNotes === null ? null : body.candidateNotes.trim();
      updateData.candidateNotes = trimmedNotes ? trimmedNotes : null;
    }

    const updatedApplication = await prisma.application.update({
      where: { id: applicationId },
      data: updateData,
    });

    return successResponse(
      {
        message: "Application status updated successfully",
        data: updatedApplication,
      },
      200,
    );
  } catch (err) {
    return errorResponse(`Error updating application status: ${err}`, 500);
  }
}

export async function PATCH(request, context) {
  return updateApplicationStatus(request, context.params);
}

export async function PUT(request, context) {
  return updateApplicationStatus(request, context.params);
}
