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

export async function GET(request) {
  const user = getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  try {
    const userId = Number(user.id);

    if (
      !Number.isInteger(userId) ||
      userId <= 0
    ) {
      return errorResponse(
        "Invalid user",
        401
      );
    }

    const items = [];

    // =========================================================
    // SEEKER
    // =========================================================

    if (user.role === "SEEKER") {
      // =======================================================
      // APPLICATIONS
      // ONLY applications belonging to THIS seeker.
      // =======================================================

      const applications =
        await prisma.application.findMany({
          where: {
            seekerId: userId,
          },

          include: {
            job: {
              select: {
                title: true,
              },
            },
          },

          orderBy: {
            updatedAt: "desc",
          },

          take: 30,
        });

      for (const application of applications) {
        const status =
          String(
            application.status || ""
          ).toUpperCase();

        items.push({
          id:
            `seeker-${userId}-application-${application.id}-${status}`,

          title:
            `Application ${status.toLowerCase()}`,

          message:
            `${application.job.title} is currently ${status.toLowerCase()}.`,

          createdAt:
            application.updatedAt,

          kind:
            "application",

          href:
            "/applications",
        });
      }

      // =======================================================
      // MESSAGES
      // ONLY messages sent TO THIS seeker.
      // =======================================================

      const messages =
        await prisma.jobMessage.findMany({
          where: {
            recipientId: userId,
          },

          include: {
            sender: {
              select: {
                name: true,
              },
            },

            job: {
              select: {
                title: true,
              },
            },
          },

          orderBy: {
            createdAt: "desc",
          },

          take: 20,
        });

      for (const message of messages) {
        items.push({
          id:
            `seeker-${userId}-message-${message.id}`,

          title:
            `New message from ${
              message.sender?.name ||
              "Employer"
            }`,

          message:
            `About ${
              message.job?.title ||
              "your application"
            }`,

          createdAt:
            message.createdAt,

          kind:
            "message",

          href:
            "/messages",
        });
      }

      // =======================================================
      // INTERVIEWS
      // ONLY interviews belonging to THIS seeker.
      // =======================================================

      const interviews =
        await prisma.interview.findMany({
          where: {
            seekerId: userId,

            status:
              "SCHEDULED",
          },

          include: {
            employer: {
              select: {
                name: true,
              },
            },

            job: {
              select: {
                title: true,
              },
            },
          },

          orderBy: {
            createdAt: "desc",
          },

          take: 20,
        });

      for (const interview of interviews) {
        items.push({
          id:
            `seeker-${userId}-interview-${interview.id}`,

          title:
            "Interview scheduled",

          message:
            `${
              interview.job?.title ||
              "Job"
            } interview has been scheduled by ${
              interview.employer?.name ||
              "the employer"
            }.`,

          createdAt:
            interview.createdAt,

          kind:
            "interview",

          href:
            "/jobs/interviews",
        });
      }
    }

    // =========================================================
    // EMPLOYER
    // =========================================================

    else if (user.role === "EMPLOYER") {
      // =======================================================
      // APPLICATIONS
      //
      // ONLY applications for jobs owned by THIS employer.
      // =======================================================

      const applications =
        await prisma.application.findMany({
          where: {
            job: {
              employerId: userId,
            },
          },

          include: {
            seeker: {
              select: {
                name: true,
              },
            },

            job: {
              select: {
                title: true,
              },
            },
          },

          orderBy: {
            createdAt: "desc",
          },

          take: 30,
        });

      for (const application of applications) {
        items.push({
          id:
            `employer-${userId}-application-${application.id}`,

          title:
            "New application",

          message:
            `${
              application.seeker?.name ||
              "A seeker"
            } applied for ${
              application.job?.title ||
              "your job"
            }.`,

          createdAt:
            application.createdAt,

          kind:
            "application",

          href:
            "/applications",
        });
      }

      // =======================================================
      // MESSAGES
      //
      // ONLY messages sent TO THIS employer.
      // =======================================================

      const messages =
        await prisma.jobMessage.findMany({
          where: {
            recipientId: userId,
          },

          include: {
            sender: {
              select: {
                name: true,
              },
            },

            job: {
              select: {
                title: true,
              },
            },
          },

          orderBy: {
            createdAt: "desc",
          },

          take: 20,
        });

      for (const message of messages) {
        items.push({
          id:
            `employer-${userId}-message-${message.id}`,

          title:
            `New message from ${
              message.sender?.name ||
              "Seeker"
            }`,

          message:
            `About ${
              message.job?.title ||
              "your job"
            }`,

          createdAt:
            message.createdAt,

          kind:
            "message",

          href:
            "/messages",
        });
      }

      // =======================================================
      // IMPORTANT
      //
      // NO INTERVIEW NOTIFICATIONS FOR EMPLOYERS.
      //
      // Interview notifications belong to the seeker.
      // =======================================================
    }

    // =========================================================
    // UNKNOWN ROLE
    // =========================================================

    else {
      return successResponse(
        [],
        200
      );
    }

    // =========================================================
    // SORT NEWEST FIRST
    // =========================================================

    items.sort(
      (a, b) =>
        new Date(
          b.createdAt
        ).getTime() -
        new Date(
          a.createdAt
        ).getTime()
    );

    // =========================================================
    // RETURN ONLY LATEST 50
    // =========================================================

    return successResponse(
      items.slice(0, 50),
      200
    );
  } catch (error) {
    console.error(
      "[Notifications GET]",
      error
    );

    return errorResponse(
      "Unable to load notifications",
      500
    );
  }
}