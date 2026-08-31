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
// CREATE / UPDATE NOTIFICATION RECORD
// ============================================================

async function ensureNotification({
  userId,
  kind,
  referenceKey,
  title,
  message,
  href,
  createdAt,
}) {
  return prisma.notification.upsert({
    where: {
      userId_referenceKey: {
        userId,
        referenceKey,
      },
    },

    update: {
      title,
      message,
      href,
    },

    create: {
      userId,
      kind,
      referenceKey,
      title,
      message,
      href,
      createdAt:
        createdAt || new Date(),
    },
  });
}

// ============================================================
// GET NOTIFICATIONS
// ============================================================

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

    // ========================================================
    // SEEKER
    // ========================================================

    if (user.role === "SEEKER") {
      // ------------------------------------------------------
      // APPLICATION NOTIFICATIONS
      // ------------------------------------------------------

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

        await ensureNotification({
          userId,

          kind: "application",

          referenceKey:
            `application-${application.id}-${status}`,

          title:
            `Application ${status.toLowerCase()}`,

          message:
            `${application.job.title} is currently ${status.toLowerCase()}.`,

          href:
            "/applications",

          createdAt:
            application.updatedAt,
        });
      }

      // ------------------------------------------------------
      // MESSAGE NOTIFICATIONS
      // ------------------------------------------------------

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
        await ensureNotification({
          userId,

          kind: "message",

          referenceKey:
            `message-${message.id}`,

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

          href:
            "/messages",

          createdAt:
            message.createdAt,
        });
      }

      // ------------------------------------------------------
      // INTERVIEW NOTIFICATIONS
      // ------------------------------------------------------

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
        await ensureNotification({
          userId,

          kind: "interview",

          referenceKey:
            `interview-${interview.id}`,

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

          href:
            "/jobs/interviews",

          createdAt:
            interview.createdAt,
        });
      }
    }

    // ========================================================
    // EMPLOYER
    // ========================================================

    else if (
      user.role === "EMPLOYER"
    ) {
      // ------------------------------------------------------
      // APPLICATION NOTIFICATIONS
      // ------------------------------------------------------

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
        await ensureNotification({
          userId,

          kind: "application",

          referenceKey:
            `application-${application.id}`,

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

          href:
            "/applications",

          createdAt:
            application.createdAt,
        });
      }

      // ------------------------------------------------------
      // MESSAGE NOTIFICATIONS
      // ------------------------------------------------------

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
        await ensureNotification({
          userId,

          kind: "message",

          referenceKey:
            `message-${message.id}`,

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

          href:
            "/messages",

          createdAt:
            message.createdAt,
        });
      }

      // ------------------------------------------------------
      // IMPORTANT
      // NO EMPLOYER INTERVIEW NOTIFICATION.
      // ------------------------------------------------------
    }

    else {
      return successResponse(
        [],
        200
      );
    }

    // ========================================================
    // GET PERSISTENT NOTIFICATIONS
    // ========================================================

    const notifications =
      await prisma.notification.findMany({
        where: {
          userId,
        },

        orderBy: {
          createdAt: "desc",
        },

        take: 50,
      });

    return successResponse(
      notifications,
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

// ============================================================
// PATCH - MARK READ
// ============================================================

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

    if (
      !Number.isInteger(userId) ||
      userId <= 0
    ) {
      return errorResponse(
        "Invalid user",
        401
      );
    }

    const body =
      await request.json();

    // ========================================================
    // MARK ALL AS READ
    // ========================================================

    if (
      body?.markAll === true
    ) {
      await prisma.notification.updateMany({
        where: {
          userId,

          isRead: false,
        },

        data: {
          isRead: true,
        },
      });

      return successResponse(
        {
          message:
            "All notifications marked as read",
        },
        200
      );
    }

    // ========================================================
    // MARK SINGLE AS READ
    // ========================================================

    const notificationId =
      Number(
        body?.id
      );

    if (
      !Number.isInteger(
        notificationId
      ) ||
      notificationId <= 0
    ) {
      return errorResponse(
        "Invalid notification ID",
        400
      );
    }

    const notification =
      await prisma.notification.findFirst({
        where: {
          id: notificationId,

          // CRITICAL:
          // A user can ONLY modify their
          // own notification.
          userId,
        },
      });

    if (!notification) {
      return errorResponse(
        "Notification not found",
        404
      );
    }

    const updated =
      await prisma.notification.update({
        where: {
          id: notification.id,
        },

        data: {
          isRead: true,
        },
      });

    return successResponse(
      updated,
      200
    );
  } catch (error) {
    console.error(
      "[Notifications PATCH]",
      error
    );

    return errorResponse(
      "Unable to update notification",
      500
    );
  }
}