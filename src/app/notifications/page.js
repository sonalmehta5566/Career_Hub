"use client";

import {
  useEffect,
  useState,
} from "react";

import PageShell from "@/components/PageShell";

import {
  apiFetch,
  getStoredUser,
  shortDate,
} from "@/lib/client";

import {
  useRouter,
} from "next/navigation";

export default function NotificationsPage() {
  const router = useRouter();

  const [items, setItems] = useState([]);

  const [read, setRead] = useState({});

  const [user, setUser] = useState(null);

  const [error, setError] = useState("");

  const [loading, setLoading] = useState(true);

  // =========================================================
  // GET CURRENT USER
  // =========================================================

  const getUser = () => {
    try {
      return getStoredUser();
    } catch {
      return null;
    }
  };

  // =========================================================
  // ROLE-SPECIFIC CLIENT FILTER
  // =========================================================

  const filterNotificationsForUser = (
    notifications,
    currentUser
  ) => {
    if (!Array.isArray(notifications)) {
      return [];
    }

    if (currentUser?.role === "SEEKER") {
      return notifications.filter(
        (notification) =>
          notification?.kind === "application" ||
          notification?.kind === "message" ||
          notification?.kind === "interview"
      );
    }

    if (currentUser?.role === "EMPLOYER") {
      return notifications.filter(
        (notification) =>
          notification?.kind === "application" ||
          notification?.kind === "message"
      );
    }

    return [];
  };

  // =========================================================
  // LOAD NOTIFICATIONS
  // =========================================================

  const load = async () => {
    try {
      setLoading(true);
      setError("");

      const currentUser = getUser();

      if (!currentUser) {
        router.replace("/auth/login");
        return;
      }

      setUser(currentUser);

      // -------------------------------------------------------
      // LOAD SAVED READ STATE FIRST
      // -------------------------------------------------------

      let savedRead = {};

      if (currentUser?.id) {
        try {
          const stored =
            localStorage.getItem(
              `notification-read-${currentUser.id}`
            );

          savedRead = stored
            ? JSON.parse(stored)
            : {};

          if (
            !savedRead ||
            typeof savedRead !== "object"
          ) {
            savedRead = {};
          }
        } catch {
          savedRead = {};
        }
      }

      setRead(savedRead);

      // -------------------------------------------------------
      // LOAD SERVER NOTIFICATIONS
      // -------------------------------------------------------

      const data = await apiFetch(
        "/api/notifications"
      );

      const notifications =
        Array.isArray(data)
          ? data
          : [];

      const filteredNotifications =
        filterNotificationsForUser(
          notifications,
          currentUser
        );

      setItems(
        filteredNotifications
      );
    } catch (err) {
      console.error(
        "[Notifications]",
        err
      );

      setError(
        err?.message ||
          "Unable to load notifications."
      );
    } finally {
      setLoading(false);
    }
  };

  // =========================================================
  // INITIAL LOAD
  // =========================================================

  useEffect(() => {
    const currentUser = getUser();

    if (!currentUser) {
      router.replace("/auth/login");
      return;
    }

    setUser(currentUser);

    load();
  }, [router]);

  // =========================================================
  // SAVE READ STATE
  // =========================================================

  const saveReadState = (next) => {
    const currentUser = getUser();

    if (!currentUser?.id) {
      return;
    }

    setRead(next);

    localStorage.setItem(
      `notification-read-${currentUser.id}`,
      JSON.stringify(next)
    );
  };

  // =========================================================
  // MARK SINGLE NOTIFICATION AS READ
  // =========================================================

  const mark = (id) => {
    if (!id) {
      return;
    }

    const next = {
      ...read,
      [id]: true,
    };

    saveReadState(next);
  };

  // =========================================================
  // MARK ALL AS READ
  // =========================================================

  const markAll = () => {
    const currentUser = getUser();

    if (!currentUser?.id) {
      return;
    }

    const next = {
      ...read,
    };

    items.forEach((notification) => {
      if (notification?.id) {
        next[notification.id] = true;
      }
    });

    saveReadState(next);
  };

  // =========================================================
  // HANDLE NOTIFICATION CLICK
  // =========================================================

  const handleNotificationClick = (
    notification
  ) => {
    if (!notification) {
      return;
    }

    mark(notification.id);

    if (notification.href) {
      router.push(
        notification.href
      );

      return;
    }

    if (
      notification.kind ===
      "interview"
    ) {
      router.push(
        "/jobs/interviews"
      );

      return;
    }

    if (
      notification.kind ===
      "message"
    ) {
      router.push(
        "/messages"
      );

      return;
    }

    if (
      notification.kind ===
      "application"
    ) {
      router.push(
        "/applications"
      );
    }
  };

  // =========================================================
  // ONLY UNREAD NOTIFICATIONS ARE DISPLAYED
  // =========================================================

  const unreadItems =
    items.filter(
      (notification) =>
        !read[
          notification.id
        ]
    );

  const unread =
    unreadItems.length;

  // =========================================================
  // NOTIFICATION ICON
  // =========================================================

  const getIcon = (kind) => {
    if (kind === "message") {
      return "💬";
    }

    if (kind === "interview") {
      return "📅";
    }

    if (kind === "application") {
      return "📄";
    }

    return "🔔";
  };

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <PageShell
      title="Notifications"
      description="Stay up to date with your applications, messages, and interviews."
      actions={
        <div className="flex gap-2">

          <button
            type="button"
            className="btn-secondary cursor-pointer"
            onClick={load}
            disabled={loading}
          >
            Refresh
          </button>

          <button
            type="button"
            className="btn-secondary cursor-pointer"
            onClick={markAll}
            disabled={!unread}
          >
            Mark all read
          </button>

        </div>
      }
    >

      {/* =====================================================
          ERROR
          ===================================================== */}

      {error ? (
        <div className="alert mb-4">
          {error}
        </div>
      ) : null}

      {/* =====================================================
          HEADER SUMMARY
          ===================================================== */}

      {!loading &&
      items.length > 0 ? (
        <div className="mb-5 flex items-center justify-between">

          <div>
            <p className="text-sm text-slate-400">
              {unread > 0
                ? `${unread} unread notification${
                    unread === 1
                      ? ""
                      : "s"
                  }`
                : "You're all caught up"}
            </p>
          </div>

          {unread > 0 ? (
            <span className="inline-flex items-center rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-xs font-bold text-sky-300">
              {unread} new
            </span>
          ) : null}

        </div>
      ) : null}

      {/* =====================================================
          LOADING
          ===================================================== */}

      {loading ? (
        <div className="empty">
          Loading notifications...
        </div>
      ) : !unreadItems.length ? (

        /* ===================================================
           EMPTY / ALL READ
           =================================================== */

        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 px-6 py-16 text-center">

          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900 text-2xl">
            🔔
          </div>

          <h2 className="mt-5 text-lg font-bold text-white">
            You're all caught up
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
            {user?.role ===
            "EMPLOYER"
              ? "New applications and messages will appear here."
              : "New application updates, messages, and scheduled interviews will appear here."}
          </p>

        </div>

      ) : (

        /* ===================================================
           ONLY UNREAD NOTIFICATIONS
           =================================================== */

        <div className="space-y-3">

          {unreadItems.map(
            (notification) => {

              return (
                <button
                  key={
                    notification.id
                  }
                  type="button"
                  onClick={() =>
                    handleNotificationClick(
                      notification
                    )
                  }
                  className="group w-full cursor-pointer rounded-2xl border border-sky-500/30 bg-sky-500/5 text-left transition hover:border-sky-500/50 hover:bg-sky-500/10"
                >

                  <div className="flex gap-4 p-5 sm:p-6">

                    {/* ICON */}

                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-xl">
                      {getIcon(
                        notification.kind
                      )}
                    </div>

                    {/* CONTENT */}

                    <div className="min-w-0 flex-1">

                      <div className="flex items-start justify-between gap-3">

                        <div className="min-w-0">

                          <h3 className="font-semibold text-white">
                            {
                              notification.title
                            }
                          </h3>

                          <p className="mt-1 text-sm leading-6 text-slate-400">
                            {
                              notification.message
                            }
                          </p>

                        </div>

                        {/* UNREAD */}

                        <span className="mt-1 flex shrink-0 items-center gap-2">

                          <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />

                          <span className="hidden text-xs font-semibold text-sky-300 sm:inline">
                            New
                          </span>

                        </span>

                      </div>

                      {/* FOOTER */}

                      <div className="mt-3 flex items-center justify-between gap-3">

                        <p className="text-xs text-slate-600">
                          {shortDate(
                            notification.createdAt
                          )}
                        </p>

                        <span className="text-xs font-semibold text-sky-400 transition group-hover:text-sky-300">
                          View →
                        </span>

                      </div>

                    </div>

                  </div>

                </button>
              );
            }
          )}

        </div>
      )}

    </PageShell>
  );
}