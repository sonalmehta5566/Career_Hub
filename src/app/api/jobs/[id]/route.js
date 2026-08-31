import {
  errorResponse,
  successResponse,
} from "@/lib/api";

import { getAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const ALLOWED_JOB_TYPES = new Set([
  "FULL_TIME",
  "PART_TIME",
  "INTERNSHIP",
  "CONTRACT",
]);

/*
 * =========================================================
 * GET /api/jobs/[id]
 * =========================================================
 */

export async function GET(
  request,
  { params }
) {
  const { id } = await params;

  const jobId = Number(id);

  if (
    !Number.isInteger(jobId) ||
    jobId <= 0
  ) {
    return errorResponse(
      "Invalid job ID",
      400
    );
  }

  const user = getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  try {
    const job =
      await prisma.job.findUnique({
        where: {
          id: jobId,
        },

        include: {
          employer: {
            select: {
              id: true,
              name: true,
              email: true,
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
      });

    if (!job) {
      return errorResponse(
        "Job does not exist",
        404
      );
    }

    return successResponse(
      {
        id: job.id,

        title: job.title,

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
          job.contactPhone || "",

        department:
          job.department || "",

        departmentHeadName:
          job.departmentHeadName || "",

        employerId:
          job.employerId,

        applicationCount:
          job._count?.applications || 0,

        employer:
          job.employer,
        
        createdAt:
          job.createdAt,

        updatedAt:
          job.updatedAt,
      },
      200
    );
  } catch (error) {
    console.error(
      "[Jobs GET ID]",
      error
    );

    return errorResponse(
      "Unable to load job",
      500
    );
  }
}

/*
 * =========================================================
 * PUT /api/jobs/[id]
 *
 * Employer updates their own job.
 *
 * Department is FREE TEXT.
 * =========================================================
 */

export async function PUT(
  request,
  { params }
) {
  const { id } = await params;

  const jobId = Number(id);

  if (
    !Number.isInteger(jobId) ||
    jobId <= 0
  ) {
    return errorResponse(
      "Invalid job ID",
      400
    );
  }

  const user = getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  if (user.role !== "EMPLOYER") {
    return errorResponse(
      "Only employers can update jobs",
      403
    );
  }

  try {
    /*
     * =======================================================
     * FIND JOB
     * =======================================================
     */

    const existingJob =
      await prisma.job.findUnique({
        where: {
          id: jobId,
        },

        select: {
          id: true,
          employerId: true,
        },
      });

    if (!existingJob) {
      return errorResponse(
        "Job does not exist",
        404
      );
    }

    /*
     * =======================================================
     * OWNERSHIP
     * =======================================================
     */

    if (
      Number(existingJob.employerId) !==
      Number(user.id)
    ) {
      return errorResponse(
        "You can only update your own jobs",
        403
      );
    }

    const body =
      await request.json();

    /*
     * =======================================================
     * UPDATE DATA
     * =======================================================
     */

    const updateData = {};

    /*
     * TITLE
     */

    if (
      body.title !== undefined
    ) {
      const title =
        typeof body.title === "string"
          ? body.title.trim()
          : "";

      if (!title) {
        return errorResponse(
          "Job title is required",
          400
        );
      }

      updateData.title = title;
    }

    /*
     * DESCRIPTION
     */

    if (
      body.description !==
      undefined
    ) {
      const description =
        typeof body.description ===
        "string"
          ? body.description.trim()
          : "";

      if (!description) {
        return errorResponse(
          "Job description is required",
          400
        );
      }

      updateData.description =
        description;
    }

    /*
     * COMPANY
     *
     * Keep company tied to the employer account.
     */

    if (
      body.company !== undefined
    ) {
      const company =
        typeof body.company === "string"
          ? body.company.trim()
          : "";

      if (!company) {
        return errorResponse(
          "Company name is required",
          400
        );
      }

      updateData.company =
        company;
    }

    /*
     * LOCATION
     */

    if (
      body.location !== undefined
    ) {
      const location =
        typeof body.location ===
        "string"
          ? body.location.trim()
          : "";

      if (!location) {
        return errorResponse(
          "Location is required",
          400
        );
      }

      updateData.location =
        location;
    }

    /*
     * SALARY
     */

    if (
      body.salary !== undefined
    ) {
      const salary =
        Number(body.salary);

      if (
        !Number.isFinite(
          salary
        ) ||
        salary < 0
      ) {
        return errorResponse(
          "Salary must be a valid non-negative number",
          400
        );
      }

      updateData.salary =
        Math.round(salary);
    }

    /*
     * JOB TYPE
     */

    if (
      body.type !== undefined
    ) {
      const type =
        typeof body.type === "string"
          ? body.type
              .trim()
              .toUpperCase()
          : "";

      if (
        !ALLOWED_JOB_TYPES.has(
          type
        )
      ) {
        return errorResponse(
          "Invalid job type",
          400
        );
      }

      updateData.type = type;
    }

    /*
     * DEADLINE
     */

    if (
      body.deadline !== undefined
    ) {
      if (
        body.deadline === null ||
        body.deadline === ""
      ) {
        updateData.deadline =
          null;
      } else {
        const deadline =
          new Date(
            body.deadline
          );

        if (
          Number.isNaN(
            deadline.getTime()
          )
        ) {
          return errorResponse(
            "Invalid application deadline",
            400
          );
        }

        updateData.deadline =
          deadline;
      }
    }

    /*
     * CONTACT PHONE
     */

    if (
      body.contactPhone !==
      undefined
    ) {
      const contactPhone =
        typeof body.contactPhone ===
        "string"
          ? body.contactPhone.trim()
          : "";

      if (!contactPhone) {
        return errorResponse(
          "Contact phone number is required",
          400
        );
      }

      const phonePattern =
        /^[+]?[\d\s().-]{7,20}$/;

      if (
        !phonePattern.test(
          contactPhone
        )
      ) {
        return errorResponse(
          "Please enter a valid contact phone number",
          400
        );
      }

      updateData.contactPhone =
        contactPhone;
    }

    /*
     * =======================================================
     * DEPARTMENT
     *
     * FREE TEXT ONLY
     *
     * NO DROPDOWN
     * NO ALLOWED_DEPARTMENTS
     * NO UPPERCASE CONVERSION
     * =======================================================
     */

    if (
      body.department !==
      undefined
    ) {
      const department =
        typeof body.department ===
        "string"
          ? body.department.trim()
          : "";

      if (!department) {
        return errorResponse(
          "Department name is required",
          400
        );
      }

      if (
        department.length >
        150
      ) {
        return errorResponse(
          "Department name must be 150 characters or less",
          400
        );
      }

      updateData.department =
        department;
    }

    /*
     * =======================================================
     * DEPARTMENT HEAD
     * =======================================================
     */

    if (
      body.departmentHeadName !==
      undefined
    ) {
      const departmentHeadName =
        typeof body.departmentHeadName ===
        "string"
          ? body.departmentHeadName.trim()
          : "";

      if (
        !departmentHeadName
      ) {
        return errorResponse(
          "Department head name is required",
          400
        );
      }

      if (
        departmentHeadName.length >
        150
      ) {
        return errorResponse(
          "Department head name must be 150 characters or less",
          400
        );
      }

      updateData.departmentHeadName =
        departmentHeadName;
    }

    /*
     * =======================================================
     * UPDATE JOB
     * =======================================================
     */

    const updatedJob =
      await prisma.job.update({
        where: {
          id: jobId,
        },

        data: updateData,

        include: {
          employer: {
            select: {
              id: true,
              name: true,
              email: true,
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
      });

    return successResponse(
      {
        id:
          updatedJob.id,

        title:
          updatedJob.title,

        description:
          updatedJob.description,

        company:
          updatedJob.company,

        location:
          updatedJob.location,

        salary:
          updatedJob.salary,

        type:
          updatedJob.type,

        deadline:
          updatedJob.deadline,

        contactPhone:
          updatedJob.contactPhone ||
          "",

        department:
          updatedJob.department ||
          "",

        departmentHeadName:
          updatedJob.departmentHeadName ||
          "",

        employerId:
          updatedJob.employerId,

        applicationCount:
          updatedJob._count
            ?.applications ||
          0,

        employer:
          updatedJob.employer,

        createdAt:
          updatedJob.createdAt,

        updatedAt:
          updatedJob.updatedAt,
      },
      200
    );
  } catch (error) {
    console.error(
      "[Jobs PUT ID]",
      error
    );

    if (
      error?.code ===
      "P2025"
    ) {
      return errorResponse(
        "Job does not exist",
        404
      );
    }

    return errorResponse(
      error?.message ||
        "Unable to update job",
      500
    );
  }
}

/*
 * =========================================================
 * DELETE /api/jobs/[id]
 *
 * Employer deletes their own job.
 * =========================================================
 */

export async function DELETE(
  request,
  { params }
) {
  const { id } = await params;

  const jobId = Number(id);

  if (
    !Number.isInteger(jobId) ||
    jobId <= 0
  ) {
    return errorResponse(
      "Invalid job ID",
      400
    );
  }

  const user = getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  if (user.role !== "EMPLOYER") {
    return errorResponse(
      "Only employers can delete jobs",
      403
    );
  }

  try {
    /*
     * =======================================================
     * FIND JOB
     * =======================================================
     */

    const existingJob =
      await prisma.job.findUnique({
        where: {
          id: jobId,
        },

        select: {
          id: true,
          employerId: true,
        },
      });

    if (!existingJob) {
      return errorResponse(
        "Job does not exist",
        404
      );
    }

    /*
     * =======================================================
     * OWNERSHIP
     * =======================================================
     */

    if (
      Number(existingJob.employerId) !==
      Number(user.id)
    ) {
      return errorResponse(
        "You can only delete your own jobs",
        403
      );
    }

    /*
     * =======================================================
     * DELETE
     *
     * Prisma relations in your schema use onDelete:
     * Cascade, so related applications/messages/
     * interviews are removed appropriately.
     * =======================================================
     */

    await prisma.job.delete({
      where: {
        id: jobId,
      },
    });

    return successResponse(
      {
        deleted: true,
        id: jobId,
        message:
          "Job deleted successfully",
      },
      200
    );
  } catch (error) {
    console.error(
      "[Jobs DELETE ID]",
      error
    );

    if (
      error?.code ===
      "P2025"
    ) {
      return errorResponse(
        "Job does not exist",
        404
      );
    }

    return errorResponse(
      error?.message ||
        "Unable to delete job",
      500
    );
  }
}