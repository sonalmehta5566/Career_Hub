"use client";

import { useEffect, useState } from "react";
import PageShell from "@/components/PageShell";
import { apiFetch, getStoredUser } from "@/lib/client";
import { useRouter } from "next/navigation";

export default function InterviewsPage() {
  const router = useRouter();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // =========================================================
  // LOAD SEEKER INTERVIEWS
  // =========================================================

  useEffect(() => {
    let mounted = true;

    const loadInterviews = async () => {
      try {
        const currentUser = getStoredUser();

        if (!currentUser) {
          router.replace("/auth/login");
          return;
        }

        /*
         * IMPORTANT:
         *
         * There is NO redirect to /dashboard here.
         *
         * This page is:
         *
         * /jobs/interviews
         *
         * and is specifically the seeker's scheduled
         * interviews page.
         */

        setLoading(true);
        setError("");

        const response =
          await apiFetch("/api/interviews");

        if (!mounted) {
          return;
        }

        const interviewData =
          Array.isArray(response)
            ? response
            : [];

        setItems(interviewData);
      } catch (err) {
        console.error(
          "[Seeker Interviews]",
          err
        );

        if (!mounted) {
          return;
        }

        setError(
          err?.message ||
            "Unable to load your interviews."
        );

        setItems([]);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadInterviews();

    return () => {
      mounted = false;
    };
  }, [router]);

  // =========================================================
  // FORMAT DATE
  // =========================================================

  const formatDate = (value) => {
    if (!value) {
      return "Date unavailable";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Date unavailable";
    }

    return date.toLocaleDateString(
      "en-US",
      {
        weekday: "short",
        year: "numeric",
        month: "long",
        day: "numeric",
      }
    );
  };

  // =========================================================
  // FORMAT TIME
  // =========================================================

  const formatTime = (value) => {
    if (!value) {
      return "Time unavailable";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Time unavailable";
    }

    return date.toLocaleTimeString(
      "en-US",
      {
        hour: "numeric",
        minute: "2-digit",
      }
    );
  };

  // =========================================================
  // SORT INTERVIEWS
  // =========================================================

  const sortedItems = [...items].sort(
    (a, b) =>
      new Date(
        a?.scheduledAt || 0
      ).getTime() -
      new Date(
        b?.scheduledAt || 0
      ).getTime()
  );

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <PageShell
      title="Scheduled Interviews"
      description="View your upcoming interviews and interview details."
    >
      {/* =====================================================
          ERROR
          ===================================================== */}

      {error ? (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
          {error}
        </div>
      ) : null}

      {/* =====================================================
          LOADING
          ===================================================== */}

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 px-6 py-14 text-center">
          <div className="mx-auto mb-4 h-7 w-7 animate-spin rounded-full border-2 border-slate-700 border-t-sky-400" />

          <p className="text-sm font-medium text-slate-300">
            Loading your interviews...
          </p>
        </div>
      ) : null}

      {/* =====================================================
          NO INTERVIEWS
          ===================================================== */}

      {!loading &&
      !error &&
      sortedItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 px-6 py-16 text-center">

          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900 text-2xl">
            📅
          </div>

          <h2 className="mt-5 text-xl font-bold text-white">
            No scheduled interviews
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
            When an employer schedules an
            interview for one of your
            applications, the interview details
            will appear here.
          </p>

          <button
            type="button"
            onClick={() =>
              router.push("/applications")
            }
            className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-sky-500 px-5 text-sm font-bold text-white transition hover:bg-sky-400"
          >
            View applications
          </button>

        </div>
      ) : null}

      {/* =====================================================
          INTERVIEWS
          ===================================================== */}

      {!loading &&
      !error &&
      sortedItems.length > 0 ? (
        <div className="space-y-4">

          {sortedItems.map(
            (interview) => (
              <div
                key={
                  interview.id
                }
                className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6"
              >

                <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">

                  {/* =========================================
                      INTERVIEW INFO
                      ========================================= */}

                  <div className="flex items-start gap-4">

                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-xl">
                      📅
                    </div>

                    <div>

                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Scheduled interview
                      </p>

                      <h2 className="mt-1 text-lg font-bold text-white">
                        {interview.job?.title ||
                          "Interview"}
                      </h2>

                      <p className="mt-1 text-sm font-medium text-slate-300">
                        {interview.job?.company ||
                          interview.employer?.name ||
                          "Company"}
                      </p>

                      {interview.job?.location ? (
                        <p className="mt-1 text-xs text-slate-500">
                          📍{" "}
                          {interview.job.location}
                        </p>
                      ) : null}

                    </div>

                  </div>

                  {/* =========================================
                      DATE / TIME
                      ========================================= */}

                  <div className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 lg:min-w-[260px]">

                    <div className="flex items-center gap-2">
                      <span>📅</span>

                      <span className="text-sm font-semibold text-slate-200">
                        {formatDate(
                          interview.scheduledAt
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span>🕐</span>

                      <span className="text-sm font-semibold text-slate-200">
                        {formatTime(
                          interview.scheduledAt
                        )}
                      </span>
                    </div>

                    <span className="mt-1 inline-flex w-fit items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                      ✓ Scheduled
                    </span>

                  </div>

                </div>

                {/* =========================================
                    EMPLOYER DETAILS
                    ========================================= */}

                <div className="mt-5 border-t border-slate-800 pt-5">

                  <div className="grid gap-4 sm:grid-cols-2">

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Employer
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-200">
                        {interview.employer?.name ||
                          "Employer"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Contact
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-200">
                        {interview.employer?.email ||
                          "Not available"}
                      </p>
                    </div>

                  </div>

                </div>

              </div>
            )
          )}

        </div>
      ) : null}
    </PageShell>
  );
}