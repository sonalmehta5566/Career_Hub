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

const ALLOWED_DEPARTMENTS = new Set([
  "CYBERSECURITY",
  "SOFTWARE_DEVELOPMENT",
  "NETWORKING",
  "DATA_ANALYTICS",
  "CLOUD_COMPUTING",
  "DEVOPS",
  "MARKETING",
  "HUMAN_RESOURCES",
  "OTHER",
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

            /*
             * Keep department information
             * available to the seeker side.
             */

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

            /*
             * IMPORTANT:
             * Return the saved department values.
             */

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
     * READ ALL FIELDS
     *
     * IMPORTANT:
     * department and departmentHeadName were previously
     * missing here. That was the reason they were not saved.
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
     * REQUIRED FIELDS
     * =======================================================
     */

    if (
      !title ||
      !description ||
      !company ||
      !location ||
      salary ===
        undefined ||
      salary === null ||
      !contactPhone ||
      !department ||
      !departmentHeadName
    ) {
      return errorResponse(
        "Title, description, company, location, salary, contact phone, department, and department head are required",
        400
      );
    }

    /*
     * =======================================================
     * CLEAN INPUT
     * =======================================================
     */

    const cleanTitle =
      String(
        title
      ).trim();

    const cleanDescription =
      String(
        description
      ).trim();

    const cleanCompany =
      String(
        company
      ).trim();

    const cleanLocation =
      String(
        location
      ).trim();

    const cleanPhone =
      String(
        contactPhone
      ).trim();

    const cleanDepartment =
      String(
        department
      )
        .trim()
        .toUpperCase();

    const cleanDepartmentHead =
      String(
        departmentHeadName
      ).trim();

    /*
     * =======================================================
     * VALIDATE TEXT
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

    /*
     * =======================================================
     * DEPARTMENT
     * =======================================================
     */

    if (
      !ALLOWED_DEPARTMENTS.has(
        cleanDepartment
      )
    ) {
      return errorResponse(
        "Invalid department",
        400
      );
    }

    /*
     * =======================================================
     * DEPARTMENT HEAD
     * =======================================================
     */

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
      String(
        type ||
          "FULL_TIME"
      )
        .trim()
        .toUpperCase();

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

    if (deadline) {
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
      await prisma.user.findUnique(
        {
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
        }
      );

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
     *
     * IMPORTANT:
     * These two fields are now actually persisted:
     *
     * department
     * departmentHeadName
     * =======================================================
     */

    const job =
      await prisma.job.create(
        {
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
        }
      );

    /*
     * =======================================================
     * RETURN CREATED JOB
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

      /*
       * Return department values immediately too.
       */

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