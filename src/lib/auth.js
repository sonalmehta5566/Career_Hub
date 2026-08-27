// src/lib/auth.js
// ─── JWT Authentication Helpers ───────────────────────────────
// Provides sign and verify utilities for role-scoped JSON Web Tokens.
// Used by API route handlers to protect private endpoints.

import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;

/**
 * Sign a JWT token containing the user's id, email, and role.
 * Token expires in 1 day by default.
 */
export function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: "30d",
  });
}

/**
 * Verify and decode a JWT token.
 * Returns the decoded payload or null if invalid/expired.
 */
export function verifyToken(token) {
  try {
    return jwt.verify(
      token,
      JWT_SECRET
    );
  } catch {
    return null;
  }
}

/**
 * Extract and verify the authentication token.
 *
 * Supports both:
 *
 * 1. Authorization: Bearer <token>
 * 2. HTTP-only auth-token cookie
 *
 * The cookie is used by the proxy/server-side authentication,
 * while the Authorization header is used by apiFetch().
 */
export function getAuthUser(request) {
  /*
   * =========================================================
   * 1. TRY AUTHORIZATION HEADER
   * =========================================================
   */

  const authHeader =
    request.headers.get(
      "authorization"
    );

  if (authHeader) {
    const parts =
      authHeader.trim().split(/\s+/);

    /*
     * Expected:
     *
     * Authorization: Bearer <token>
     */

    if (
      parts.length === 2 &&
      parts[0].toLowerCase() ===
        "bearer"
    ) {
      const token = parts[1];

      if (token) {
        const user =
          verifyToken(token);

        if (user) {
          return user;
        }
      }
    }
  }

  /*
   * =========================================================
   * 2. FALL BACK TO HTTP-ONLY COOKIE
   * =========================================================
   *
   * This is important for server-side requests where the
   * auth-token cookie exists but the Authorization header
   * does not.
   */

  const cookieToken =
    request.cookies?.get(
      "auth-token"
    )?.value;

  if (cookieToken) {
    const user =
      verifyToken(cookieToken);

    if (user) {
      return user;
    }
  }

  /*
   * =========================================================
   * 3. NO VALID AUTHENTICATION
   * =========================================================
   */

  return null;
}