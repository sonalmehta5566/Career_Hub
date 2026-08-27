import {
  errorResponse,
  successResponse,
} from "@/lib/api";

import {
  getAuthUser,
} from "@/lib/auth";

import {
  prisma,
} from "@/lib/db";


// ============================================================
// GET
// ============================================================

export async function GET(request) {
  const user = getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401,
    );
  }

  try {
    const url = new URL(
      request.url,
    );

    const view =
      url.searchParams.get(
        "view",
      );

    // ========================================================
    // EMPLOYER - APPROVED CANDIDATES
    // ========================================================

    if (
      user.role === "EMPLOYER" &&
      view === "candidates"
    ) {
      const applications =
        await prisma.application.findMany({
          where: {
            job: {
              employerId:
                Number(user.id),
            },

            status: "APPROVED",
          },

          include: {
            seeker: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },

            job: {
              select: {
                id: true,
                title: true,
                location: true,
              },
            },
          },

          orderBy: {
            updatedAt: "desc",
          },
        });

      const candidates =
        applications.map(
          (application) => ({
            id: application.id,

            seeker: {
              id:
                application.seeker.id,

              name:
                application.seeker.name,

              email:
                application.seeker.email,
            },

            job: {
              id:
                application.job.id,

              title:
                application.job.title,

              location:
                application.job.location,
            },

            status:
              application.status,

            updatedAt:
              application.updatedAt,
          }),
        );

      return successResponse(
        candidates,
        200,
      );
    }


    // ========================================================
    // EMPLOYER - ALL SCHEDULED INTERVIEWS
    // ========================================================

    if (
      user.role === "EMPLOYER"
    ) {
      const interviews =
        await prisma.interview.findMany({
          where: {
            employerId:
              Number(user.id),
          },

          include: {
            seeker: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },

            job: {
              select: {
                id: true,
                title: true,
                company: true,
                location: true,
              },
            },

            application: {
              select: {
                id: true,
                status: true,
              },
            },
          },

          orderBy: {
            scheduledAt: "asc",
          },
        });

      return successResponse(
        interviews,
        200,
      );
    }


    // ========================================================
    // SEEKER - SCHEDULED INTERVIEWS
    // ========================================================

    if (
      user.role === "SEEKER"
    ) {
      const interviews =
        await prisma.interview.findMany({
          where: {
            seekerId:
              Number(user.id),

            status: "SCHEDULED",
          },

          include: {
            employer: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },

            job: {
              select: {
                id: true,
                title: true,
                company: true,
                location: true,
              },
            },

            application: {
              select: {
                id: true,
                status: true,
              },
            },
          },

          orderBy: {
            scheduledAt: "asc",
          },
        });

      return successResponse(
        interviews,
        200,
      );
    }


    return errorResponse(
      "FORBIDDEN",
      403,
    );

  } catch (error) {
    console.error(
      "[Interviews GET]",
      error,
    );

    return errorResponse(
      "Unable to load interview data",
      500,
    );
  }
}


// ============================================================
// POST - SCHEDULE OR RESCHEDULE INTERVIEW
// ============================================================

export async function POST(
  request,
) {
  const user = getAuthUser(
    request,
  );

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401,
    );
  }

  if (
    user.role !== "EMPLOYER"
  ) {
    return errorResponse(
      "Only employers can schedule interviews",
      403,
    );
  }

  try {
    const body =
      await request.json();

    const applicationId =
      Number(
        body.applicationId,
      );

    const scheduledAt =
      new Date(
        body.scheduledAt,
      );


    // ========================================================
    // VALIDATION
    // ========================================================

    if (
      !applicationId ||
      Number.isNaN(
        scheduledAt.getTime(),
      )
    ) {
      return errorResponse(
        "Application and valid interview date/time are required",
        400,
      );
    }

    if (
      scheduledAt.getTime() <=
      Date.now()
    ) {
      return errorResponse(
        "Interview date and time must be in the future",
        400,
      );
    }


    // ========================================================
    // FIND APPROVED APPLICATION
    //
    // Also verifies that the application belongs
    // to the logged-in employer.
    // ========================================================

    const application =
      await prisma.application.findFirst({
        where: {
          id: applicationId,

          status: "APPROVED",

          job: {
            employerId:
              Number(user.id),
          },
        },

        include: {
          seeker: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },

          job: {
            select: {
              id: true,
              title: true,
              company: true,
              location: true,
            },
          },
        },
      });


    if (!application) {
      return errorResponse(
        "Approved application not found",
        404,
      );
    }


    // ========================================================
    // CHECK EXISTING INTERVIEW
    // ========================================================

    const existingInterview =
      await prisma.interview.findFirst({
        where: {
          applicationId:
            application.id,

          employerId:
            Number(user.id),
        },

        orderBy: {
          scheduledAt: "desc",
        },
      });


    // ========================================================
    // IF ALREADY SCHEDULED
    //
    // UPDATE THE EXISTING INTERVIEW INSTEAD OF
    // RETURNING 409.
    //
    // This is what makes "Schedule again" work.
    // ========================================================

    if (existingInterview) {
      const updatedInterview =
        await prisma.interview.update({
          where: {
            id:
              existingInterview.id,
          },

          data: {
            scheduledAt,

            status:
              "SCHEDULED",
          },

          include: {
            seeker: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },

            job: {
              select: {
                id: true,
                title: true,
                company: true,
                location: true,
              },
            },

            application: {
              select: {
                id: true,
                status: true,
              },
            },
          },
        });


      console.log(
        "[Interview Updated]",
        updatedInterview.id,
      );


      return successResponse(
        updatedInterview,
        200,
      );
    }


    // ========================================================
    // CREATE NEW INTERVIEW
    //
    // This runs only when no interview exists yet.
    // ========================================================

    const interview =
      await prisma.interview.create({
        data: {
          scheduledAt,

          status:
            "SCHEDULED",

          employerId:
            Number(user.id),

          seekerId:
            application.seekerId,

          applicationId:
            application.id,

          jobId:
            application.jobId,
        },

        include: {
          seeker: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },

          job: {
            select: {
              id: true,
              title: true,
              company: true,
              location: true,
            },
          },

          application: {
            select: {
              id: true,
              status: true,
            },
          },
        },
      });


    console.log(
      "[Interview Created]",
      interview.id,
    );


    return successResponse(
      interview,
      201,
    );

  } catch (error) {
    console.error(
      "[Interviews POST]",
      error,
    );

    return errorResponse(
      "Unable to schedule interview",
      500,
    );
  }
}


// ============================================================
// PATCH - UPDATE EXISTING INTERVIEW
//
// Supports:
// PATCH /api/interviews
//
// body:
// {
//   applicationId: 21,
//   scheduledAt: "..."
// }
//
// This is included for proper update support.
// ============================================================

export async function PATCH(
  request,
) {
  const user = getAuthUser(
    request,
  );

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401,
    );
  }

  if (
    user.role !== "EMPLOYER"
  ) {
    return errorResponse(
      "Only employers can update interviews",
      403,
    );
  }

  try {
    const body =
      await request.json();

    const applicationId =
      Number(
        body.applicationId,
      );

    const interviewId =
      body.interviewId
        ? Number(body.interviewId)
        : null;

    const scheduledAt =
      new Date(
        body.scheduledAt,
      );


    // ========================================================
    // VALIDATION
    // ========================================================

    if (
      Number.isNaN(
        scheduledAt.getTime(),
      )
    ) {
      return errorResponse(
        "Valid interview date and time are required",
        400,
      );
    }

    if (
      scheduledAt.getTime() <=
      Date.now()
    ) {
      return errorResponse(
        "Interview date and time must be in the future",
        400,
      );
    }

    if (
      !applicationId &&
      !interviewId
    ) {
      return errorResponse(
        "Application ID or interview ID is required",
        400,
      );
    }


    // ========================================================
    // FIND EXISTING INTERVIEW
    // ========================================================

    let existingInterview = null;

    if (interviewId) {
      existingInterview =
        await prisma.interview.findFirst({
          where: {
            id: interviewId,

            employerId:
              Number(user.id),
          },
        });
    } else {
      existingInterview =
        await prisma.interview.findFirst({
          where: {
            applicationId,

            employerId:
              Number(user.id),
          },

          orderBy: {
            scheduledAt: "desc",
          },
        });
    }


    if (!existingInterview) {
      return errorResponse(
        "Interview not found",
        404,
      );
    }


    // ========================================================
    // VERIFY APPLICATION
    // ========================================================

    const application =
      await prisma.application.findFirst({
        where: {
          id:
            existingInterview.applicationId,

          status:
            "APPROVED",

          job: {
            employerId:
              Number(user.id),
          },
        },
      });


    if (!application) {
      return errorResponse(
        "Approved application not found",
        404,
      );
    }


    // ========================================================
    // UPDATE
    // ========================================================

    const updatedInterview =
      await prisma.interview.update({
        where: {
          id:
            existingInterview.id,
        },

        data: {
          scheduledAt,

          status:
            "SCHEDULED",
        },

        include: {
          seeker: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },

          job: {
            select: {
              id: true,
              title: true,
              company: true,
              location: true,
            },
          },

          application: {
            select: {
              id: true,
              status: true,
            },
          },
        },
      });


    console.log(
      "[Interview Updated via PATCH]",
      updatedInterview.id,
    );


    return successResponse(
      updatedInterview,
      200,
    );

  } catch (error) {
    console.error(
      "[Interviews PATCH]",
      error,
    );

    return errorResponse(
      "Unable to update interview",
      500,
    );
  }
}