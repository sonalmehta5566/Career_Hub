"use client";

import { useEffect, useState } from "react";
import PageShell from "@/components/PageShell";
import { apiFetch, getStoredUser } from "@/lib/client";
import { useRouter } from "next/navigation";

export default function InterviewsPage() {
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [applications, setApplications] = useState([]);
  const [interviews, setInterviews] = useState([]);

  const [loading, setLoading] = useState(true);
  const [scheduling, setScheduling] = useState(false);

  const [selectedApplication, setSelectedApplication] = useState(null);

  const [form, setForm] = useState({
    date: "",
    time: "",
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // =========================================================
  // LOAD EMPLOYER DATA
  // =========================================================

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [approvedCandidates, scheduledInterviews] =
        await Promise.all([
          apiFetch("/api/interviews?view=candidates"),
          apiFetch("/api/interviews"),
        ]);

      setApplications(
        Array.isArray(approvedCandidates)
          ? approvedCandidates
          : []
      );

      setInterviews(
        Array.isArray(scheduledInterviews)
          ? scheduledInterviews
          : []
      );
    } catch (err) {
      console.error("[Interviews] Load error:", err);

      setError(
        err?.message || "Unable to load interview data."
      );
    } finally {
      setLoading(false);
    }
  };

  // =========================================================
  // INITIAL LOAD
  // =========================================================

  useEffect(() => {
    const currentUser = getStoredUser();

    if (!currentUser) {
      router.replace("/auth/login");
      return;
    }

    if (currentUser.role !== "EMPLOYER") {
      router.replace("/jobs/dashboard");
      return;
    }

    setUser(currentUser);
    loadData();
  }, [router]);

  // =========================================================
  // OPEN SCHEDULE MODAL
  // =========================================================

  const openScheduleModal = (application) => {
    setSelectedApplication(application);

    setForm({
      date: "",
      time: "",
    });

    setError("");
    setSuccess("");
  };

  // =========================================================
  // CLOSE MODAL
  // =========================================================

  const closeScheduleModal = () => {
    if (scheduling) return;

    setSelectedApplication(null);

    setForm({
      date: "",
      time: "",
    });

    setError("");
    setSuccess("");
  };

  // =========================================================
  // FORM CHANGE
  // =========================================================

  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  // =========================================================
  // SCHEDULE INTERVIEW
  // =========================================================

  const scheduleInterview = async (event) => {
    event.preventDefault();

    if (!selectedApplication) {
      return;
    }

    if (!form.date || !form.time) {
      setError("Please select an interview date and time.");
      return;
    }

    const scheduledAt = new Date(
      `${form.date}T${form.time}`
    );

    if (Number.isNaN(scheduledAt.getTime())) {
      setError("Please enter a valid date and time.");
      return;
    }

    if (scheduledAt.getTime() <= Date.now()) {
      setError(
        "Interview date and time must be in the future."
      );
      return;
    }

    try {
      setScheduling(true);
      setError("");
      setSuccess("");

      // IMPORTANT:
      // Save the interview to PostgreSQL through the API.
      // Do NOT use localStorage here.

      const createdInterview = await apiFetch(
        "/api/interviews",
        {
          method: "POST",
          body: JSON.stringify({
            applicationId: selectedApplication.id,
            scheduledAt: scheduledAt.toISOString(),
          }),
        }
      );

      // Add the newly created database record
      // immediately to the current UI.

      setInterviews((current) => {
        const next = [...current, createdInterview];

        return next.sort(
          (a, b) =>
            new Date(a.scheduledAt).getTime() -
            new Date(b.scheduledAt).getTime()
        );
      });

      setSuccess(
        "Interview scheduled successfully."
      );

      // Refresh from database as an extra safety check.
      await loadData();

      setTimeout(() => {
        setSelectedApplication(null);

        setForm({
          date: "",
          time: "",
        });

        setSuccess("");
      }, 700);
    } catch (err) {
      console.error(
        "[Interviews] Schedule error:",
        err
      );

      setError(
        err?.message ||
          "Unable to schedule interview."
      );
    } finally {
      setScheduling(false);
    }
  };

  // =========================================================
  // DATE FORMAT
  // =========================================================

  const formatDate = (value) => {
    if (!value) {
      return "Date unavailable";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Date unavailable";
    }

    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  // =========================================================
  // TIME FORMAT
  // =========================================================

  const formatTime = (value) => {
    if (!value) {
      return "Time unavailable";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Time unavailable";
    }

    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  // =========================================================
  // TODAY FOR DATE INPUT
  // =========================================================

  const today = new Date()
    .toISOString()
    .split("T")[0];

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <PageShell
      title="Interviews"
      description="Schedule interviews with approved candidates and keep track of your upcoming conversations."
    >
      {/* =====================================================
          GLOBAL ERROR
          ===================================================== */}

      {error && !selectedApplication ? (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
          {error}
        </div>
      ) : null}

      {/* =====================================================
          LOADING
          ===================================================== */}

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 px-6 py-14 text-center">
          <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-sky-400" />

          <p className="text-sm font-medium text-slate-300">
            Loading interviews...
          </p>
        </div>
      ) : (
        <>
          {/* =================================================
              SUMMARY CARDS
              ================================================= */}

          <section className="mb-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/10 text-xl">
                  👥
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Approved candidates
                  </p>

                  <p className="mt-1 text-2xl font-bold text-white">
                    {applications.length}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-xl">
                  📅
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Scheduled interviews
                  </p>

                  <p className="mt-1 text-2xl font-bold text-white">
                    {interviews.length}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* =================================================
              APPROVED CANDIDATES
              ================================================= */}

          <section className="mb-10">
            <div className="mb-4">
              <h2 className="text-xl font-bold text-white">
                Approved candidates
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Candidates whose applications have been
                approved and are ready for interview scheduling.
              </p>
            </div>

            {!applications.length ? (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 px-6 py-12 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-xl">
                  👥
                </div>

                <h3 className="mt-4 text-base font-semibold text-white">
                  No approved candidates
                </h3>

                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
                  Approved applicants will appear here when
                  they are ready to be scheduled for an
                  interview.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {applications.map((application) => {
                  const alreadyScheduled = interviews.some(
                    (interview) =>
                      Number(interview.applicationId) ===
                      Number(application.id)
                  );

                  return (
                    <div
                      key={application.id}
                      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition hover:border-slate-700 hover:bg-slate-900 sm:p-6"
                    >
                      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-start gap-4">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-950 text-lg">
                            👤
                          </div>

                          <div className="min-w-0">
                            <h3 className="text-base font-bold text-white">
                              {application.seeker?.name ||
                                "Candidate"}
                            </h3>

                            <p className="mt-1 text-sm font-medium text-slate-300">
                              {application.job?.title ||
                                "Job"}
                            </p>

                            {application.job?.location ? (
                              <p className="mt-1 text-xs text-slate-500">
                                📍{" "}
                                {application.job.location}
                              </p>
                            ) : null}

                            {application.seeker?.email ? (
                              <p className="mt-1 text-xs text-slate-500">
                                {application.seeker.email}
                              </p>
                            ) : null}

                            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                              ✓ Application approved
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            openScheduleModal(application)
                          }
                          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-5 text-sm font-bold text-white transition hover:bg-sky-400 sm:w-auto"
                        >
                          📅

                          {alreadyScheduled
                            ? "Schedule again"
                            : "Schedule interview"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* =================================================
              SCHEDULED INTERVIEWS
              ================================================= */}

          <section>
            <div className="mb-4">
              <h2 className="text-xl font-bold text-white">
                Scheduled interviews
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Keep track of interviews you have scheduled
                with candidates.
              </p>
            </div>

            {!interviews.length ? (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 px-6 py-12 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-xl">
                  📅
                </div>

                <h3 className="mt-4 text-base font-semibold text-white">
                  No interviews scheduled
                </h3>

                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
                  Schedule an interview with an approved
                  candidate to see it here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {interviews.map((interview) => (
                  <div
                    key={interview.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6"
                  >
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex items-start gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-xl">
                          📅
                        </div>

                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Interview
                          </p>

                          <h3 className="mt-1 text-lg font-bold text-white">
                            {interview.job?.title ||
                              "Interview"}
                          </h3>

                          <p className="mt-1 text-sm font-medium text-slate-300">
                            Candidate:{" "}
                            {interview.seeker?.name ||
                              "Candidate"}
                          </p>

                          {interview.seeker?.email ? (
                            <p className="mt-1 text-xs text-slate-500">
                              {interview.seeker.email}
                            </p>
                          ) : null}

                          {interview.job?.location ? (
                            <p className="mt-1 text-xs text-slate-500">
                              📍 {interview.job.location}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 lg:min-w-[250px]">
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
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* =====================================================
          SCHEDULE INTERVIEW MODAL
          ===================================================== */}

      {selectedApplication ? (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/80 p-4 backdrop-blur-sm sm:items-center"
          onClick={closeScheduleModal}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl border border-slate-800 bg-slate-950 p-6 shadow-2xl sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            {/* HEADER */}

            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1">
                  <span className="text-xs font-semibold uppercase tracking-[0.15em] text-sky-300">
                    Schedule interview
                  </span>
                </div>

                <h2 className="mt-3 text-xl font-bold text-white">
                  {selectedApplication.seeker?.name ||
                    "Candidate"}
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  {selectedApplication.job?.title ||
                    "Job"}
                </p>
              </div>

              <button
                type="button"
                onClick={closeScheduleModal}
                disabled={scheduling}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white disabled:opacity-50"
              >
                ×
              </button>
            </div>

            {/* FORM */}

            <form
              onSubmit={scheduleInterview}
              className="mt-6 space-y-5"
            >
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-300">
                  Interview date
                </span>

                <input
                  type="date"
                  name="date"
                  value={form.date}
                  onChange={handleFormChange}
                  min={today}
                  disabled={scheduling}
                  required
                  className="h-12 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 text-sm text-white outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10 disabled:opacity-60"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-300">
                  Interview time
                </span>

                <input
                  type="time"
                  name="time"
                  value={form.time}
                  onChange={handleFormChange}
                  disabled={scheduling}
                  required
                  className="h-12 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 text-sm text-white outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10 disabled:opacity-60"
                />
              </label>

              {/* ERROR */}

              {error ? (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                  {error}
                </div>
              ) : null}

              {/* SUCCESS */}

              {success ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
                  {success}
                </div>
              ) : null}

              {/* BUTTONS */}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeScheduleModal}
                  disabled={scheduling}
                  className="h-11 rounded-lg border border-slate-700 bg-slate-900 px-5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={scheduling}
                  className="h-11 rounded-lg bg-sky-500 px-6 text-sm font-bold text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-700"
                >
                  {scheduling
                    ? "Scheduling..."
                    : "Schedule interview"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </PageShell>
  );
}