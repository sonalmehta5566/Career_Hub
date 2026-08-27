// app/api/auth/login/route.js
// ─── User Login Endpoint ──────────────────────────────────────
// POST: Authenticates user with email and password.
// Validates credentials and returns JWT token if successful.

import { prisma } from "@/lib/db";
import { signToken } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api";
import bcrypt from "bcryptjs";

export async function POST(request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    // ── Input Validation ──────────────────────────────────────
    if (!email || !password) {
      return errorResponse("Email and password are required", 400);
    }

    // ── Find User ─────────────────────────────────────────────
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return errorResponse("Invalid email or password", 401);
    }

    // ── Verify Password ───────────────────────────────────────
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return errorResponse("Invalid email or password", 401);
    }

    // ── Generate JWT Token ────────────────────────────────────
    const token = signToken({ id: user.id, email: user.email, role: user.role });

    return successResponse(
      {
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      },
      200
    );
  } catch (error) {
    console.error("[Login Error]:", error);
    return errorResponse("Login failed. Please try again.", 500);
  }
}
