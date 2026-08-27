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
 * MESSAGE INCLUDE
 * =========================================================
 */

const messageInclude = {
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
};

/*
 * =========================================================
 * GET MESSAGES
 * =========================================================
 *
 * SEEKER:
 *   All messages involving the seeker.
 *
 * EMPLOYER:
 *   All messages belonging to the employer's jobs.
 *
 * Deleted messages are hidden only from the person who
 * deleted them.
 * =========================================================
 */

export async function GET(
  request
) {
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

  const userId =
    Number(user.id);

  if (
    !Number.isInteger(
      userId
    ) ||
    userId <= 0
  ) {
    return errorResponse(
      "Invalid user",
      401
    );
  }

  try {
    let where;

    /*
     * =======================================================
     * EMPLOYER
     * =======================================================
     */

    if (
      user.role ===
      "EMPLOYER"
    ) {
      where = {
        job: {
          employerId:
            userId,
        },

        OR: [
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
        ],
      };
    }

    /*
     * =======================================================
     * SEEKER
     * =======================================================
     */

    else if (
      user.role ===
      "SEEKER"
    ) {
      where = {
        OR: [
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
        ],
      };
    }

    else {
      return errorResponse(
        "FORBIDDEN",
        403
      );
    }

    /*
     * =======================================================
     * OPTIONAL JOB FILTER
     * =======================================================
     */

    const {
      searchParams,
    } = new URL(
      request.url
    );

    const rawJobId =
      searchParams.get(
        "jobId"
      );

    if (rawJobId) {
      const jobId =
        Number(
          rawJobId
        );

      if (
        !Number.isInteger(
          jobId
        ) ||
        jobId <= 0
      ) {
        return errorResponse(
          "Invalid job ID",
          400
        );
      }

      where = {
        AND: [
          where,

          {
            jobId,
          },
        ],
      };
    }

    /*
     * =======================================================
     * LOAD
     * =======================================================
     */

    const messages =
      await prisma.jobMessage.findMany(
        {
          where,

          orderBy: {
            createdAt:
              "asc",
          },

          include:
            messageInclude,
        }
      );

    /*
     * =======================================================
     * RETURN
     * =======================================================
     */

    return successResponse(
      {
        messages,

        data:
          messages,

        count:
          messages.length,
      },
      200
    );
  } catch (err) {
    console.error(
      "[Messages GET]",
      err
    );

    return errorResponse(
      "Unable to load messages",
      500
    );
  }
}

/*
 * =========================================================
 * POST MESSAGE
 * =========================================================
 *
 * This endpoint is kept as a generic message endpoint.
 *
 * Body:
 *
 * {
 *   jobId,
 *   recipientId,
 *   content
 * }
 *
 * The job-specific endpoint is used by the UI for sending
 * because it also verifies the job ownership/participants.
 * =========================================================
 */

export async function POST(
  request
) {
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

  const userId =
    Number(user.id);

  if (
    !Number.isInteger(
      userId
    ) ||
    userId <= 0
  ) {
    return errorResponse(
      "Invalid user",
      401
    );
  }

  try {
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

    const jobId =
      Number(
        body?.jobId
      );

    const recipientId =
      Number(
        body?.recipientId
      );

    const content =
      typeof body?.content ===
      "string"
        ? body.content.trim()
        : "";

    /*
     * =======================================================
     * VALIDATION
     * =======================================================
     */

    if (
      !Number.isInteger(
        jobId
      ) ||
      jobId <= 0
    ) {
      return errorResponse(
        "Valid job ID is required",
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
      recipientId ===
      userId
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
     * =======================================================
     */

    if (
      user.role ===
      "SEEKER"
    ) {
      if (
        Number(
          job.employerId
        ) !==
        recipientId
      ) {
        return errorResponse(
          "You can only message this job's employer",
          403
        );
      }
    }

    /*
     * =======================================================
     * EMPLOYER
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
        userId
      ) {
        return errorResponse(
          "FORBIDDEN",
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
    }

    /*
     * =======================================================
     * CREATE
     * =======================================================
     */

    const message =
      await prisma.jobMessage.create(
        {
          data: {
            content,

            senderId:
              userId,

            recipientId,

            jobId,

            deletedBySender:
              false,

            deletedByRecipient:
              false,
          },

          include:
            messageInclude,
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
      "[Messages POST]",
      err
    );

    return errorResponse(
      `Unable to send message: ${
        err?.message ||
        String(err)
      }`,
      500
    );
  }
}

/*
 * =========================================================
 * DELETE
 * =========================================================
 *
 * Optional direct DELETE support.
 *
 * The current UI uses the job-specific POST action
 * DELETE_CONVERSATION, so this is an additional safe
 * endpoint rather than a replacement.
 *
 * Body:
 *
 * {
 *   recipientId,
 *   jobIds: [1, 2, 3]
 * }
 * =========================================================
 */

export async function DELETE(
  request
) {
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

  const userId =
    Number(user.id);

  if (
    !Number.isInteger(
      userId
    ) ||
    userId <= 0
  ) {
    return errorResponse(
      "Invalid user",
      401
    );
  }

  try {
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

    const recipientId =
      Number(
        body?.recipientId
      );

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
      userId
    ) {
      return errorResponse(
        "Invalid recipient",
        400
      );
    }

    const rawJobIds =
      Array.isArray(
        body?.jobIds
      )
        ? body.jobIds
        : [];

    const jobIds = [
      ...new Set(
        rawJobIds
          .map(
            (value) =>
              Number(value)
          )
          .filter(
            (value) =>
              Number.isInteger(
                value
              ) &&
              value > 0
          )
      ),
    ];

    if (
      jobIds.length ===
      0
    ) {
      return errorResponse(
        "At least one valid job ID is required",
        400
      );
    }

    /*
     * Verify jobs.
     */

    const jobs =
      await prisma.job.findMany(
        {
          where: {
            id: {
              in:
                jobIds,
            },
          },

          select: {
            id: true,
            employerId:
              true,
          },
        }
      );

    if (
      jobs.length !==
      jobIds.length
    ) {
      return errorResponse(
        "One or more jobs do not exist",
        404
      );
    }

    /*
     * Employer may delete only
     * their own job conversations.
     */

    if (
      user.role ===
      "EMPLOYER"
    ) {
      const unauthorized =
        jobs.find(
          (job) =>
            Number(
              job.employerId
            ) !==
            userId
        );

      if (unauthorized) {
        return errorResponse(
          "FORBIDDEN",
          403
        );
      }
    }

    /*
     * Hide current user's side only.
     */

    await prisma.jobMessage.updateMany(
      {
        where: {
          jobId: {
            in:
              jobIds,
          },

          OR: [
            {
              senderId:
                userId,

              recipientId:
                recipientId,
            },

            {
              senderId:
                recipientId,

              recipientId:
                userId,
            },
          ],
        },

        data: {
          /*
           * These flags are only changed for the
           * corresponding messages.
           *
           * A message sent by the current user is
           * hidden using deletedBySender.
           *
           * A message received by the current user
           * is hidden using deletedByRecipient.
           */
        },
      }
    );

    /*
     * updateMany above intentionally does not modify
     * either flag because sender/recipient need different
     * values. Do the two directions separately.
     */

    await prisma.jobMessage.updateMany(
      {
        where: {
          jobId: {
            in:
              jobIds,
          },

          senderId:
            userId,

          recipientId:
            recipientId,
        },

        data: {
          deletedBySender:
            true,
        },
      }
    );

    await prisma.jobMessage.updateMany(
      {
        where: {
          jobId: {
            in:
              jobIds,
          },

          senderId:
            recipientId,

          recipientId:
            userId,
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
  } catch (err) {
    console.error(
      "[Messages DELETE]",
      err
    );

    return errorResponse(
      "Unable to delete conversation",
      500
    );
  }
}