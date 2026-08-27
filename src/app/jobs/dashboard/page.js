"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import PageShell from "@/components/PageShell";
import {
  apiFetch,
  getStoredUser,
  shortDate,
} from "@/lib/client";

const seekerCards = [
  [
    "👤",
    "My Profile",
    "Personal details and skills",
    "/profile",
  ],
  [
    "🔎",
    "Find Jobs",
    "Search current openings",
    "/jobs",
  ],
  [
    "❤️",
    "Saved Jobs",
    "Your shortlisted jobs",
    "/saved-jobs",
  ],
  [
    "📄",
    "Applications",
    "Track every application",
    "/applications",
  ],
  [
    "💬",
    "Messages",
    "Talk to employers",
    "/messages",
  ],
  [
    "🔔",
    "Notifications",
    "Application and message updates",
    "/notifications",
  ],
];

export default function SeekerDashboardPage() {
  const router = useRouter();

  const [user, setUser] =
    useState(null);

  const [applications, setApplications] =
    useState([]);

  const [notifications, setNotifications] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  // =========================================================
  // LOAD SEEKER DASHBOARD
  // =========================================================

  useEffect(() => {
    let mounted = true;

    const loadDashboard = async () => {
      const storedUser =
        getStoredUser();

      const token =
        localStorage.getItem("token");

      // -------------------------------------------------------
      // NOT LOGGED IN
      // -------------------------------------------------------

      if (
        !storedUser ||
        !token
      ) {
        router.replace(
          "/auth/login"
        );

        return;
      }

      // -------------------------------------------------------
      // THIS PAGE IS ONLY FOR SEEKERS
      // -------------------------------------------------------

      if (
        storedUser.role !==
        "SEEKER"
      ) {
        router.replace(
          "/dashboard"
        );

        return;
      }

      if (!mounted) {
        return;
      }

      setUser(storedUser);

      try {
        const [
          applicationData,
          notificationData,
        ] = await Promise.all([
          apiFetch(
            "/api/applications"
          ),
          apiFetch(
            "/api/notifications"
          ),
        ]);

        if (!mounted) {
          return;
        }

        setApplications(
          Array.isArray(
            applicationData
          )
            ? applicationData
            : []
        );

        setNotifications(
          Array.isArray(
            notificationData
          )
            ? notificationData
            : []
        );
      } catch (error) {
        console.error(
          "Error loading seeker dashboard:",
          error
        );

        if (!mounted) {
          return;
        }

        setApplications([]);
        setNotifications([]);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadDashboard();

    return () => {
      mounted = false;
    };
  }, [router]);

  // =========================================================
  // WAIT FOR USER
  // =========================================================

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950" />
    );
  }

  // =========================================================
  // STATISTICS
  // =========================================================

  const approvedApplications =
    applications.filter(
      (application) =>
        String(
          application.status || ""
        ).toUpperCase() ===
        "APPROVED"
    ).length;

  const pendingApplications =
    applications.filter(
      (application) =>
        String(
          application.status || ""
        ).toUpperCase() ===
        "PENDING"
    ).length;

  const stats = [
    [
      "Applications",
      applications.length,
    ],
    [
      "Approved",
      approvedApplications,
    ],
    [
      "Pending",
      pendingApplications,
    ],
  ];

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <PageShell
      title={`Welcome back, ${
        user.name || "there"
      } 👋`}
      description="Find opportunities, manage your profile, and track your applications."
    >

      {/* =====================================================
          STATISTICS
          ===================================================== */}

      <div className="mb-8 grid gap-4 sm:grid-cols-3">

        {stats.map(
          ([label, value]) => (
            <div
              key={label}
              className="card"
            >
              <div className="text-sm text-slate-400">
                {label}
              </div>

              <div className="mt-2 text-3xl font-bold">
                {loading
                  ? "—"
                  : value}
              </div>
            </div>
          )
        )}

      </div>

      {/* =====================================================
          QUICK ACCESS
          ===================================================== */}

      <h2 className="mb-4 text-xl font-semibold">
        Quick access
      </h2>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

        {seekerCards.map(
          ([
            icon,
            title,
            text,
            href,
          ]) => (
            <Link
              key={href}
              href={href}
              className="card transition hover:border-sky-500/40"
            >
              <div className="text-2xl">
                {icon}
              </div>

              <h3 className="mt-4 font-semibold">
                {title}
              </h3>

              <p className="mt-1 text-sm text-slate-400">
                {text}
              </p>
            </Link>
          )
        )}

      </div>

      {/* =====================================================
          RECENT APPLICATIONS + NOTIFICATIONS
          ===================================================== */}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">

        {/* ===================================================
            RECENT APPLICATIONS
            =================================================== */}

        <section className="card">

          <div className="mb-4 flex items-center justify-between">

            <h2 className="text-xl font-semibold">
              Recent applications
            </h2>

            <Link
              href="/applications"
              className="text-sm text-sky-400 hover:text-sky-300"
            >
              View all
            </Link>

          </div>

          {!applications.length ? (
            <p className="text-sm text-slate-500">
              No applications yet.{" "}

              <Link
                href="/jobs"
                className="text-sky-400 hover:text-sky-300"
              >
                Find a job →
              </Link>
            </p>
          ) : (
            <div className="space-y-3">

              {applications
                .slice(0, 5)
                .map(
                  (
                    application
                  ) => (
                    <div
                      key={
                        application.id
                      }
                      className="flex justify-between gap-3 border-b border-slate-800 pb-3 last:border-0"
                    >

                      <div>
                        <div className="font-medium">
                          {
                            application
                              .job
                              ?.title ||
                            "Job application"
                          }
                        </div>

                        <div className="text-sm text-slate-500">
                          {
                            application
                              .job
                              ?.company ||
                            "Company"
                          }

                          {" · "}

                          {shortDate(
                            application.createdAt
                          )}
                        </div>
                      </div>

                      <span
                        className={`status ${
                          application.status
                            ?.toLowerCase() ||
                          "pending"
                        }`}
                      >
                        {
                          application.status
                        }
                      </span>

                    </div>
                  )
                )}

            </div>
          )}

        </section>

        {/* ===================================================
            LATEST NOTIFICATIONS
            =================================================== */}

        <section className="card">

          <div className="mb-4 flex items-center justify-between">

            <h2 className="text-xl font-semibold">
              Latest notifications
            </h2>

            <Link
              href="/notifications"
              className="text-sm text-sky-400 hover:text-sky-300"
            >
              View all
            </Link>

          </div>

          {!notifications.length ? (
            <p className="text-sm text-slate-500">
              No new updates.
            </p>
          ) : (
            <div className="space-y-3">

              {notifications
                .slice(0, 5)
                .map(
                  (
                    notification
                  ) => (
                    <div
                      key={
                        notification.id
                      }
                      className="border-b border-slate-800 pb-3 last:border-0"
                    >

                      <div className="text-sm font-medium">
                        {
                          notification.title
                        }
                      </div>

                      <div className="mt-1 text-xs text-slate-500">
                        {
                          notification.message
                        }
                      </div>

                    </div>
                  )
                )}

            </div>
          )}

        </section>

      </div>

    </PageShell>
  );
}