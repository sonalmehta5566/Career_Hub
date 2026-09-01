"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import Link from "next/link";

import {
  usePathname,
  useRouter,
} from "next/navigation";

import { logoutHandler } from "@/app/actions/auth";
import { apiFetch } from "@/lib/client";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  // =========================================================
  // USER / AUTH
  // =========================================================

  const [user, setUser] =
    useState(null);

  /*
   * IMPORTANT:
   *
   * While we are checking localStorage, do NOT show
   * Login / Register.
   *
   * This prevents the logged-in user from seeing
   * Login/Register for a moment while /profile,
   * /jobs, /applications, etc. are loading.
   */

  const [authLoading, setAuthLoading] =
    useState(true);

  // =========================================================
  // NOTIFICATIONS
  // =========================================================

  const [notifications, setNotifications] =
    useState([]);

  const [read, setRead] =
    useState({});

  const [
    notificationCount,
    setNotificationCount,
  ] = useState(0);

  const [
    showNotifications,
    setShowNotifications,
  ] = useState(false);

  const notificationRef =
    useRef(null);

  // =========================================================
  // ROLE-SPECIFIC READ STORAGE KEY
  // =========================================================
  //
  // SEEKER:
  // notification-read-SEEKER-5
  //
  // EMPLOYER:
  // notification-read-EMPLOYER-5
  //
  // Even if the user ID is the same, the two states
  // are completely independent.
  // =========================================================

  const getReadStorageKey = () => {
    if (
      !user?.id ||
      !user?.role
    ) {
      return null;
    }

    return `notification-read-${String(
      user.role,
    ).toUpperCase()}-${user.id}`;
  };

  // =========================================================
  // LOAD USER
  // =========================================================

  useEffect(() => {
    let active = true;

    const loadUser = () => {
      try {
        const storedUser =
          localStorage.getItem(
            "user",
          );

        const token =
          localStorage.getItem(
            "token",
          );

        /*
         * User is authenticated only when both
         * user and token exist.
         */

        if (
          !storedUser ||
          !token
        ) {
          if (active) {
            setUser(null);
          }

          return;
        }

        let parsedUser = null;

        try {
          parsedUser =
            JSON.parse(
              storedUser,
            );
        } catch {
          parsedUser = null;
        }

        if (
          parsedUser &&
          parsedUser.id &&
          parsedUser.role
        ) {
          if (active) {
            setUser(
              parsedUser,
            );
          }
        } else {
          if (active) {
            setUser(null);
          }
        }
      } catch (error) {
        console.error(
          "[Navbar User]",
          error,
        );

        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    };

    loadUser();

    return () => {
      active = false;
    };
  }, [pathname]);

  // =========================================================
  // LOAD ROLE-SPECIFIC READ STATE
  // =========================================================

  useEffect(() => {
    if (
      !user?.id ||
      !user?.role
    ) {
      setRead({});
      setNotificationCount(0);
      return;
    }

    try {
      const storageKey =
        `notification-read-${String(
          user.role,
        ).toUpperCase()}-${user.id}`;

      const storedRead =
        localStorage.getItem(
          storageKey,
        );

      if (!storedRead) {
        setRead({});
        return;
      }

      const parsed =
        JSON.parse(
          storedRead,
        );

      if (
        parsed &&
        typeof parsed ===
          "object" &&
        !Array.isArray(parsed)
      ) {
        setRead(parsed);
      } else {
        setRead({});
      }
    } catch (error) {
      console.error(
        "[Navbar Read State]",
        error,
      );

      setRead({});
    }
  }, [
    user?.id,
    user?.role,
  ]);

  // =========================================================
  // LOAD NOTIFICATIONS
  // =========================================================

  const loadNotifications =
    async () => {
      if (
        !user?.id ||
        !user?.role
      ) {
        setNotifications([]);
        setNotificationCount(0);
        return;
      }

      try {
        const token =
          localStorage.getItem(
            "token",
          );

        if (!token) {
          setNotifications([]);
          setNotificationCount(0);
          return;
        }

        const response =
          await fetch(
            "/api/notifications",
            {
              method: "GET",

              headers: {
                Authorization:
                  `Bearer ${token}`,
              },

              cache: "no-store",
            },
          );

        if (!response.ok) {
          console.error(
            "[Navbar Notifications]",
            response.status,
          );

          return;
        }

        const payload =
          await response.json();

        const data =
          payload?.data?.data ??
          payload?.data ??
          [];

        if (
          !Array.isArray(data)
        ) {
          setNotifications([]);
          setNotificationCount(0);
          return;
        }

        /*
         * IMPORTANT:
         *
         * Always read the current ROLE-SPECIFIC storage.
         */

        const storageKey =
          `notification-read-${String(
            user.role,
          ).toUpperCase()}-${user.id}`;

        let currentRead = {};

        try {
          const storedRead =
            localStorage.getItem(
              storageKey,
            );

          if (storedRead) {
            const parsed =
              JSON.parse(
                storedRead,
              );

            if (
              parsed &&
              typeof parsed ===
                "object" &&
              !Array.isArray(parsed)
            ) {
              currentRead =
                parsed;
            }
          }
        } catch {
          currentRead = {};
        }

        setNotifications(data);
        setRead(currentRead);

        /*
         * Count unread notifications from BOTH sources:
         * - the server-side isRead flag
         * - the browser read map used for client-side tracking
         *
         * This prevents notifications from staying unread after
         * they were already marked read on the server or in the
         * current role's local storage map.
         */

        const unreadCount =
          data.reduce(
            (count, notification) => {
              const isReadByServer =
                Boolean(
                  notification?.isRead,
                );

              const isReadByClient =
                Boolean(
                  currentRead[
                    notification.id
                  ],
                );

              if (
                !isReadByServer &&
                !isReadByClient
              ) {
                return count + 1;
              }

              return count;
            },
            0,
          );

        setNotificationCount(
          unreadCount,
        );
      } catch (error) {
        console.error(
          "[Navbar] Unable to load notifications:",
          error,
        );
      }
    };

  // =========================================================
  // FETCH NOTIFICATIONS
  // =========================================================

  useEffect(() => {
    if (
      !user?.id ||
      !user?.role
    ) {
      return;
    }

    loadNotifications();

    /*
     * Check for newly-created notifications.
     */

    const interval =
      setInterval(
        loadNotifications,
        60000,
      );

    const handleFocus = () => {
      loadNotifications();
    };

    /*
     * Allow other components to force a refresh.
     */

    const handleNotificationUpdate =
      () => {
        loadNotifications();
      };

    /*
     * React ONLY to this exact user's + role's
     * notification read key.
     */

    const handleStorage = (
      event,
    ) => {
      const storageKey =
        `notification-read-${String(
          user.role,
        ).toUpperCase()}-${user.id}`;

      if (
        event.key ===
          storageKey ||
        event.key ===
          "token" ||
        event.key ===
          "user"
      ) {
        loadNotifications();
      }
    };

    window.addEventListener(
      "notifications-updated",
      handleNotificationUpdate,
    );

    window.addEventListener(
      "storage",
      handleStorage,
    );

    window.addEventListener(
      "focus",
      handleFocus,
    );

    return () => {
      clearInterval(interval);

      window.removeEventListener(
        "notifications-updated",
        handleNotificationUpdate,
      );

      window.removeEventListener(
        "storage",
        handleStorage,
      );

      window.removeEventListener(
        "focus",
        handleFocus,
      );
    };
  }, [
    user?.id,
    user?.role,
  ]);

  // =========================================================
  // CLOSE NOTIFICATION DROPDOWN
  // =========================================================

  useEffect(() => {
    const handleClickOutside =
      (event) => {
        if (
          notificationRef.current &&
          !notificationRef.current.contains(
            event.target,
          )
        ) {
          setShowNotifications(
            false,
          );
        }
      };

    document.addEventListener(
      "mousedown",
      handleClickOutside,
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside,
      );
    };
  }, []);

  // =========================================================
  // MARK ONE NOTIFICATION AS READ
  // =========================================================

  const markNotificationAsRead =
    async (notificationId) => {
      if (
        !user?.id ||
        !user?.role ||
        !notificationId
      ) {
        return;
      }

      const nextRead = {
        ...read,

        [notificationId]: true,
      };

      setRead(nextRead);

      const storageKey =
        getReadStorageKey();

      if (storageKey) {
        localStorage.setItem(
          storageKey,
          JSON.stringify(
            nextRead,
          ),
        );
      }

      try {
        await apiFetch(
          "/api/notifications",
          {
            method: "PATCH",
            body: JSON.stringify({
              id: notificationId,
            }),
          },
        );
      } catch (error) {
        console.error(
          "[Navbar] Unable to mark notification as read:",
          error,
        );
      }

      /*
       * Recalculate from the CURRENT notification feed using
       * both local and server read flags.
       */

      const nextCount =
        notifications.reduce(
          (count, notification) => {
            const isReadByServer =
              Boolean(
                notification?.isRead,
              );

            const isReadByClient =
              Boolean(
                nextRead[
                  notification.id
                ],
              );

            if (
              !isReadByServer &&
              !isReadByClient
            ) {
              return count + 1;
            }

            return count;
          },
          0,
        );

      setNotificationCount(
        nextCount,
      );

      window.dispatchEvent(
        new Event(
          "notifications-updated",
        ),
      );
    };

  // =========================================================
  // OPEN NOTIFICATION
  // =========================================================

  const openNotification = (
    notification,
  ) => {
    if (!notification) {
      return;
    }

    if (
      !read[
        notification.id
      ]
    ) {
      markNotificationAsRead(
        notification.id,
      );
    }

    setShowNotifications(
      false,
    );

    if (
      notification.href
    ) {
      router.push(
        notification.href,
      );

      return;
    }

    if (
      notification.kind ===
      "interview"
    ) {
      router.push(
        user?.role ===
          "EMPLOYER"
          ? "/interviews"
          : "/jobs/interviews",
      );

      return;
    }

    if (
      notification.kind ===
      "message"
    ) {
      router.push(
        "/messages",
      );

      return;
    }

    if (
      notification.kind ===
      "application"
    ) {
      router.push(
        "/applications",
      );

      return;
    }

    router.push(
      "/notifications",
    );
  };

  // =========================================================
  // MARK ALL AS READ
  // =========================================================

  const markAllAsRead =
    async () => {
      if (
        !user?.id ||
        !user?.role
      ) {
        return;
      }

      /*
       * IMPORTANT:
       *
       * Only the CURRENT USER'S CURRENT ROLE notification
       * feed is marked as read.
       *
       * This does NOT touch the other role.
       */

      const nextRead = {
        ...read,
      };

      notifications.forEach(
        (notification) => {
          nextRead[
            notification.id
          ] = true;
        },
      );

      setRead(nextRead);

      const storageKey =
        getReadStorageKey();

      if (storageKey) {
        localStorage.setItem(
          storageKey,
          JSON.stringify(
            nextRead,
          ),
        );
      }

      try {
        await apiFetch(
          "/api/notifications",
          {
            method: "PATCH",
            body: JSON.stringify({
              markAll: true,
            }),
          },
        );
      } catch (error) {
        console.error(
          "[Navbar] Unable to mark all notifications as read:",
          error,
        );
      }

      /*
       * All currently loaded notifications are now read.
       */

      setNotificationCount(0);

      window.dispatchEvent(
        new Event(
          "notifications-updated",
        ),
      );
    };

  // =========================================================
  // LOGOUT
  // =========================================================

  const logout = async () => {
    try {
      await logoutHandler();
    } catch (error) {
      console.error(
        "[Navbar Logout]",
        error,
      );
    }

    localStorage.removeItem(
      "token",
    );

    localStorage.removeItem(
      "user",
    );

    setUser(null);
    setNotifications([]);
    setRead({});
    setNotificationCount(0);
    setShowNotifications(
      false,
    );
    setAuthLoading(false);

    router.push(
      "/auth/login",
    );
  };

  // =========================================================
  // PROFILE ROUTE
  // =========================================================

  const profileHref =
    user?.role === "EMPLOYER"
      ? "/company-profile"
      : "/profile";

  // =========================================================
  // NOTIFICATION DATE
  // =========================================================

  const formatNotificationDate =
    (value) => {
      if (!value) {
        return "";
      }

      const date =
        new Date(value);

      if (
        Number.isNaN(
          date.getTime(),
        )
      ) {
        return "";
      }

      const now =
        new Date();

      const diff =
        now.getTime() -
        date.getTime();

      const seconds =
        Math.floor(
          diff / 1000,
        );

      if (seconds < 60) {
        return "Just now";
      }

      const minutes =
        Math.floor(
          seconds / 60,
        );

      if (minutes < 60) {
        return `${minutes}m`;
      }

      const hours =
        Math.floor(
          minutes / 60,
        );

      if (hours < 24) {
        return `${hours}h`;
      }

      const days =
        Math.floor(
          hours / 24,
        );

      if (days < 7) {
        return `${days}d`;
      }

      return date.toLocaleDateString(
        "en-US",
        {
          month: "short",
          day: "numeric",
        },
      );
    };

  // =========================================================
  // NOTIFICATION ICON
  // =========================================================

  const getNotificationIcon =
    (kind) => {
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

  const recentNotifications =
    notifications.slice(0, 8);

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <nav className="sticky top-0 z-50 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">

        {/* ===================================================
            LOGO
            =================================================== */}

        <Link
          href="/"
          className="flex items-center gap-2"
        >
          <span className="text-2xl">
            💼
          </span>

          <span className="text-xl font-bold text-sky-400">
            CareerHub
          </span>
        </Link>

        {/* ===================================================
            AUTHENTICATING
            ===================================================
            
            Do NOT show Login/Register here.
            This is what prevents the flash on /profile.
            =================================================== */}

        {authLoading ? (
          <div
            className="h-10 w-[96px]"
            aria-hidden="true"
          />
        ) : user ? (
          <div className="flex items-center gap-2">

            {/* =================================================
                NOTIFICATION BUTTON
                ================================================= */}

            <div
              ref={
                notificationRef
              }
              className="relative"
            >
              <button
                type="button"
                onClick={() =>
                  setShowNotifications(
                    (current) =>
                      !current,
                  )
                }
                aria-label="Notifications"
                className="relative flex h-10 min-w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 px-3 text-base transition hover:border-slate-600 hover:bg-slate-800"
              >
                <span className="leading-none">
                  🔔
                </span>

                {notificationCount >
                0 ? (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-slate-950 bg-red-500 px-1 text-[10px] font-bold leading-none text-white shadow-lg shadow-red-500/20">
                    {notificationCount >
                    99
                      ? "99+"
                      : notificationCount}
                  </span>
                ) : null}
              </button>

              {/* =================================================
                  NOTIFICATION DROPDOWN
                  ================================================= */}

              {showNotifications ? (
                <div className="absolute right-0 top-12 z-[60] w-[360px] overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl shadow-black/40 sm:w-[400px]">

                  {/* HEADER */}

                  <div className="flex items-center justify-between border-b border-slate-800 px-4 py-4">
                    <div>
                      <h2 className="text-lg font-bold text-white">
                        Notifications
                      </h2>

                      {notificationCount >
                      0 ? (
                        <p className="mt-0.5 text-xs text-slate-400">
                          {
                            notificationCount
                          }{" "}
                          unread
                        </p>
                      ) : (
                        <p className="mt-0.5 text-xs text-slate-500">
                          You're all caught up
                        </p>
                      )}
                    </div>

                    {notificationCount >
                    0 ? (
                      <button
                        type="button"
                        onClick={
                          markAllAsRead
                        }
                        className="text-xs font-semibold text-sky-400 transition hover:text-sky-300"
                      >
                        Mark all read
                      </button>
                    ) : null}
                  </div>

                  {/* LIST */}

                  <div className="max-h-[420px] overflow-y-auto">

                    {recentNotifications.length ===
                    0 ? (
                      <div className="px-6 py-10 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-xl">
                          🔔
                        </div>

                        <p className="mt-3 text-sm font-semibold text-slate-300">
                          No notifications
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          New applications,
                          messages and interviews
                          will appear here.
                        </p>
                      </div>
                    ) : (
                      recentNotifications.map(
                        (
                          notification,
                        ) => {
                          const isUnread =
                            !read[
                              notification.id
                            ];

                          return (
                            <button
                              key={
                                notification.id
                              }
                              type="button"
                              onClick={() =>
                                openNotification(
                                  notification,
                                )
                              }
                              className={`flex w-full gap-3 border-b border-slate-800 px-4 py-4 text-left transition last:border-b-0 ${
                                isUnread
                                  ? "bg-sky-500/5 hover:bg-sky-500/10"
                                  : "bg-slate-950 hover:bg-slate-900"
                              }`}
                            >
                              <div
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${
                                  isUnread
                                    ? "bg-sky-500/10"
                                    : "bg-slate-900"
                                }`}
                              >
                                {getNotificationIcon(
                                  notification.kind,
                                )}
                              </div>

                              <div className="min-w-0 flex-1">

                                <div className="flex items-start justify-between gap-2">
                                  <p
                                    className={`text-sm leading-5 ${
                                      isUnread
                                        ? "font-bold text-white"
                                        : "font-medium text-slate-300"
                                    }`}
                                  >
                                    {
                                      notification.title
                                    }
                                  </p>

                                  {isUnread ? (
                                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-sky-400" />
                                  ) : null}
                                </div>

                                <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">
                                  {
                                    notification.message
                                  }
                                </p>

                                <div className="mt-1.5 flex items-center justify-between gap-2">

                                  <p className="text-[11px] text-slate-600">
                                    {formatNotificationDate(
                                      notification.createdAt,
                                    )}
                                  </p>

                                  <span
                                    className={`text-[11px] font-semibold ${
                                      isUnread
                                        ? "text-sky-400"
                                        : "text-slate-600"
                                    }`}
                                  >
                                    View →
                                  </span>

                                </div>
                              </div>
                            </button>
                          );
                        },
                      )
                    )}

                  </div>

                  {/* FOOTER */}

                  <div className="border-t border-slate-800 p-2">
                    <Link
                      href="/notifications"
                      onClick={() =>
                        setShowNotifications(
                          false,
                        )
                      }
                      className="flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold text-sky-400 transition hover:bg-slate-900 hover:text-sky-300"
                    >
                      See all notifications
                    </Link>
                  </div>

                </div>
              ) : null}
            </div>

            {/* =================================================
                PROFILE
                ================================================= */}

            <Link
              href={profileHref}
              aria-label={
                user.role ===
                "EMPLOYER"
                  ? "Company profile"
                  : "My profile"
              }
              title={
                user.role ===
                "EMPLOYER"
                  ? "Company profile"
                  : "My profile"
              }
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-lg transition hover:border-sky-500 hover:bg-slate-800"
            >
              👤
            </Link>

          </div>
        ) : (
          /* ===================================================
             LOGGED OUT
             =================================================== */

          <div className="flex gap-2">

            <Link
              href="/auth/login"
              className="btn-secondary"
            >
              Login
            </Link>

            <Link
              href="/auth/register"
              className="btn-primary"
            >
              Register
            </Link>

          </div>
        )}

      </div>
    </nav>
  );
}