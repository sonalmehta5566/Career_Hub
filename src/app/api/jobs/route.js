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

const ALLOWED_JOB_TYPES = new Set([
  "FULL_TIME",
  "PART_TIME",
  "INTERNSHIP",
  "CONTRACT",
]);

/*
 * =========================================================
 * GET /api/jobs
 *
 * SEEKER
 *   GET /api/jobs
 *   -> Returns all jobs.
 *
 * EMPLOYER
 *   GET /api/jobs?mine=true
 *   -> Returns only logged-in employer jobs.
 * =========================================================
 */

export async function GET(request) {
  const user =
    getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  try {
    const {
      searchParams,
    } = new URL(
      request.url
    );

    const mine =
      searchParams.get(
        "mine"
      ) === "true";

    /*
     * =======================================================
     * SEEKER
     * =======================================================
     */

    if (
      user.role ===
      "SEEKER"
    ) {
      const jobs =
        await prisma.job.findMany({
          include: {
            employer: {
              select: {
                id: true,
                email: true,
                name: true,
                companyName: true,
                companyWebsite: true,
                companyLocation: true,
                companyAbout: true,
              },
            },

            _count: {
              select: {
                applications: true,
              },
            },
          },

          orderBy: {
            createdAt: "desc",
          },
        });

      const formattedJobs =
        jobs.map(
          (job) => ({
            id:
              job.id,

            title:
              job.title,

            description:
              job.description,

            company:
              job.company ||
              job.employer
                ?.companyName ||
              job.employer
                ?.name ||
              "Company",

            location:
              job.location,

            salary:
              job.salary,

            type:
              job.type,

            deadline:
              job.deadline,

            contactPhone:
              job.contactPhone ||
              "",

            contactEmail:
              job.employer
                ?.email ||
              "",

            department:
              job.department ||
              "",

            departmentHeadName:
              job.departmentHeadName ||
              "",

            applicationCount:
              job._count
                ?.applications ||
              0,

            employerId:
              job.employerId,

            employer: {
              id:
                job.employer
                  ?.id ||
                null,

              name:
                job.employer
                  ?.name ||
                "",

              email:
                job.employer
                  ?.email ||
                "",

              companyName:
                job.employer
                  ?.companyName ||
                "",

              companyWebsite:
                job.employer
                  ?.companyWebsite ||
                "",

              companyLocation:
                job.employer
                  ?.companyLocation ||
                "",

              companyAbout:
                job.employer
                  ?.companyAbout ||
                "",
            },

            createdAt:
              job.createdAt,

            updatedAt:
              job.updatedAt,
          })
        );

      return successResponse(
        formattedJobs,
        200
      );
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

      const where = {
        employerId,
      };

      const jobs =
        await prisma.job.findMany({
          where,

          include: {
            employer: {
              select: {
                id: true,
                email: true,
                name: true,
                companyName: true,
                companyWebsite: true,
                companyLocation: true,
                companyAbout: true,
              },
            },
          },

          orderBy: {
            createdAt: "desc",
          },
        });

      const jobIds =
        jobs.map(
          (job) =>
            Number(job.id)
        );

      const applicationCounts =
        jobIds.length > 0
          ? await prisma.application.groupBy(
              {
                by: [
                  "jobId",
                ],

                where: {
                  jobId: {
                    in: jobIds,
                  },

                  status:
                    "PENDING",
                },

                _count: {
                  _all: true,
                },
              }
            )
          : [];

      const applicationCountMap =
        new Map();

      for (
        const row of
          applicationCounts
      ) {
        applicationCountMap.set(
          Number(
            row.jobId
          ),
          Number(
            row._count
              ?._all ||
            0
          )
        );
      }

      const formattedJobs =
        jobs.map(
          (job) => ({
            id:
              job.id,

            title:
              job.title,

            description:
              job.description,

            company:
              job.company ||
              job.employer
                ?.companyName ||
              job.employer
                ?.name ||
              "Company",

            location:
              job.location,

            salary:
              job.salary,

            type:
              job.type,

            deadline:
              job.deadline,

            contactPhone:
              job.contactPhone ||
              "",

            contactEmail:
              job.employer
                ?.email ||
              "",

            department:
              job.department ||
              "",

            departmentHeadName:
              job.departmentHeadName ||
              "",

            applicationCount:
              applicationCountMap.get(
                Number(
                  job.id
                )
              ) || 0,

            employerId:
              job.employerId,

            employer: {
              id:
                job.employer
                  ?.id ||
                null,

              name:
                job.employer
                  ?.name ||
                "",

              email:
                job.employer
                  ?.email ||
                "",

              companyName:
                job.employer
                  ?.companyName ||
                "",

              companyWebsite:
                job.employer
                  ?.companyWebsite ||
                "",

              companyLocation:
                job.employer
                  ?.companyLocation ||
                "",

              companyAbout:
                job.employer
                  ?.companyAbout ||
                "",
            },

            createdAt:
              job.createdAt,

            updatedAt:
              job.updatedAt,
          })
        );

      return successResponse(
        formattedJobs,
        200
      );
    }

    return errorResponse(
      "FORBIDDEN",
      403
    );
  } catch (error) {
    console.error(
      "=================================================="
    );

    console.error(
      "[Jobs GET ERROR]"
    );

    console.error(
      "Name:",
      error?.name
    );

    console.error(
      "Code:",
      error?.code
    );

    console.error(
      "Message:",
      error?.message
    );

    console.error(
      "Meta:",
      error?.meta
    );

    console.error(
      "Full error:",
      error
    );

    console.error(
      "=================================================="
    );

    return errorResponse(
      error?.message ||
        "Unable to load jobs",
      500
    );
  }
}

/*
 * =========================================================
 * POST /api/jobs
 *
 * EMPLOYER CREATES NEW JOB
 * =========================================================
 */

export async function POST(request) {
  const user =
    getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  if (
    user.role !==
    "EMPLOYER"
  ) {
    return errorResponse(
      "Only employers can post jobs",
      403
    );
  }

  try {
    const body =
      await request.json();

    /*
     * =======================================================
     * READ FIELDS
     * =======================================================
     */

    const {
      title,
      description,
      company,
      location,
      salary,
      type,
      deadline,
      contactPhone,
      department,
      departmentHeadName,
    } = body;

    /*
     * =======================================================
     * CLEAN INPUT
     * =======================================================
     */

    const cleanTitle =
      typeof title === "string"
        ? title.trim()
        : "";

    const cleanDescription =
      typeof description === "string"
        ? description.trim()
        : "";

    const cleanCompany =
      typeof company === "string"
        ? company.trim()
        : "";

    const cleanLocation =
      typeof location === "string"
        ? location.trim()
        : "";

    const cleanPhone =
      typeof contactPhone === "string"
        ? contactPhone.trim()
        : "";

    /*
     * =======================================================
     * DEPARTMENT
     *
     * FREE TEXT.
     *
     * DO NOT:
     * - convert to uppercase
     * - compare against a list
     * =======================================================
     */

    const cleanDepartment =
      typeof department === "string"
        ? department.trim()
        : "";

    /*
     * =======================================================
     * DEPARTMENT HEAD
     * =======================================================
     */

    const cleanDepartmentHead =
      typeof departmentHeadName ===
      "string"
        ? departmentHeadName.trim()
        : "";

    /*
     * =======================================================
     * REQUIRED FIELDS
     * =======================================================
     */

    if (!cleanTitle) {
      return errorResponse(
        "Job title is required",
        400
      );
    }

    if (!cleanDescription) {
      return errorResponse(
        "Job description is required",
        400
      );
    }

    if (!cleanCompany) {
      return errorResponse(
        "Company name is required",
        400
      );
    }

    if (!cleanLocation) {
      return errorResponse(
        "Location is required",
        400
      );
    }

    if (!cleanDepartment) {
      return errorResponse(
        "Department name is required",
        400
      );
    }

    if (
      cleanDepartment.length >
      150
    ) {
      return errorResponse(
        "Department name must be 150 characters or less",
        400
      );
    }

    if (!cleanDepartmentHead) {
      return errorResponse(
        "Department head name is required",
        400
      );
    }

    if (
      cleanDepartmentHead.length >
      150
    ) {
      return errorResponse(
        "Department head name must be 150 characters or less",
        400
      );
    }

    /*
     * =======================================================
     * SALARY
     * =======================================================
     */

    const numericSalary =
      Number(salary);

    if (
      !Number.isFinite(
        numericSalary
      ) ||
      numericSalary < 0
    ) {
      return errorResponse(
        "Salary must be a valid number",
        400
      );
    }

    /*
     * =======================================================
     * JOB TYPE
     * =======================================================
     */

    const jobType =
      typeof type === "string" &&
      type.trim()
        ? type.trim().toUpperCase()
        : "FULL_TIME";

    if (
      !ALLOWED_JOB_TYPES.has(
        jobType
      )
    ) {
      return errorResponse(
        "Invalid job type",
        400
      );
    }

    /*
     * =======================================================
     * PHONE
     * =======================================================
     */

    if (!cleanPhone) {
      return errorResponse(
        "Contact phone number is required",
        400
      );
    }

    const phonePattern =
      /^[+]?[\d\s().-]{7,20}$/;

    if (
      !phonePattern.test(
        cleanPhone
      )
    ) {
      return errorResponse(
        "Please enter a valid contact phone number",
        400
      );
    }

    /*
     * =======================================================
     * DEADLINE
     * =======================================================
     */

    let parsedDeadline =
      null;

    if (
      deadline !== undefined &&
      deadline !== null &&
      deadline !== ""
    ) {
      parsedDeadline =
        new Date(
          deadline
        );

      if (
        Number.isNaN(
          parsedDeadline.getTime()
        )
      ) {
        return errorResponse(
          "Invalid application deadline",
          400
        );
      }
    }

    /*
     * =======================================================
     * VERIFY EMPLOYER
     * =======================================================
     */

    const employer =
      await prisma.user.findUnique({
        where: {
          id: Number(
            user.id
          ),
        },

        select: {
          id: true,
          email: true,
          name: true,
          companyName: true,
          role: true,
        },
      });

    if (!employer) {
      return errorResponse(
        "Employer account not found",
        404
      );
    }

    if (
      employer.role !==
      "EMPLOYER"
    ) {
      return errorResponse(
        "Only employers can post jobs",
        403
      );
    }

    /*
     * =======================================================
     * CREATE JOB
     * =======================================================
     */

    const job =
      await prisma.job.create({
        data: {
          title:
            cleanTitle,

          description:
            cleanDescription,

          company:
            cleanCompany,

          location:
            cleanLocation,

          salary:
            Math.round(
              numericSalary
            ),

          type:
            jobType,

          deadline:
            parsedDeadline,

          contactPhone:
            cleanPhone,

          /*
           * FREE TEXT DEPARTMENT
           */

          department:
            cleanDepartment,

          departmentHeadName:
            cleanDepartmentHead,

          employerId:
            Number(
              user.id
            ),
        },

        include: {
          employer: {
            select: {
              id: true,
              email: true,
              name: true,
              companyName: true,
              companyWebsite: true,
              companyLocation: true,
              companyAbout: true,
            },
          },
        },
      });

    /*
     * =======================================================
     * RESPONSE
     * =======================================================
     */

    const result = {
      id:
        job.id,

      title:
        job.title,

      description:
        job.description,

      company:
        job.company,

      location:
        job.location,

      salary:
        job.salary,

      type:
        job.type,

      deadline:
        job.deadline,

      contactPhone:
        job.contactPhone,

      contactEmail:
        job.employer
          ?.email ||
        "",

      department:
        job.department ||
        "",

      departmentHeadName:
        job.departmentHeadName ||
        "",

      applicationCount:
        0,

      employerId:
        job.employerId,

      employer: {
        id:
          job.employer
            ?.id ||
          null,

        name:
          job.employer
            ?.name ||
          "",

        email:
          job.employer
            ?.email ||
          "",

        companyName:
          job.employer
            ?.companyName ||
          "",

        companyWebsite:
          job.employer
            ?.companyWebsite ||
          "",

        companyLocation:
          job.employer
            ?.companyLocation ||
          "",

        companyAbout:
          job.employer
            ?.companyAbout ||
          "",
      },

      createdAt:
        job.createdAt,

      updatedAt:
        job.updatedAt,
    };

    return successResponse(
      result,
      201
    );
  } catch (error) {
    console.error(
      "=================================================="
    );

    console.error(
      "[Jobs POST ERROR]"
    );

    console.error(
      "Name:",
      error?.name
    );

    console.error(
      "Code:",
      error?.code
    );

    console.error(
      "Message:",
      error?.message
    );

    console.error(
      "Meta:",
      error?.meta
    );

    console.error(
      "Full error:",
      error
    );

    console.error(
      "=================================================="
    );

    return errorResponse(
      error?.message ||
        "Unable to create job",
      500
    );
  }
}