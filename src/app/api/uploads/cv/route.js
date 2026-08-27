import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth";
import {
  successResponse,
  errorResponse,
} from "@/lib/api";

const MAX_FILE_SIZE =
  1024 * 1024 * 1024; // 1 GB

/*
 * =========================================================
 * POST
 *
 * Upload / replace seeker's PROFILE CV.
 *
 * IMPORTANT:
 *
 * This updates only User.cvData.
 *
 * Existing applications are NOT changed because each
 * application now has its own CV snapshot.
 * =========================================================
 */

export async function POST(request) {
  const user = getAuthUser(request);

  if (!user) {
    return errorResponse(
      "UNAUTHORIZED",
      401
    );
  }

  if (user.role !== "SEEKER") {
    return errorResponse(
      "Only job seekers can upload CVs",
      403
    );
  }

  try {
    const formData =
      await request.formData();

    const file =
      formData.get("file");

    /*
     * =======================================================
     * FILE VALIDATION
     * =======================================================
     */

    if (
      !file ||
      typeof file === "string"
    ) {
      return errorResponse(
        "PDF CV file is required",
        400
      );
    }

    const fileName =
      file.name || "cv.pdf";

    const mimeType =
      file.type || "";

    const fileSize =
      Number(file.size || 0);

    if (
      mimeType !==
        "application/pdf" ||
      !fileName
        .toLowerCase()
        .endsWith(".pdf")
    ) {
      return errorResponse(
        "Only PDF CV files are allowed",
        400
      );
    }

    if (fileSize <= 0) {
      return errorResponse(
        "The uploaded PDF is empty",
        400
      );
    }

    if (
      fileSize >
      MAX_FILE_SIZE
    ) {
      return errorResponse(
        "CV must be 1 GB or smaller",
        400
      );
    }

    /*
     * =======================================================
     * CONVERT PDF TO BUFFER
     * =======================================================
     */

    const arrayBuffer =
      await file.arrayBuffer();

    const buffer =
      Buffer.from(arrayBuffer);

    /*
     * =======================================================
     * VERIFY PDF SIGNATURE
     * =======================================================
     */

    const pdfHeader =
      buffer
        .subarray(0, 5)
        .toString("ascii");

    if (
      pdfHeader !== "%PDF-"
    ) {
      return errorResponse(
        "The uploaded file is not a valid PDF",
        400
      );
    }

    /*
     * =======================================================
     * VERIFY USER
     * =======================================================
     */

    const existingUser =
      await prisma.user.findUnique({
        where: {
          id: Number(user.id),
        },

        select: {
          id: true,
          role: true,
        },
      });

    if (!existingUser) {
      return errorResponse(
        "User account not found",
        404
      );
    }

    if (
      existingUser.role !==
      "SEEKER"
    ) {
      return errorResponse(
        "Only job seekers can upload CVs",
        403
      );
    }

    /*
     * =======================================================
     * STORE PROFILE CV
     * =======================================================
     *
     * This is the seeker's current CV.
     *
     * IMPORTANT:
     * Existing Application.cvData records are untouched.
     * =======================================================
     */

    const updated =
      await prisma.user.update({
        where: {
          id:
            existingUser.id,
        },

        data: {
          cvData:
            buffer,

          cvFileName:
            fileName,

          cvMimeType:
            "application/pdf",

          cvSize:
            buffer.length,
        },

        select: {
          id: true,
          cvFileName: true,
          cvMimeType: true,
          cvSize: true,
        },
      });

    return successResponse(
      {
        cvUrl:
          "/api/uploads/cv",

        viewUrl:
          "/api/uploads/cv",

        cvFileName:
          updated.cvFileName,

        fileName:
          updated.cvFileName,

        cvMimeType:
          updated.cvMimeType,

        cvSize:
          updated.cvSize,

        maxFileSize:
          MAX_FILE_SIZE,
      },
      200
    );
  } catch (error) {
    console.error(
      "[CV Upload Error]",
      error
    );

    return errorResponse(
      "Unable to upload CV",
      500
    );
  }
}

/*
 * =========================================================
 * GET
 *
 * SEEKER:
 *   GET /api/uploads/cv
 *   -> current profile CV
 *
 * EMPLOYER:
 *   GET /api/uploads/cv?applicationId=123
 *   -> CV stored specifically for application 123
 * =========================================================
 */

export async function GET(
  request
) {
  const user =
    getAuthUser(request);

  /*
   * =======================================================
   * AUTHENTICATION
   * =======================================================
   */

  if (!user) {
    return new Response(
      JSON.stringify({
        success: false,
        error:
          "UNAUTHORIZED",
      }),
      {
        status: 401,

        headers: {
          "Content-Type":
            "application/json",

          "Cache-Control":
            "no-store",
        },
      }
    );
  }

  try {
    const url =
      new URL(request.url);

    const applicationId =
      url.searchParams.get(
        "applicationId"
      );

    /*
     * =======================================================
     * APPLICATION-SPECIFIC CV
     * =======================================================
     *
     * EMPLOYER -> may view the CV when the employer owns the
     * job for that application.
     *
     * SEEKER -> may view the CV when the application belongs
     * to the authenticated seeker.
     */

    if (applicationId) {
      const parsedApplicationId =
        Number(
          applicationId
        );

      if (
        !Number.isInteger(
          parsedApplicationId
        ) ||
        parsedApplicationId <=
          0
      ) {
        return new Response(
          JSON.stringify({
            success: false,
            error:
              "Invalid application ID",
          }),
          {
            status: 400,

            headers: {
              "Content-Type":
                "application/json",

              "Cache-Control":
                "no-store",
            },
          }
        );
      }

      /*
       * =====================================================
       * FIND APPLICATION
       * =====================================================
       */

      const application =
        await prisma.application.findUnique(
          {
            where: {
              id:
                parsedApplicationId,
            },

            select: {
              id: true,

              cvData: true,
              cvFileName: true,
              cvMimeType: true,
              cvSize: true,

              seekerId: true,

              job: {
                select: {
                  id: true,
                  employerId: true,
                },
              },
            },
          }
        );

      if (!application) {
        return new Response(
          JSON.stringify({
            success: false,
            error:
              "Application not found",
          }),
          {
            status: 404,

            headers: {
              "Content-Type":
                "application/json",

              "Cache-Control":
                "no-store",
            },
          }
        );
      }

      /*
       * =====================================================
       * AUTHORIZATION
       * =====================================================
       *
       * The authenticated user must be either:
       * - the employer who owns the job, or
       * - the seeker who owns the application.
       */

      const isAuthorizedEmployer =
        user.role === "EMPLOYER" &&
        Number(application.job.employerId) ===
          Number(user.id);

      const isAuthorizedSeeker =
        user.role === "SEEKER" &&
        Number(application.seekerId) ===
          Number(user.id);

      if (
        !isAuthorizedEmployer &&
        !isAuthorizedSeeker
      ) {
        return new Response(
          JSON.stringify({
            success: false,
            error:
              "You are not authorized to view this CV",
          }),
          {
            status: 403,

            headers: {
              "Content-Type":
                "application/json",

              "Cache-Control":
                "no-store",
            },
          }
        );
      }

      /*
       * =====================================================
       * GET APPLICATION CV
       * =====================================================
       */

      if (
        !application.cvData ||
        application.cvData.length ===
          0
      ) {
        return new Response(
          JSON.stringify({
            success: false,
            error:
              "CV not found for this application",
          }),
          {
            status: 404,

            headers: {
              "Content-Type":
                "application/json",

              "Cache-Control":
                "no-store",
            },
          }
        );
      }

      const pdfBuffer =
        Buffer.isBuffer(
          application.cvData
        )
          ? application.cvData
          : Buffer.from(
              application.cvData
            );

      return new Response(
        pdfBuffer,
        {
          status: 200,

          headers: {
            "Content-Type":
              application.cvMimeType ||
              "application/pdf",

            "Content-Length":
              String(
                application.cvSize ||
                  pdfBuffer.length
              ),

            "Content-Disposition":
              `inline; filename="${encodeURIComponent(
                application.cvFileName ||
                  "cv.pdf"
              )}"`,

            "Cache-Control":
              "private, no-store, max-age=0",

            "X-Content-Type-Options":
              "nosniff",
          },
        }
      );
    }

    /*
     * =======================================================
     * SEEKER VIEWING OWN CURRENT PROFILE CV
     * =======================================================
     */

    if (
      user.role !==
      "SEEKER"
    ) {
      return new Response(
        JSON.stringify({
          success: false,
          error:
            "Application ID is required",
        }),
        {
          status: 400,

          headers: {
            "Content-Type":
              "application/json",

            "Cache-Control":
              "no-store",
          },
        }
      );
    }

    const seeker =
      await prisma.user.findUnique({
        where: {
          id:
            Number(user.id),
        },

        select: {
          id: true,
          role: true,

          cvData: true,
          cvFileName: true,
          cvMimeType: true,
          cvSize: true,
        },
      });

    if (!seeker) {
      return new Response(
        JSON.stringify({
          success: false,
          error:
            "Seeker not found",
        }),
        {
          status: 404,

          headers: {
            "Content-Type":
              "application/json",

            "Cache-Control":
              "no-store",
          },
        }
      );
    }

    /*
     * CV does not exist.
     */

    if (
      !seeker.cvData ||
      seeker.cvData.length ===
        0
    ) {
      return new Response(
        JSON.stringify({
          success: false,
          error:
            "CV not found. Please upload your PDF again.",
        }),
        {
          status: 404,

          headers: {
            "Content-Type":
              "application/json",

            "Cache-Control":
              "no-store",
          },
        }
      );
    }

    /*
     * =======================================================
     * RETURN CURRENT PROFILE CV
     * =======================================================
     */

    const pdfBuffer =
      Buffer.isBuffer(
        seeker.cvData
      )
        ? seeker.cvData
        : Buffer.from(
            seeker.cvData
          );

    return new Response(
      pdfBuffer,
      {
        status: 200,

        headers: {
          "Content-Type":
            seeker.cvMimeType ||
            "application/pdf",

          "Content-Length":
            String(
              seeker.cvSize ||
                pdfBuffer.length
            ),

          "Content-Disposition":
            `inline; filename="${encodeURIComponent(
              seeker.cvFileName ||
                "cv.pdf"
            )}"`,

          "Cache-Control":
            "private, no-store, max-age=0",

          "X-Content-Type-Options":
            "nosniff",
        },
      }
    );
  } catch (error) {
    console.error(
      "[CV GET Error]",
      error
    );

    return new Response(
      JSON.stringify({
        success: false,
        error:
          "Unable to load CV",
      }),
      {
        status: 500,

        headers: {
          "Content-Type":
            "application/json",

          "Cache-Control":
            "no-store",
        },
      }
    );
  }
}