// app/api/auth/register/route.js
// ─── User Registration Endpoint ───────────────────────────────
// POST: Creates a new seeker or employer account.
// SEEKER   -> name + email + password
// EMPLOYER -> companyName + email + password

import { prisma } from "@/lib/db";
import { signToken } from "@/lib/auth";
import {
  successResponse,
  errorResponse,
} from "@/lib/api";
import bcrypt from "bcryptjs";

export async function POST(request) {
  try {
    const body = await request.json();

    const {
      email,
      password,
      name,
      companyName,
      role,
    } = body;

    // ─────────────────────────────────────────────────────────
    // NORMALIZE INPUT
    // ─────────────────────────────────────────────────────────

    const normalizedEmail =
      typeof email === "string"
        ? email.trim().toLowerCase()
        : "";

    const normalizedName =
      typeof name === "string"
        ? name.trim()
        : "";

    const normalizedCompanyName =
      typeof companyName === "string"
        ? companyName.trim()
        : "";

    const normalizedRole =
      role === "EMPLOYER"
        ? "EMPLOYER"
        : "SEEKER";

    // ─────────────────────────────────────────────────────────
    // COMMON VALIDATION
    // ─────────────────────────────────────────────────────────

    if (
      !normalizedEmail ||
      !password
    ) {
      return errorResponse(
        "Email and password are required",
        400
      );
    }

    if (password.length < 6) {
      return errorResponse(
        "Password must be at least 6 characters",
        400
      );
    }

    // ─────────────────────────────────────────────────────────
    // ROLE VALIDATION
    // ─────────────────────────────────────────────────────────

    const validRoles = [
      "SEEKER",
      "EMPLOYER",
    ];

    if (
      role &&
      !validRoles.includes(role)
    ) {
      return errorResponse(
        "Role must be SEEKER or EMPLOYER",
        400
      );
    }

    // ─────────────────────────────────────────────────────────
    // SEEKER VALIDATION
    // ─────────────────────────────────────────────────────────

    if (
      normalizedRole === "SEEKER" &&
      !normalizedName
    ) {
      return errorResponse(
        "Full name is required for job seekers",
        400
      );
    }

    // ─────────────────────────────────────────────────────────
    // EMPLOYER VALIDATION
    // ─────────────────────────────────────────────────────────

    if (
      normalizedRole === "EMPLOYER" &&
      !normalizedCompanyName
    ) {
      return errorResponse(
        "Company name is required for employers",
        400
      );
    }

    // ─────────────────────────────────────────────────────────
    // DUPLICATE EMAIL CHECK
    // ─────────────────────────────────────────────────────────

    const existingUser =
      await prisma.user.findUnique({
        where: {
          email: normalizedEmail,
        },
      });

    if (existingUser) {
      return errorResponse(
        "A user with this email already exists",
        409
      );
    }

    // ─────────────────────────────────────────────────────────
    // HASH PASSWORD
    // ─────────────────────────────────────────────────────────

    const hashedPassword =
      await bcrypt.hash(
        password,
        10
      );

    // ─────────────────────────────────────────────────────────
    // CREATE USER
    // ─────────────────────────────────────────────────────────

    const user =
      await prisma.user.create({
        data: {
          email: normalizedEmail,

          password: hashedPassword,

          /*
           * SEEKER:
           *   name = person's name
           *   companyName = null
           *
           * EMPLOYER:
           *   name = company name as a fallback
           *   companyName = company name
           *
           * Keeping name populated for employers
           * also prevents breaking existing parts
           * of the application that currently use
           * user.name for employer display.
           */

          name:
            normalizedRole ===
            "EMPLOYER"
              ? normalizedCompanyName
              : normalizedName,

          companyName:
            normalizedRole ===
            "EMPLOYER"
              ? normalizedCompanyName
              : null,

          role: normalizedRole,
        },
      });

    // ─────────────────────────────────────────────────────────
    // GENERATE JWT
    // ─────────────────────────────────────────────────────────

    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    // ─────────────────────────────────────────────────────────
    // RESPONSE
    // ─────────────────────────────────────────────────────────

    return successResponse(
      {
        token,

        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          companyName:
            user.companyName,
          role: user.role,
        },
      },
      201
    );
  } catch (error) {
    console.error(
      "[Register Error]:",
      error
    );

    return errorResponse(
      "Registration failed. Please try again.",
      500
    );
  }
}