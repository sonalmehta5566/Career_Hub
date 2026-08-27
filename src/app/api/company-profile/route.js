import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth";
import {
  successResponse,
  errorResponse,
} from "@/lib/api";

/*
 * =========================================================
 * GET COMPANY PROFILE
 * =========================================================
 *
 * The employer's registered information comes from User.
 *
 * Registered during account creation:
 *   User.name
 *   User.email
 *
 * Company profile information:
 *   User.companyName
 *   User.companyWebsite
 *   User.companyLocation
 *   User.companyAbout
 *
 * If companyName has not been set yet, User.name is used
 * automatically.
 */

export async function GET(request) {
  const user = getAuthUser(request);

  if (!user) {
    return errorResponse("UNAUTHORIZED", 401);
  }

  if (user.role !== "EMPLOYER") {
    return errorResponse(
      "Only employers can access the company profile",
      403
    );
  }

  try {
    const employer = await prisma.user.findUnique({
      where: {
        id: Number(user.id),
      },

      select: {
        id: true,
        email: true,
        name: true,

        companyName: true,
        companyWebsite: true,
        companyLocation: true,
        companyAbout: true,

        role: true,
      },
    });

    if (!employer) {
      return errorResponse(
        "Employer account not found",
        404
      );
    }

    /*
     * IMPORTANT:
     *
     * If the employer has not yet saved a companyName,
     * automatically use the name entered during registration.
     */

    const companyName =
      employer.companyName?.trim() ||
      employer.name?.trim() ||
      "";

    return successResponse(
      {
        id: employer.id,

        /*
         * Registered account email
         */
        email: employer.email,

        /*
         * Registered name is used as fallback.
         */
        name: employer.name,

        /*
         * Company name automatically falls back
         * to the registered name.
         */
        companyName,

        /*
         * Existing company profile fields.
         */
        website:
          employer.companyWebsite || "",

        location:
          employer.companyLocation || "",

        about:
          employer.companyAbout || "",

        role: employer.role,
      },
      200
    );
  } catch (error) {
    console.error(
      "[Company Profile GET]",
      error
    );

    return errorResponse(
      "Unable to load company profile",
      500
    );
  }
}

/*
 * =========================================================
 * UPDATE COMPANY PROFILE
 * =========================================================
 */

export async function PATCH(request) {
  const user = getAuthUser(request);

  if (!user) {
    return errorResponse("UNAUTHORIZED", 401);
  }

  if (user.role !== "EMPLOYER") {
    return errorResponse(
      "Only employers can update the company profile",
      403
    );
  }

  try {
    const body = await request.json();

    /*
     * =======================================================
     * CLEAN INPUT
     * =======================================================
     */

    const companyName =
      typeof body.companyName === "string"
        ? body.companyName.trim()
        : "";

    const website =
      typeof body.website === "string"
        ? body.website.trim()
        : "";

    const location =
      typeof body.location === "string"
        ? body.location.trim()
        : "";

    const about =
      typeof body.about === "string"
        ? body.about.trim()
        : "";

    /*
     * =======================================================
     * VALIDATION
     * =======================================================
     */

    if (!companyName) {
      return errorResponse(
        "Company name is required",
        400
      );
    }

    if (companyName.length > 150) {
      return errorResponse(
        "Company name must be 150 characters or less",
        400
      );
    }

    if (website.length > 300) {
      return errorResponse(
        "Company website is too long",
        400
      );
    }

    if (location.length > 200) {
      return errorResponse(
        "Company location is too long",
        400
      );
    }

    if (about.length > 5000) {
      return errorResponse(
        "Company description is too long",
        400
      );
    }

    /*
     * =======================================================
     * UPDATE DATABASE
     * =======================================================
     *
     * name is also updated because existing CareerHub
     * employer functionality uses User.name.
     *
     * companyName is the permanent company profile field.
     */

    const updated = await prisma.user.update({
      where: {
        id: Number(user.id),
      },

      data: {
        name: companyName,

        companyName,

        companyWebsite:
          website || null,

        companyLocation:
          location || null,

        companyAbout:
          about || null,
      },

      select: {
        id: true,
        email: true,
        name: true,

        companyName: true,
        companyWebsite: true,
        companyLocation: true,
        companyAbout: true,

        role: true,
      },
    });

    return successResponse(
      {
        id: updated.id,

        email: updated.email,

        name: updated.name,

        companyName:
          updated.companyName ||
          updated.name ||
          "",

        website:
          updated.companyWebsite || "",

        location:
          updated.companyLocation || "",

        about:
          updated.companyAbout || "",

        role: updated.role,
      },
      200
    );
  } catch (error) {
    console.error(
      "[Company Profile PATCH]",
      error
    );

    return errorResponse(
      "Unable to update company profile",
      500
    );
  }
}