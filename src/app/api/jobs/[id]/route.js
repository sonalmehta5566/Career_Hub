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
 * GET PARTICULAR JOB
 * =========================================================
 */

export async function GET(
  request,
  { params }
) {
  const { id } = await params;

  const jobId = parseInt(id, 10);

  if (Number.isNaN(jobId)) {
    return errorResponse(
      "Invalid job ID",
      400
    );
  }

  const user =
    getAuthUser(request);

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
        message:
          "Job retrieved successfully",
        data: job,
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
 * UPDATE PARTICULAR JOB
 * =========================================================
 */

export async function PUT(
  request,
  { params }
) {
  const { id } = await params;

  const jobId = parseInt(id, 10);

  if (Number.isNaN(jobId)) {
    return errorResponse(
      "Invalid job ID",
      400
    );
  }

  const user =
    getAuthUser(request);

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
     * FIND JOB + VERIFY OWNERSHIP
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

    if (
      Number(existingJob.employerId) !==
      Number(user.id)
    ) {
      return errorResponse(
        "FORBIDDEN: You can only update your own jobs",
        403
      );
    }

    const body =
      await request.json();

    const updateData = {};

    /*
     * =======================================================
     * TITLE
     * =======================================================
     */

    if (
      typeof body.title ===
      "string"
    ) {
      const title =
        body.title.trim();

      if (!title) {
        return errorResponse(
          "Title cannot be empty",
          400
        );
      }

      updateData.title =
        title;
    }

    /*
     * =======================================================
     * DESCRIPTION
     * =======================================================
     */

    if (
      typeof body.description ===
      "string"
    ) {
      const description =
        body.description.trim();

      if (!description) {
        return errorResponse(
          "Description cannot be empty",
          400
        );
      }

      updateData.description =
        description;
    }

    /*
     * =======================================================
     * COMPANY
     *
     * Always take company from the authenticated
     * employer account rather than trusting the browser.
     * =======================================================
     */

    const employer =
      await prisma.user.findUnique({
        where: {
          id: Number(user.id),
        },

        select: {
          id: true,
          role: true,
          name: true,
          companyName: true,
        },
      });

    if (!employer) {
      return errorResponse(
        "Employer account not found",
        404
      );
    }

    const registeredCompany =
      employer.companyName?.trim() ||
      employer.name?.trim() ||
      "";

    if (!registeredCompany) {
      return errorResponse(
        "Registered company name is missing",
        400
      );
    }

    /*
     * Keep company synchronized with the registered
     * employer account.
     */

    updateData.company =
      registeredCompany;

    /*
     * =======================================================
     * LOCATION
     * =======================================================
     */

    if (
      typeof body.location ===
      "string"
    ) {
      const location =
        body.location.trim();

      if (!location) {
        return errorResponse(
          "Location cannot be empty",
          400
        );
      }

      updateData.location =
        location;
    }

    /*
     * =======================================================
     * SALARY
     * =======================================================
     */

    if (
      body.salary !==
      undefined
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
     * =======================================================
     * JOB TYPE
     * =======================================================
     */

    if (
      typeof body.type ===
      "string"
    ) {
      const type =
        body.type.toUpperCase();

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

      updateData.type =
        type;
    }

    /*
     * =======================================================
     * DEADLINE
     * =======================================================
     */

    if (
      body.deadline !==
      undefined
    ) {
      /*
       * Allow the employer to remove the deadline.
       */

      if (
        body.deadline ===
        null ||
        body.deadline ===
        ""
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
     * =======================================================
     * CONTACT PHONE
     * =======================================================
     */

    if (
      body.contactPhone !==
      undefined
    ) {
      const contactPhone =
        String(
          body.contactPhone || ""
        ).trim();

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
     * =======================================================
     */

    if (
      body.department !==
      undefined
    ) {
      const department =
        String(
          body.department || ""
        ).trim().toUpperCase();

      if (
        !ALLOWED_DEPARTMENTS.has(
          department
        )
      ) {
        return errorResponse(
          "Invalid department",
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
        String(
          body.departmentHeadName ||
            ""
        ).trim();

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
     * ENSURE DEPARTMENT + HEAD ARE PRESENT
     * =======================================================
     *
     * Because your current posting form requires both,
     * make sure an edit cannot accidentally remove them.
     */

    if (
      updateData.department ===
      undefined ||
      updateData.departmentHeadName ===
      undefined
    ) {
      const currentJob =
        await prisma.job.findUnique({
          where: {
            id: jobId,
          },

          select: {
            department: true,
            departmentHeadName: true,
          },
        });

      if (
        updateData.department ===
          undefined &&
        currentJob?.department
      ) {
        updateData.department =
          currentJob.department;
      }

      if (
        updateData.departmentHeadName ===
          undefined &&
        currentJob?.departmentHeadName
      ) {
        updateData.departmentHeadName =
          currentJob.departmentHeadName;
      }
    }

    /*
     * =======================================================
     * UPDATE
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
        },
      });

    return successResponse(
      {
        message:
          "Job updated successfully",
        data: updatedJob,
      },
      200
    );
  } catch (error) {
    console.error(
      "[Jobs PUT]",
      error
    );

    return errorResponse(
      "Unable to update job",
      500
    );
  }
}

/*
 * =========================================================
 * DELETE PARTICULAR JOB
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
      "Invalid job ID",
      400
    );
  }

  const user =
    getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  if (user.role !== "EMPLOYER") {
    return errorResponse(
      "FORBIDDEN",
      403
    );
  }

  try {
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

    if (
      Number(existingJob.employerId) !==
      Number(user.id)
    ) {
      return errorResponse(
        "FORBIDDEN: You can only delete your own jobs",
        403
      );
    }

    const deletedJob =
      await prisma.job.delete({
        where: {
          id: jobId,
        },
      });

    return successResponse(
      {
        message:
          "Job deleted successfully",
        data: deletedJob,
      },
      200
    );
  } catch (error) {
    console.error(
      "[Jobs DELETE]",
      error
    );

    return errorResponse(
      "Unable to delete job",
      500
    );
  }
}