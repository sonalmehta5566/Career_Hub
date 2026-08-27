import { errorResponse, successResponse } from "@/lib/api";
import { getAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

/*
 * =========================================================
 * POST
 *
 * Apply for a job.
 *
 * IMPORTANT:
 *
 * The seeker's current profile CV is copied into the
 * Application record when the application is created.
 *
 * Therefore every application keeps its own CV snapshot.
 *
 * Example:
 *
 * Application #1
 *   -> frontend.pdf
 *
 * Application #2
 *   -> cybersecurity.pdf
 *
 * Uploading a new profile CV later will NOT change
 * previously submitted applications.
 * =========================================================
 */

export async function POST(request, { params }) {
  const { id } = await params;

  const jobId = parseInt(id, 10);

  if (Number.isNaN(jobId)) {
    return errorResponse(
      "Invalid Job ID",
      400
    );
  }

  /*
   * =======================================================
   * AUTHENTICATION
   * =======================================================
   */

  const user = getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  if (user.role !== "SEEKER") {
    return errorResponse(
      "FORBIDDEN",
      403
    );
  }

  try {
    /*
     * =====================================================
     * READ REQUEST BODY
     * =====================================================
     */

    const body = await request.json();

    const {
      coverLetter,
      yearsOfExperience,
    } = body;

    /*
     * =====================================================
     * GET SEEKER CURRENT CV
     * =====================================================
     *
     * This is the CV currently uploaded to the seeker's
     * profile.
     *
     * We will COPY it into the Application below.
     */

    const seeker =
      await prisma.user.findUnique({
        where: {
          id: Number(user.id),
        },

        select: {
          id: true,
          role: true,

          cvData: true,
          cvFileName: true,
          cvMimeType: true,
          cvSize: true,
        },
      });

    if (!seeker) {
      return errorResponse(
        "User account not found",
        404
      );
    }

    if (seeker.role !== "SEEKER") {
      return errorResponse(
        "Only job seekers can apply for jobs",
        403
      );
    }

    /*
     * =====================================================
     * VALIDATE CV
     * =====================================================
     */

    if (
      !seeker.cvData ||
      seeker.cvData.length === 0
    ) {
      return errorResponse(
        "Please upload a valid PDF CV before applying",
        400
      );
    }

    if (
      seeker.cvMimeType &&
      seeker.cvMimeType !==
        "application/pdf"
    ) {
      return errorResponse(
        "Please upload a valid PDF CV before applying",
        400
      );
    }

    /*
     * =====================================================
     * VALIDATE APPLICATION FIELDS
     * =====================================================
     */

    if (
      typeof coverLetter !== "string" ||
      coverLetter.trim() === ""
    ) {
      return errorResponse(
        "Please fill all fields!",
        400
      );
    }

    if (
      yearsOfExperience === undefined ||
      yearsOfExperience === null ||
      String(yearsOfExperience).trim() === ""
    ) {
      return errorResponse(
        "Please fill all fields!",
        400
      );
    }

    /*
     * =====================================================
     * CHECK JOB
     * =====================================================
     */

    const job =
      await prisma.job.findUnique({
        where: {
          id: jobId,
        },

        select: {
          id: true,
          deadline: true,
          employerId: true,
          title: true,
        },
      });

    if (!job) {
      return errorResponse(
        "Job does not exist",
        404
      );
    }

    /*
     * =====================================================
     * CHECK DEADLINE
     * =====================================================
     */

    if (
      job.deadline &&
      new Date(
        job.deadline
      ).getTime() < Date.now()
    ) {
      return errorResponse(
        "Application deadline has passed for this job",
        400
      );
    }

    /*
     * =====================================================
     * CREATE APPLICATION
     * =====================================================
     *
     * IMPORTANT:
     *
     * cvData is copied from User into Application.
     *
     * This creates an independent CV snapshot.
     * =====================================================
     */

    const application =
      await prisma.application.create({
        data: {
          /*
           * Store the exact CV submitted with this
           * application.
           */

          cvData:
            seeker.cvData,

          cvFileName:
            seeker.cvFileName ||
            "cv.pdf",

          cvMimeType:
            seeker.cvMimeType ||
            "application/pdf",

          cvSize:
            seeker.cvSize ||
            seeker.cvData.length,

          /*
           * Keep compatibility URL.
           *
           * The application ID is now included so the
           * retrieval API can load this application's CV.
           */

          cvUrl:
            "/api/uploads/cv",

          coverLetter:
            coverLetter.trim(),

          yearsOfexperience:
            String(
              yearsOfExperience
            ).trim(),

          seekerId:
            Number(user.id),

          jobId:
            jobId,
        },

        include: {
          job: {
            select: {
              id: true,
              title: true,
              company: true,
              location: true,
              deadline: true,
            },
          },
        },
      });

    /*
     * =====================================================
     * SUCCESS
     * =====================================================
     */

    return successResponse(
      {
        message:
          "Applied to Job Successfully!",

        application,
      },
      201
    );
  } catch (err) {
    console.error(
      "[Apply Job Error]",
      err
    );

    /*
     * Duplicate application.
     */

    if (
      err?.code === "P2002"
    ) {
      return errorResponse(
        "You have already applied for this job!",
        409
      );
    }

    return errorResponse(
      "Error applying to the job",
      500
    );
  }
}

/*
 * =========================================================
 * DELETE
 *
 * Cancel an application.
 * =========================================================
 */

export async function DELETE(
  request,
  { params }
) {
  const { id } = await params;

  const jobId = parseInt(id, 10);

  if (Number.isNaN(jobId)) {
    return errorResponse(
      "Invalid Job ID",
      400
    );
  }

  /*
   * =======================================================
   * AUTHENTICATION
   * =======================================================
   */

  const user = getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  if (user.role !== "SEEKER") {
    return errorResponse(
      "FORBIDDEN",
      403
    );
  }

  try {
    /*
     * =====================================================
     * FIND APPLICATION
     * =====================================================
     */

    const existingApplication =
      await prisma.application.findUnique({
        where: {
          jobId_seekerId: {
            jobId:
              jobId,

            seekerId:
              Number(user.id),
          },
        },

        select: {
          id: true,
        },
      });

    if (!existingApplication) {
      return errorResponse(
        "You have yet to apply for this job!",
        404
      );
    }

    /*
     * =====================================================
     * DELETE APPLICATION
     * =====================================================
     *
     * The application-specific CV is deleted together
     * with the application because it is stored inside
     * the Application row.
     * =====================================================
     */

    const removedApplication =
      await prisma.application.delete({
        where: {
          id:
            existingApplication.id,
        },
      });

    return successResponse(
      removedApplication,
      200
    );
  } catch (err) {
    console.error(
      "[Cancel Application Error]",
      err
    );

    return errorResponse(
      "Error finding the application",
      500
    );
  }
}