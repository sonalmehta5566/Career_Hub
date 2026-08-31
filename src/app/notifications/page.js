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

  const [items, setItems] =
    useState([]);

  const [user, setUser] =
    useState(null);

  const [error, setError] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [markingAll, setMarkingAll] =
    useState(false);

  // =========================================================
  // GET USER
  // =========================================================

  const getUser = () => {
    try {
      return getStoredUser();
    } catch {
      return null;
    }
  };

  // =========================================================
  // ROLE FILTER
  // =========================================================

  const filterNotificationsForUser = (
    notifications,
    currentUser
  ) => {
    if (!Array.isArray(notifications)) {
      return [];
    }

    if (
      currentUser?.role ===
      "SEEKER"
    ) {
      return notifications.filter(
        (notification) =>
          notification?.kind ===
            "application" ||
          notification?.kind ===
            "message" ||
          notification?.kind ===
            "interview"
      );
    }

    if (
      currentUser?.role ===
      "EMPLOYER"
    ) {
      return notifications.filter(
        (notification) =>
          notification?.kind ===
            "application" ||
          notification?.kind ===
            "message"
      );
    }

    return [];
  };

  // =========================================================
  // LOAD
  // =========================================================

  const load = async () => {
    try {
      setLoading(true);
      setError("");

      const currentUser =
        getUser();

      if (!currentUser) {
        router.replace(
          "/auth/login"
        );
        return;
      }

      setUser(
        currentUser
      );

      const data =
        await apiFetch(
          "/api/notifications"
        );

      const notifications =
        Array.isArray(data)
          ? data
          : [];

      const filtered =
        filterNotificationsForUser(
          notifications,
          currentUser
        );

      setItems(
        filtered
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
    const currentUser =
      getUser();

    if (!currentUser) {
      router.replace(
        "/auth/login"
      );

      return;
    }

    setUser(
      currentUser
    );

    load();
  }, [router]);

  // =========================================================
  // MARK ONE READ
  // =========================================================

  const markRead = async (
    notification
  ) => {
    if (!notification?.id) {
      return;
    }

    try {
      await apiFetch(
        "/api/notifications",
        {
          method: "PATCH",

          body: JSON.stringify({
            id:
              notification.id,
          }),
        }
      );

      // Remove it immediately from
      // the unread-only screen.
      setItems((current) =>
        current.filter(
          (item) =>
            item.id !==
            notification.id
        )
      );
    } catch (error) {
      console.error(
        "[Mark Notification Read]",
        error
      );
    }
  };

  // =========================================================
  // MARK ALL READ
  // =========================================================

  const markAll = async () => {
    if (
      markingAll ||
      !items.some(
        (item) =>
          !item.isRead
      )
    ) {
      return;
    }

    try {
      setMarkingAll(
        true
      );

      await apiFetch(
        "/api/notifications",
        {
          method: "PATCH",

          body: JSON.stringify({
            markAll: true,
          }),
        }
      );

      // Everything currently displayed
      // is now read, so clear the list.
      setItems([]);
    } catch (error) {
      console.error(
        "[Mark All Notifications Read]",
        error
      );

      setError(
        error?.message ||
          "Unable to mark all notifications as read."
      );
    } finally {
      setMarkingAll(
        false
      );
    }
  };

  // =========================================================
  // CLICK NOTIFICATION
  // =========================================================

  const handleNotificationClick =
    async (
      notification
    ) => {
      if (!notification) {
        return;
      }

      await markRead(
        notification
      );

      if (
        notification.href
      ) {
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
  // ONLY UNREAD
  // =========================================================

  const unreadItems =
    items.filter(
      (item) =>
        !item.isRead
    );

  const unread =
    unreadItems.length;

  // =========================================================
  // ICON
  // =========================================================

  const getIcon = (
    kind
  ) => {
    if (
      kind ===
      "message"
    ) {
      return "💬";
    }

    if (
      kind ===
      "interview"
    ) {
      return "📅";
    }

    if (
      kind ===
      "application"
    ) {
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
            disabled={
              loading
            }
          >
            Refresh
          </button>

          <button
            type="button"
            className="btn-secondary cursor-pointer"
            onClick={markAll}
            disabled={
              markingAll ||
              unread === 0
            }
          >
            {markingAll
              ? "Marking..."
              : "Mark all read"}
          </button>

        </div>
      }
    >

      {/* ERROR */}

      {error ? (
        <div className="alert mb-4">
          {error}
        </div>
      ) : null}

      {/* SUMMARY */}

      {!loading ? (
        <div className="mb-5 flex items-center justify-between">

          <p className="text-sm text-slate-400">
            {unread > 0
              ? `${unread} unread notification${
                  unread === 1
                    ? ""
                    : "s"
                }`
              : "You're all caught up"}
          </p>

          {unread > 0 ? (
            <span className="inline-flex items-center rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-xs font-bold text-sky-300">
              {unread} new
            </span>
          ) : null}

        </div>
      ) : null}

      {/* LOADING */}

      {loading ? (
        <div className="empty">
          Loading notifications...
        </div>
      ) : unreadItems.length === 0 ? (

        /* EMPTY */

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

        /* NOTIFICATIONS */

        <div className="space-y-3">

          {unreadItems.map(
            (
              notification
            ) => (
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

                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-xl">
                    {getIcon(
                      notification.kind
                    )}
                  </div>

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

                      <span className="mt-1 flex shrink-0 items-center gap-2">

                        <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />

                        <span className="hidden text-xs font-semibold text-sky-300 sm:inline">
                          New
                        </span>

                      </span>

                    </div>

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
            )
          )}

        </div>
      )}

    </PageShell>
  );
}