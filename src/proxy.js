import { NextResponse } from "next/server";
import { verifyToken } from "./lib/auth";

const publicRoutes = [
  "/",
  "/auth/login",
  "/auth/register",
  "/about-us",
  "/career",
  "/landing-page",
];

const authRoutes = [
  "/auth/login",
  "/auth/register",
];

export function proxy(request) {
  const token =
    request.cookies.get("auth-token")?.value;

  const { pathname } =
    request.nextUrl;

  const isPublicRoute =
    publicRoutes.includes(pathname);

  const isAuthRoute =
    authRoutes.includes(pathname);

  let user = null;

  // =========================================================
  // VERIFY AUTH TOKEN
  // =========================================================

  try {
    if (token) {
      user = verifyToken(token);
    }
  } catch {
    user = null;
  }

  const isLoggedIn =
    Boolean(user?.id);

  // =========================================================
  // AUTH ROUTES
  // =========================================================
  //
  // Always allow login/register to render.
  // =========================================================

  if (isAuthRoute) {
    return NextResponse.next();
  }

  // =========================================================
  // PUBLIC ROUTES
  // =========================================================

  if (isPublicRoute) {
    return NextResponse.next();
  }

  // =========================================================
  // PROTECTED ROUTES
  // =========================================================

  if (!isLoggedIn) {
    const loginUrl =
      new URL(
        "/auth/login",
        request.url
      );

    return NextResponse.redirect(
      loginUrl
    );
  }

  // =========================================================
  // SEEKER ROLE PROTECTION
  // =========================================================

  if (
    user.role === "SEEKER"
  ) {
    // -------------------------------------------------------
    // A seeker must not enter the employer dashboard.
    // -------------------------------------------------------

    if (
      pathname === "/dashboard"
    ) {
      return NextResponse.redirect(
        new URL(
          "/jobs/dashboard",
          request.url
        )
      );
    }

    // -------------------------------------------------------
    // All seeker /jobs routes are allowed.
    //
    // /jobs
    // /jobs/dashboard
    // /jobs/interviews
    // /jobs/anything
    // -------------------------------------------------------

    return NextResponse.next();
  }

  // =========================================================
  // EMPLOYER ROLE PROTECTION
  // =========================================================

  if (
    user.role === "EMPLOYER"
  ) {
    // -------------------------------------------------------
    // Employer cannot enter seeker job routes.
    // -------------------------------------------------------

    if (
      pathname === "/jobs" ||
      pathname.startsWith("/jobs/")
    ) {
      return NextResponse.redirect(
        new URL(
          "/dashboard",
          request.url
        )
      );
    }

    // -------------------------------------------------------
    // All employer routes are allowed.
    //
    // /dashboard
    // /company-profile
    // /post-job
    // /my-jobs
    // /applications
    // /interviews
    // /messages
    // /notifications
    // -------------------------------------------------------

    return NextResponse.next();
  }

  // =========================================================
  // UNKNOWN ROLE
  // =========================================================
  //
  // If the token is valid but has an unsupported role,
  // send the user back to login instead of allowing an
  // unpredictable sidebar/page combination.
  // =========================================================

  const loginUrl =
    new URL(
      "/auth/login",
      request.url
    );

  return NextResponse.redirect(
    loginUrl
  );
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};