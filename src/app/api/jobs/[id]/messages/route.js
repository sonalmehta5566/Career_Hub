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

/*
 * =========================================================
 * HELPERS
 * =========================================================
 */

function toJobId(id) {
  const jobId =
    Number.parseInt(
      String(id),
      10
    );

  return Number.isInteger(
    jobId
  ) && jobId > 0
    ? jobId
    : null;
}

async function findJob(jobId) {
  return prisma.job.findUnique({
    where: {
      id: jobId,
    },

    select: {
      id: true,
      employerId: true,
    },
  });
}

/*
 * =========================================================
 * GET
 * =========================================================
 */

export async function GET(
  request,
  { params }
) {
  try {
    const { id } =
      await params;

    const jobId =
      toJobId(id);

    if (!jobId) {
      return errorResponse(
        "Invalid job ID",
        400
      );
    }

    const user =
      getAuthUser(
        request
      );

    if (!user) {
      return errorResponse(
        "UNAUTHORIZED",
        401
      );
    }

    if (
      user.role !== "SEEKER" &&
      user.role !== "EMPLOYER"
    ) {
      return errorResponse(
        "FORBIDDEN",
        403
      );
    }

    const userId =
      Number(user.id);

    const job =
      await findJob(
        jobId
      );

    if (!job) {
      return errorResponse(
        "Job does not exist",
        404
      );
    }

    const where = {
      jobId,
    };

    /*
     * EMPLOYER
     */

    if (
      user.role ===
      "EMPLOYER"
    ) {
      if (
        Number(
          job.employerId
        ) !== userId
      ) {
        return errorResponse(
          "FORBIDDEN: Can only view messages for your jobs",
          403
        );
      }

      where.OR = [
        {
          senderId:
            userId,

          deletedBySender:
            false,
        },

        {
          recipientId:
            userId,

          deletedByRecipient:
            false,
        },
      ];
    }

    /*
     * SEEKER
     */

    if (
      user.role ===
      "SEEKER"
    ) {
      where.OR = [
        {
          senderId:
            userId,

          deletedBySender:
            false,
        },

        {
          recipientId:
            userId,

          deletedByRecipient:
            false,
        },
      ];
    }

    const messages =
      await prisma.jobMessage.findMany(
        {
          where,

          orderBy: {
            createdAt:
              "asc",
          },

          include: {
            job: {
              select: {
                id: true,
                title: true,
                company: true,
                department: true,
                departmentHeadName:
                  true,
                employerId:
                  true,
              },
            },

            sender: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
              },
            },

            recipient: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
              },
            },
          },
        }
      );

    return successResponse(
      {
        data:
          messages,

        messages,
      },
      200
    );
  } catch (err) {
    console.error(
      "[Job Messages GET Error]",
      err
    );

    return errorResponse(
      `Error loading messages: ${
        err?.message ||
        String(err)
      }`,
      500
    );
  }
}

/*
 * =========================================================
 * POST
 * =========================================================
 *
 * Supports:
 *
 * 1. Normal messaging
 * 2. DELETE_CONVERSATION
 *
 * Normal body:
 *
 * {
 *   content,
 *   recipientId
 * }
 * =========================================================
 */

export async function POST(
  request,
  { params }
) {
  try {
    const { id } =
      await params;

    const jobId =
      toJobId(id);

    if (!jobId) {
      return errorResponse(
        "Invalid job ID",
        400
      );
    }

    const user =
      getAuthUser(
        request
      );

    if (!user) {
      return errorResponse(
        "UNAUTHORIZED",
        401
      );
    }

    if (
      user.role !== "SEEKER" &&
      user.role !== "EMPLOYER"
    ) {
      return errorResponse(
        "FORBIDDEN",
        403
      );
    }

    let body;

    try {
      body =
        await request.json();
    } catch {
      return errorResponse(
        "Invalid JSON payload",
        400
      );
    }

    /*
     * =======================================================
     * DELETE CONVERSATION
     * =======================================================
     *
     * Deletion is per-user.
     *
     * The other person keeps their messages.
     */

    if (
      body?.action ===
      "DELETE_CONVERSATION"
    ) {
      const conversationWith =
        Number(
          body?.conversationWith
        );

      if (
        !Number.isInteger(
          conversationWith
        ) ||
        conversationWith <= 0
      ) {
        return errorResponse(
          "conversationWith is required",
          400
        );
      }

      if (
        conversationWith ===
        Number(user.id)
      ) {
        return errorResponse(
          "Invalid conversation participant",
          400
        );
      }

      const job =
        await findJob(
          jobId
        );

      if (!job) {
        return errorResponse(
          "Job does not exist",
          404
        );
      }

      /*
       * Employer can only delete
       * conversations belonging
       * to their own job.
       */

      if (
        user.role ===
          "EMPLOYER" &&
        Number(
          job.employerId
        ) !==
          Number(user.id)
      ) {
        return errorResponse(
          "FORBIDDEN",
          403
        );
      }

      /*
       * Verify conversation exists.
       */

      const conversation =
        await prisma.jobMessage.findFirst(
          {
            where: {
              jobId,

              OR: [
                {
                  senderId:
                    Number(
                      user.id
                    ),

                  recipientId:
                    conversationWith,
                },

                {
                  senderId:
                    conversationWith,

                  recipientId:
                    Number(
                      user.id
                    ),
                },
              ],
            },

            select: {
              id: true,
            },
          }
        );

      if (!conversation) {
        return errorResponse(
          "Conversation does not exist",
          404
        );
      }

      /*
       * Current user's sent messages.
       */

      await prisma.jobMessage.updateMany(
        {
          where: {
            jobId,

            senderId:
              Number(
                user.id
              ),

            recipientId:
              conversationWith,
          },

          data: {
            deletedBySender:
              true,
          },
        }
      );

      /*
       * Current user's received messages.
       */

      await prisma.jobMessage.updateMany(
        {
          where: {
            jobId,

            senderId:
              conversationWith,

            recipientId:
              Number(
                user.id
              ),
          },

          data: {
            deletedByRecipient:
              true,
          },
        }
      );

      return successResponse(
        {
          message:
            "Conversation deleted for this user.",
        },
        200
      );
    }

    /*
     * =======================================================
     * NORMAL MESSAGE
     * =======================================================
     */

    const content =
      typeof body?.content ===
      "string"
        ? body.content.trim()
        : "";

    const recipientId =
      Number(
        body?.recipientId
      );

    if (!content) {
      return errorResponse(
        "Message content is required",
        400
      );
    }

    if (
      content.length >
      5000
    ) {
      return errorResponse(
        "Message cannot exceed 5000 characters",
        400
      );
    }

    if (
      !Number.isInteger(
        recipientId
      ) ||
      recipientId <= 0
    ) {
      return errorResponse(
        "Valid recipient ID is required",
        400
      );
    }

    if (
      recipientId ===
      Number(user.id)
    ) {
      return errorResponse(
        "Invalid recipient",
        400
      );
    }

    /*
     * =======================================================
     * LOAD JOB
     * =======================================================
     */

    const job =
      await prisma.job.findUnique(
        {
          where: {
            id: jobId,
          },

          select: {
            id: true,
            employerId:
              true,
          },
        }
      );

    if (!job) {
      return errorResponse(
        "Job does not exist",
        404
      );
    }

    /*
     * =======================================================
     * SEEKER
     *
     * A seeker may only message the employer
     * who owns this job.
     * =======================================================
     */

    if (
      user.role ===
      "SEEKER"
    ) {
      if (
        recipientId !==
        Number(
          job.employerId
        )
      ) {
        return errorResponse(
          "You can only message this job's employer",
          403
        );
      }

      const employer =
        await prisma.user.findUnique(
          {
            where: {
              id:
                recipientId,
            },

            select: {
              id: true,
              name: true,
              email: true,
              role: true,
            },
          }
        );

      if (
        !employer ||
        employer.role !==
          "EMPLOYER"
      ) {
        return errorResponse(
          "Recipient must be the employer",
          400
        );
      }
    }

    /*
     * =======================================================
     * EMPLOYER
     *
     * Employer must own the job.
     *
     * IMPORTANT:
     *
     * The employer is now allowed to start a NEW
     * conversation. We intentionally do NOT require
     * a previous seeker message.
     * =======================================================
     */

    if (
      user.role ===
      "EMPLOYER"
    ) {
      if (
        Number(
          job.employerId
        ) !==
        Number(user.id)
      ) {
        return errorResponse(
          "FORBIDDEN: You can only message candidates for your own jobs",
          403
        );
      }

      const seeker =
        await prisma.user.findUnique(
          {
            where: {
              id:
                recipientId,
            },

            select: {
              id: true,
              name: true,
              email: true,
              role: true,
            },
          }
        );

      if (
        !seeker ||
        seeker.role !==
          "SEEKER"
      ) {
        return errorResponse(
          "Recipient must be a seeker",
          400
        );
      }

      /*
       * NO "existingThread" restriction here.
       *
       * Employer can send the first message.
       */
    }

    /*
     * =======================================================
     * CREATE MESSAGE
     * =======================================================
     */

    const message =
      await prisma.jobMessage.create(
        {
          data: {
            content,

            senderId:
              Number(
                user.id
              ),

            recipientId,

            jobId,

            /*
             * Explicitly restore visibility if this pair
             * previously had messages hidden for this user.
             *
             * This makes the behavior closer to WhatsApp:
             * after deleting your local copy, sending a new
             * message starts the conversation again for you.
             */
            deletedBySender:
              false,

            deletedByRecipient:
              false,
          },

          include: {
            job: {
              select: {
                id: true,
                title: true,
                company: true,
                department: true,
                departmentHeadName:
                  true,
                employerId:
                  true,
              },
            },

            sender: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
              },
            },

            recipient: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
              },
            },
          },
        }
      );

    return successResponse(
      {
        data:
          message,

        message:
          "Message sent successfully",
      },
      201
    );
  } catch (err) {
    console.error(
      "[Job Messages POST Error]",
      err
    );

    return errorResponse(
      `Error sending message: ${
        err?.message ||
        String(err)
      }`,
      500
    );
  }
}