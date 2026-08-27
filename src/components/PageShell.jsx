"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { logoutHandler } from "@/app/actions/auth";
import { getToken } from "@/lib/client";

const seekerLinks = [
  ["🏠", "Dashboard", "/jobs/dashboard"],
  ["👤", "My Profile", "/profile"],
  ["🔎", "Find Jobs", "/jobs"],
  ["❤️", "Saved Jobs", "/saved-jobs"],
  ["📄", "Applied Applications", "/applications"],
  ["📅", "Scheduled Interviews", "/jobs/interviews"],
  ["💬", "Messages", "/messages"],
  ["🔔", "Notifications", "/notifications"],
];

const employerLinks = [
  ["🏠", "Dashboard", "/dashboard"],
  ["👤", "Company Profile", "/company-profile"],
  ["➕", "Post a Job", "/post-job"],
  ["💼", "My Jobs", "/my-jobs"],
  ["📄", "Applications", "/applications"],
  ["📅", "Interviews", "/interviews"],
  ["💬", "Messages", "/messages"],
  ["🔔", "Notifications", "/notifications"],
];

export default function PageShell({
  children,
  title = "",
  description = "",
  actions = null,
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [userLoaded, setUserLoaded] = useState(false);

  const [showLogoutConfirm, setShowLogoutConfirm] =
    useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] =
    useState(false);

  const [loggingOut, setLoggingOut] =
    useState(false);

  const [deletingAccount, setDeletingAccount] =
    useState(false);

  const [deleteError, setDeleteError] =
    useState("");

  // =========================================================
  // LOAD USER
  // =========================================================

  useEffect(() => {
    let mounted = true;

    const loadUser = () => {
      try {
        const storedUser =
          localStorage.getItem("user");

        if (storedUser) {
          try {
            const parsedUser =
              JSON.parse(storedUser);

            if (
              parsedUser &&
              parsedUser.id &&
              parsedUser.role
            ) {
              if (mounted) {
                setUser(parsedUser);
                setUserLoaded(true);
              }

              return;
            }
          } catch (error) {
            console.error(
              "[PageShell Stored User]",
              error
            );

            localStorage.removeItem("user");
          }
        }

        const token = getToken();

        if (!token) {
          if (mounted) {
            setUser(null);
            setUserLoaded(true);
          }

          return;
        }

        const parts =
          token.split(".");

        if (parts.length !== 3) {
          if (mounted) {
            setUser(null);
            setUserLoaded(true);
          }

          return;
        }

        const base64Payload =
          parts[1]
            .replace(/-/g, "+")
            .replace(/_/g, "/");

        const jsonPayload =
          decodeURIComponent(
            atob(base64Payload)
              .split("")
              .map(
                (character) =>
                  "%" +
                  (
                    "00" +
                    character
                      .charCodeAt(0)
                      .toString(16)
                  ).slice(-2)
              )
              .join("")
          );

        const decodedUser =
          JSON.parse(jsonPayload);

        if (
          decodedUser &&
          decodedUser.id &&
          decodedUser.role
        ) {
          const recoveredUser = {
            id: decodedUser.id,
            email: decodedUser.email,
            role: decodedUser.role,
            name:
              decodedUser.name || "",
          };

          if (mounted) {
            setUser(recoveredUser);

            localStorage.setItem(
              "user",
              JSON.stringify(
                recoveredUser
              )
            );

            setUserLoaded(true);
          }

          return;
        }

        if (mounted) {
          setUser(null);
          setUserLoaded(true);
        }
      } catch (error) {
        console.error(
          "[PageShell User]",
          error
        );

        if (mounted) {
          setUser(null);
          setUserLoaded(true);
        }
      }
    };

    loadUser();

    return () => {
      mounted = false;
    };
  }, []);

  // =========================================================
  // AUTH REDIRECT
  // =========================================================

  useEffect(() => {
    if (!userLoaded) {
      return;
    }

    if (!user) {
      router.replace("/auth/login");
    }
  }, [
    userLoaded,
    user,
    router,
  ]);

  // =========================================================
  // LOGOUT
  // =========================================================

  const handleLogout = async () => {
    if (loggingOut) {
      return;
    }

    setLoggingOut(true);

    try {
      await logoutHandler();
    } catch (error) {
      console.error(
        "[PageShell Logout]",
        error
      );
    }

    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setUser(null);
    setShowLogoutConfirm(false);

    router.replace("/auth/login");
    router.refresh();
  };

  // =========================================================
  // DELETE ACCOUNT
  // =========================================================

  const handleDeleteAccount =
    async () => {
      if (deletingAccount) {
        return;
      }

      setDeletingAccount(true);
      setDeleteError("");

      try {
        const token = getToken();

        if (!token) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");

          try {
            await logoutHandler();
          } catch (logoutError) {
            console.error(
              "[PageShell Delete Logout]",
              logoutError
            );
          }

          setUser(null);
          setShowDeleteConfirm(false);

          router.replace("/auth/login");
          router.refresh();

          return;
        }

        const response =
          await fetch(
            "/api/account",
            {
              method: "DELETE",

              headers: {
                Authorization:
                  `Bearer ${token}`,
              },

              cache: "no-store",
            }
          );

        let data = null;

        try {
          data = await response.json();
        } catch {
          data = null;
        }

        if (!response.ok) {
          throw new Error(
            data?.error ||
              data?.message ||
              "Unable to delete account."
          );
        }

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        try {
          await logoutHandler();
        } catch (logoutError) {
          console.error(
            "[PageShell Delete Logout]",
            logoutError
          );
        }

        setUser(null);
        setShowDeleteConfirm(false);
        setDeleteError("");

        router.replace("/auth/login");
        router.refresh();
      } catch (error) {
        console.error(
          "[PageShell Delete Account]",
          error
        );

        setDeleteError(
          error?.message ||
            "Unable to delete account."
        );
      } finally {
        setDeletingAccount(false);
      }
    };

  // =========================================================
  // LOADING
  // =========================================================

  if (!userLoaded) {
    return (
      <div className="min-h-screen bg-slate-950 text-white" />
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 text-white" />
    );
  }

  // =========================================================
  // ROLE LINKS
  // =========================================================

  const links =
    user.role === "EMPLOYER"
      ? employerLinks
      : seekerLinks;

  // =========================================================
  // ACTIVE LINK
  // =========================================================

  const isActive = (href) => {
    if (
      href === "/jobs/dashboard"
    ) {
      return (
        user.role === "SEEKER" &&
        pathname === "/jobs/dashboard"
      );
    }

    if (
      href === "/dashboard"
    ) {
      return (
        user.role === "EMPLOYER" &&
        pathname === "/dashboard"
      );
    }

    if (href === "/jobs") {
      return (
        user.role === "SEEKER" &&
        pathname === "/jobs"
      );
    }

    if (
      href === "/jobs/interviews"
    ) {
      return (
        user.role === "SEEKER" &&
        pathname === "/jobs/interviews"
      );
    }

    return pathname === href;
  };

  // =========================================================
  // NAVIGATION
  // =========================================================

  const handleNavigation = (
    event,
    href
  ) => {
    /*
     * Explicitly handle the seeker interview route.
     *
     * This guarantees that clicking
     * "Scheduled Interviews" goes to:
     *
     * /jobs/interviews
     *
     * and NOT:
     *
     * /interviews
     * /dashboard
     */

    if (
      user.role === "SEEKER" &&
      href === "/jobs/interviews"
    ) {
      event.preventDefault();

      router.push(
        "/jobs/interviews"
      );

      return;
    }

    // All other links use normal Next.js navigation.
  };

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <div className="min-h-screen bg-slate-950 text-white">

      <div className="flex min-h-[calc(100vh-64px)]">

        {/* ===================================================
            SIDEBAR
            =================================================== */}

        <aside className="hidden w-[292px] shrink-0 border-r border-slate-800 bg-slate-950 lg:flex lg:flex-col">

          <div className="px-8 pt-7">

            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              {user.role === "EMPLOYER"
                ? "Employer"
                : "Job Seeker"}
            </p>

          </div>

          <nav className="mt-5 flex-1 px-4">

            <div className="space-y-1.5">

              {links.map(
                ([
                  icon,
                  label,
                  href,
                ]) => {
                  const active =
                    isActive(href);

                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={(event) =>
                        handleNavigation(
                          event,
                          href
                        )
                      }
                      className={`flex cursor-pointer items-center gap-4 rounded-xl px-4 py-3 text-[15px] font-medium transition ${
                        active
                          ? "border border-sky-500/30 bg-sky-500/15 text-sky-300"
                          : "border border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                      }`}
                    >

                      <span className="flex w-5 items-center justify-center text-base">
                        {icon}
                      </span>

                      <span>
                        {label}
                      </span>

                    </Link>
                  );
                }
              )}

            </div>

          </nav>

          {/* =================================================
              ACCOUNT ACTIONS
              ================================================= */}

          <div className="mt-auto border-t border-slate-800 p-4">

            <button
              type="button"
              onClick={() =>
                setShowLogoutConfirm(true)
              }
              className="flex w-full cursor-pointer items-center gap-4 rounded-xl border border-transparent px-4 py-3 text-left text-[15px] font-medium text-red-300 transition hover:border-red-500/20 hover:bg-red-500/10 hover:text-red-200"
            >
              <span className="flex w-5 items-center justify-center text-base">
                🚪
              </span>

              <span>
                Logout
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDeleteError("");
                setShowDeleteConfirm(true);
              }}
              className="mt-1 flex w-full cursor-pointer items-center gap-4 rounded-xl border border-transparent px-4 py-3 text-left text-[15px] font-medium text-red-500/80 transition hover:border-red-500/20 hover:bg-red-500/10 hover:text-red-400"
            >
              <span className="flex w-5 items-center justify-center text-base">
                🗑️
              </span>

              <span>
                Delete Account
              </span>
            </button>

          </div>

        </aside>

        {/* ===================================================
            MAIN
            =================================================== */}

        <main className="min-w-0 flex-1">

          <div className="mx-auto w-full max-w-[1600px] px-6 py-8 sm:px-8 lg:px-10">

            {(title ||
              description ||
              actions) ? (
              <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">

                <div>

                  {title ? (
                    <h1 className="text-3xl font-bold tracking-tight text-white">
                      {title}
                    </h1>
                  ) : null}

                  {description ? (
                    <p className="mt-2 max-w-3xl text-base text-slate-400">
                      {description}
                    </p>
                  ) : null}

                </div>

                {actions ? (
                  <div className="shrink-0">
                    {actions}
                  </div>
                ) : null}

              </div>
            ) : null}

            {children}

          </div>

        </main>

      </div>

      {/* =====================================================
          LOGOUT CONFIRMATION
          ===================================================== */}

      {showLogoutConfirm ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">

          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-950 p-6 shadow-2xl shadow-black/50">

            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-red-500/20 bg-red-500/10 text-xl">
              🚪
            </div>

            <h2 className="mt-4 text-center text-xl font-bold text-white">
              Logout
            </h2>

            <p className="mt-2 text-center text-sm leading-6 text-slate-400">
              Are you sure you want to
              logout from CareerHub?
            </p>

            <div className="mt-6 flex gap-3">

              <button
                type="button"
                disabled={loggingOut}
                onClick={() =>
                  setShowLogoutConfirm(false)
                }
                className="flex-1 cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                No
              </button>

              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="flex-1 cursor-pointer rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/20 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loggingOut
                  ? "Logging out..."
                  : "Yes"}
              </button>

            </div>

          </div>

        </div>
      ) : null}

      {/* =====================================================
          DELETE ACCOUNT CONFIRMATION
          ===================================================== */}

      {showDeleteConfirm ? (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">

          <div className="w-full max-w-md rounded-2xl border border-red-500/20 bg-slate-950 p-6 shadow-2xl shadow-black/50">

            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-red-500/20 bg-red-500/10 text-xl">
              🗑️
            </div>

            <h2 className="mt-4 text-center text-xl font-bold text-white">
              Delete Account
            </h2>

            <p className="mt-2 text-center text-sm leading-6 text-slate-400">
              Are you sure you want to delete
              your CareerHub account?
            </p>

            <p className="mt-2 text-center text-xs leading-5 text-red-400">
              This action cannot be undone.
              Your account and associated
              data will be permanently deleted.
            </p>

            {deleteError ? (
              <div className="mt-4 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-center text-sm text-red-300">
                {deleteError}
              </div>
            ) : null}

            <div className="mt-6 flex gap-3">

              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => {
                  setDeleteError("");
                  setShowDeleteConfirm(false);
                }}
                className="flex-1 cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                No
              </button>

              <button
                type="button"
                disabled={deletingAccount}
                onClick={handleDeleteAccount}
                className="flex-1 cursor-pointer rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/20 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deletingAccount
                  ? "Deleting..."
                  : "Yes, Delete"}
              </button>

            </div>

          </div>

        </div>
      ) : null}

    </div>
  );
}