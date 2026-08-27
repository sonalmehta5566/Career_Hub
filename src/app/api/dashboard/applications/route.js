import {
  errorResponse,
  successResponse,
} from "@/lib/api";

import { getAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

/*
 * =========================================================
 * GET /api/dashboard/applications
 *
 * SEEKER:
 *   -> only the seeker's applications
 *
 * EMPLOYER:
 *   -> applications for all of the employer's jobs
 *
 * EMPLOYER:
 *   ?jobId=123
 *   -> ONLY applications for job 123
 *
 * DEPARTMENT INFORMATION:
 *   department
 *   departmentHeadName
 *
 * These fields come directly from the Job record created
 * when the employer posted the job.
 * =========================================================
 */

export async function GET(request) {
  const user = getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  try {
    const url = new URL(
      request.url
    );

    const jobIdParam =
      url.searchParams.get(
        "jobId"
      );

    /*
     * =======================================================
     * SEEKER
     * =======================================================
     */

    if (user.role === "SEEKER") {
      const seekerId =
        Number(user.id);

      if (
        !Number.isInteger(
          seekerId
        ) ||
        seekerId <= 0
      ) {
        return errorResponse(
          "Invalid seeker account",
          400
        );
      }

      const applications =
        await prisma.application.findMany({
          where: {
            seekerId,
          },

          include: {
            job: {
              select: {
                id: true,
                title: true,
                description: true,
                company: true,
                location: true,
                salary: true,
                type: true,
                deadline: true,

                department: true,
                departmentHeadName: true,
              },
            },
          },

          orderBy: {
            createdAt: "desc",
          },
        });

      return successResponse(
        applications,
        200
      );
    }

    /*
     * =======================================================
     * EMPLOYER
     * =======================================================
     */

    if (user.role !== "EMPLOYER") {
      return errorResponse(
        "FORBIDDEN",
        403
      );
    }

    const employerId =
      Number(user.id);

    if (
      !Number.isInteger(
        employerId
      ) ||
      employerId <= 0
    ) {
      return errorResponse(
        "Invalid employer account",
        400
      );
    }

    /*
     * =======================================================
     * BASE FILTER
     *
     * Only applications belonging to jobs owned by the
     * currently authenticated employer are returned.
     * =======================================================
     */

    const where = {
      job: {
        employerId,
      },
    };

    /*
     * =======================================================
     * SPECIFIC JOB FILTER
     * =======================================================
     */

    if (jobIdParam) {
      const jobId =
        Number(jobIdParam);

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

      /*
       * Verify that the job belongs to this employer.
       */

      const job =
        await prisma.job.findFirst({
          where: {
            id: jobId,
            employerId,
          },

          select: {
            id: true,
            title: true,
            company: true,
            department: true,
            departmentHeadName: true,
          },
        });

      if (!job) {
        return errorResponse(
          "Job not found or you are not authorized to view its applicants",
          403
        );
      }

      /*
       * Restrict applications to the selected job.
       */

      where.jobId = jobId;
    }

    /*
     * =======================================================
     * GET APPLICATIONS
     * =======================================================
     */

    const applications =
      await prisma.application.findMany({
        where,

        include: {
          seeker: {
            select: {
              id: true,
              name: true,
              email: true,

              skills: {
                select: {
                  id: true,
                  name: true,
                },

                orderBy: {
                  name: "asc",
                },
              },

              cvFileName: true,
              cvMimeType: true,
              cvSize: true,
            },
          },

          job: {
            select: {
              id: true,
              title: true,
              description: true,
              company: true,
              location: true,
              salary: true,
              type: true,
              deadline: true,

              /*
               * =================================================
               * IMPORTANT
               *
               * These values come directly from the job that
               * the employer posted.
               * =================================================
               */

              department: true,
              departmentHeadName: true,
            },
          },
        },

        orderBy: {
          createdAt: "desc",
        },
      });

    /*
     * =======================================================
     * NORMALIZE RESPONSE
     *
     * Keep the original fields and provide compatibility
     * aliases for the frontend.
     * =======================================================
     */

    const normalizedApplications =
      applications.map(
        (application) => {
          if (!application.job) {
            return application;
          }

          const department =
            typeof application.job.department ===
            "string"
              ? application.job.department.trim()
              : "";

          const departmentHeadName =
            typeof application.job
              .departmentHeadName ===
            "string"
              ? application.job.departmentHeadName.trim()
              : "";

          return {
            ...application,

            job: {
              ...application.job,

              department,

              departmentHeadName,

              departmentName:
                department,

              departmentHead:
                departmentHeadName,
            },
          };
        }
      );

    return successResponse(
      normalizedApplications,
      200
    );
  } catch (error) {
    console.error(
      "[Dashboard Applications GET]",
      error
    );

    return errorResponse(
      "Unable to load applications",
      500
    );
  }
}