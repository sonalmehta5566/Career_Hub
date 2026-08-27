"use client";

import { useEffect, useMemo, useState } from "react";
import PageShell from "@/components/PageShell";
import {
  apiFetch,
  getStoredUser,
  getToken,
  shortDate,
} from "@/lib/client";
import { useRouter } from "next/navigation";

export default function ApplicantsPage() {
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [apps, setApps] = useState([]);
  const [interviews, setInterviews] = useState([]);

  const [filter, setFilter] = useState("ALL");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [updating, setUpdating] = useState(null);
  const [openingCv, setOpeningCv] = useState(null);

  const [selectedDepartment, setSelectedDepartment] =
    useState(null);

  // =========================================================
  // SCHEDULE INTERVIEW MODAL
  // =========================================================

  const [scheduleApplication, setScheduleApplication] =
    useState(null);

  const [scheduleForm, setScheduleForm] = useState({
    date: "",
    time: "",
  });

  const [scheduling, setScheduling] = useState(false);
  const [scheduleError, setScheduleError] = useState("");

  // =========================================================
  // LOAD APPLICATIONS + INTERVIEWS
  // =========================================================

  const load = async () => {
    setError("");
    setLoading(true);

    try {
      const applicationData = await apiFetch(
        "/api/dashboard/applications"
      );

      const receivedApplications = Array.isArray(
        applicationData
      )
        ? applicationData
        : [];

      setApps(receivedApplications);

      try {
        const interviewData =
          await apiFetch("/api/interviews");

        setInterviews(
          Array.isArray(interviewData)
            ? interviewData
            : []
        );
      } catch (interviewError) {
        console.error(
          "[Applicants] Interview load error:",
          interviewError
        );

        setInterviews([]);
      }
    } catch (e) {
      console.error(
        "[Applicants] Load error:",
        e
      );

      setError(
        e?.message ||
          "Unable to load applications."
      );

      setApps([]);
    } finally {
      setLoading(false);
    }
  };

  // =========================================================
  // AUTHENTICATION
  // =========================================================

  useEffect(() => {
    const currentUser = getStoredUser();

    if (!currentUser) {
      router.replace("/auth/login");
      return;
    }

    if (
      currentUser.role !== "SEEKER" &&
      currentUser.role !== "EMPLOYER"
    ) {
      router.replace("/auth/login");
      return;
    }

    if (!getToken()) {
      router.replace("/auth/login");
      return;
    }

    setUser(currentUser);
    load();
  }, [router]);

  // =========================================================
  // DEPARTMENT HELPERS
  // =========================================================

  function getDepartmentName(application) {
    return (
      application?.job?.department?.name ||
      application?.job?.departmentName ||
      application?.department?.name ||
      application?.departmentName ||
      "Other"
    );
  }

  function getDepartmentHead(application) {
    return (
      application?.job?.department?.headName ||
      application?.job?.departmentHeadName ||
      application?.department?.headName ||
      application?.departmentHeadName ||
      "—"
    );
  }

  // =========================================================
  // GET INTERVIEW FOR APPLICATION
  // =========================================================

  const getApplicationInterview = (
    applicationId
  ) => {
    const matching = interviews.filter(
      (interview) =>
        Number(interview?.applicationId) ===
        Number(applicationId)
    );

    if (matching.length === 0) {
      return null;
    }

    return matching.sort(
      (a, b) =>
        new Date(
          b?.scheduledAt || 0
        ).getTime() -
        new Date(
          a?.scheduledAt || 0
        ).getTime()
    )[0];
  };

  // =========================================================
  // INTERVIEW STATE
  // =========================================================

  const getInterviewState = (interview) => {
    if (!interview) {
      return "NONE";
    }

    const scheduledTime = new Date(
      interview.scheduledAt
    ).getTime();

    if (Number.isNaN(scheduledTime)) {
      return "SCHEDULED";
    }

    if (scheduledTime <= Date.now()) {
      return "COMPLETED";
    }

    return "SCHEDULED";
  };

  // =========================================================
  // FORMAT INTERVIEW DATE
  // =========================================================

  const formatInterviewDate = (value) => {
    if (!value) {
      return "—";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return date.toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // =========================================================
  // UPDATE APPLICATION STATUS
  // =========================================================

  const update = async (id, status) => {
    if (updating) {
      return;
    }

    setUpdating(id);
    setError("");

    try {
      await apiFetch(
        "/api/dashboard/applications",
        {
          method: "PATCH",
          body: JSON.stringify({
            id,
            status,
          }),
        }
      );

      await load();
    } catch (e) {
      console.error(
        "[Applicants Update]",
        e
      );

      setError(
        e?.message ||
          "Unable to update application."
      );
    } finally {
      setUpdating(null);
    }
  };

  // =========================================================
  // VIEW CV
  // =========================================================

  const viewCv = async (applicationId) => {
    if (openingCv) {
      return;
    }

    setOpeningCv(applicationId);
    setError("");

    try {
      const token = getToken();

      if (!token) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        router.push("/auth/login");
        return;
      }

      const response = await fetch(
        `/api/uploads/cv?applicationId=${encodeURIComponent(
          applicationId
        )}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }
      );

      if (!response.ok) {
        let message = `Unable to open CV. Server returned ${response.status}.`;

        const contentType =
          response.headers.get(
            "content-type"
          ) || "";

        if (
          contentType
            .toLowerCase()
            .includes(
              "application/json"
            )
        ) {
          try {
            const data =
              await response.json();

            message =
              data?.error ||
              data?.message ||
              message;
          } catch {}
        }

        if (response.status === 401) {
          localStorage.removeItem(
            "token"
          );
          localStorage.removeItem(
            "user"
          );

          router.push("/auth/login");
          return;
        }

        throw new Error(message);
      }

      const contentType =
        response.headers.get(
          "content-type"
        ) || "";

      if (
        !contentType
          .toLowerCase()
          .includes("application/pdf")
      ) {
        throw new Error(
          "The server did not return a PDF file."
        );
      }

      const blob =
        await response.blob();

      if (!blob || blob.size === 0) {
        throw new Error(
          "The CV file is empty or could not be loaded."
        );
      }

      const blobUrl =
        URL.createObjectURL(blob);

      const newWindow =
        window.open(
          "",
          "_blank"
        );

      if (!newWindow) {
        URL.revokeObjectURL(
          blobUrl
        );

        throw new Error(
          "Your browser blocked the CV window. Please allow pop-ups for this site."
        );
      }

      newWindow.location.href =
        blobUrl;

      setTimeout(() => {
        URL.revokeObjectURL(
          blobUrl
        );
      }, 60000);
    } catch (e) {
      console.error(
        "[Applicants CV]",
        e
      );

      setError(
        e?.message ||
          "Unable to open CV"
      );
    } finally {
      setOpeningCv(null);
    }
  };

  // =========================================================
  // OPEN SCHEDULE MODAL
  // =========================================================
  //
  // IMPORTANT:
  //
  // This function NEVER navigates.
  //
  // It only opens the schedule form on this page.
  // =========================================================

  const openScheduleModal = (
    application
  ) => {
    if (!application?.id) {
      return;
    }

    const status = String(
      application.status || ""
    )
      .trim()
      .toUpperCase();

    if (status !== "APPROVED") {
      setError(
        "Only approved applications can be scheduled for an interview."
      );

      return;
    }

    setError("");

    setScheduleApplication(
      application
    );

    setScheduleForm({
      date: "",
      time: "",
    });

    setScheduleError("");
  };

  // =========================================================
  // CLOSE SCHEDULE MODAL
  // =========================================================

  const closeScheduleModal = () => {
    if (scheduling) {
      return;
    }

    setScheduleApplication(null);

    setScheduleForm({
      date: "",
      time: "",
    });

    setScheduleError("");
  };

  // =========================================================
  // HANDLE DATE/TIME
  // =========================================================

  const handleScheduleChange = (
    event
  ) => {
    const {
      name,
      value,
    } = event.target;

    setScheduleForm(
      (current) => ({
        ...current,
        [name]: value,
      })
    );

    setScheduleError("");
  };

  // =========================================================
  // SCHEDULE INTERVIEW
  // =========================================================

  const handleScheduleInterview =
    async (event) => {
      event.preventDefault();
      event.stopPropagation();

      if (!scheduleApplication) {
        return;
      }

      if (
        !scheduleForm.date ||
        !scheduleForm.time
      ) {
        setScheduleError(
          "Please select an interview date and time."
        );

        return;
      }

      const scheduledDate =
        new Date(
          `${scheduleForm.date}T${scheduleForm.time}`
        );

      if (
        Number.isNaN(
          scheduledDate.getTime()
        )
      ) {
        setScheduleError(
          "Please enter a valid date and time."
        );

        return;
      }

      if (
        scheduledDate.getTime() <=
        Date.now()
      ) {
        setScheduleError(
          "Interview date and time must be in the future."
        );

        return;
      }

      setScheduling(true);
      setScheduleError("");
      setError("");

      try {
        /*
         * SAVE INTERVIEW.
         *
         * IMPORTANT:
         * There is NO router.push()
         * here.
         *
         * The employer remains on:
         *
         * /applicants
         */

        await apiFetch(
          "/api/interviews",
          {
            method: "POST",
            body: JSON.stringify({
              applicationId:
                Number(
                  scheduleApplication.id
                ),

              scheduledAt:
                scheduledDate.toISOString(),

              date:
                scheduleForm.date,

              time:
                scheduleForm.time,
            }),
          }
        );

        /*
         * Close modal.
         */

        setScheduleApplication(
          null
        );

        setScheduleForm({
          date: "",
          time: "",
        });

        setScheduleError("");

        /*
         * Reload applications and
         * interviews while staying
         * on the Applicants page.
         */

        await load();
      } catch (e) {
        console.error(
          "[Applicants Schedule Interview]",
          e
        );

        setScheduleError(
          e?.message ||
            "Unable to schedule interview."
        );
      } finally {
        setScheduling(false);
      }
    };

  // =========================================================
  // GROUP APPLICATIONS BY DEPARTMENT
  // =========================================================

  const departments = useMemo(
    () => {
      const map = new Map();

      apps.forEach(
        (application) => {
          const name =
            getDepartmentName(
              application
            );

          if (!map.has(name)) {
            map.set(name, {
              name,
              departmentHeadName:
                getDepartmentHead(
                  application
                ),
              applications: [],
            });
          }

          const department =
            map.get(name);

          department.applications.push(
            application
          );

          const head =
            getDepartmentHead(
              application
            );

          if (
            head &&
            head !== "—" &&
            (!department.departmentHeadName ||
              department.departmentHeadName ===
                "—")
          ) {
            department.departmentHeadName =
              head;
          }
        }
      );

      return Array.from(
        map.values()
      ).sort((a, b) =>
        a.name.localeCompare(
          b.name
        )
      );
    },
    [apps]
  );

  // =========================================================
  // SELECTED DEPARTMENT APPLICATIONS
  // =========================================================

  const selectedDepartmentApplications =
    selectedDepartment
      ? selectedDepartment.applications.filter(
          (application) => {
            if (filter === "ALL") {
              return true;
            }

            return (
              String(
                application.status ||
                  ""
              ).toUpperCase() ===
              filter
            );
          }
        )
      : [];

  // =========================================================
  // LOADING
  // =========================================================

  if (!user || loading) {
    return (
      <PageShell
        title="Applications"
        description="Manage and track applications."
      >
        <div className="empty">
          Loading applications...
        </div>
      </PageShell>
    );
  }

  // =========================================================
  // EMPLOYER SIDE
  // =========================================================

  if (
    user.role === "EMPLOYER"
  ) {
    // =======================================================
    // DEPARTMENT DETAIL
    // =======================================================

    if (selectedDepartment) {
      const total =
        selectedDepartment
          .applications.length;

      const pendingCount =
        selectedDepartment.applications.filter(
          (application) =>
            application.status ===
            "PENDING"
        ).length;

      const approvedCount =
        selectedDepartment.applications.filter(
          (application) =>
            application.status ===
            "APPROVED"
        ).length;

      const declinedCount =
        selectedDepartment.applications.filter(
          (application) =>
            application.status ===
            "DECLINED"
        ).length;

      return (
        <>
          <PageShell
            title="Applications"
            description="Manage candidate applications by department."
            actions={
              <button
                type="button"
                onClick={load}
                className="btn-secondary"
              >
                Refresh
              </button>
            }
          >
            {error && (
              <div className="alert mb-6">
                {error}
              </div>
            )}

            {/* BACK */}

            <button
              type="button"
              onClick={() => {
                setSelectedDepartment(
                  null
                );
                setFilter("ALL");
              }}
              className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-sky-400 transition hover:text-sky-300"
            >
              ← Back to departments
            </button>

            {/* DEPARTMENT HEADER */}

            <div className="mb-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Department
              </p>

              <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-white">
                    {
                      selectedDepartment.name
                    }
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    Department Head:{" "}
                    <span className="font-medium text-slate-300">
                      {
                        selectedDepartment.departmentHeadName ||
                        "—"
                      }
                    </span>
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5">
                  <span className="text-sm font-medium text-slate-300">
                    {total}
                  </span>

                  <span className="ml-1.5 text-xs text-slate-500">
                    {total === 1
                      ? "application"
                      : "applications"}
                  </span>
                </div>
              </div>
            </div>

            {/* FILTERS */}

            <div className="mb-5 flex flex-wrap items-center gap-2">
              {[
                {
                  key: "ALL",
                  count: total,
                },
                {
                  key: "PENDING",
                  count:
                    pendingCount,
                },
                {
                  key: "APPROVED",
                  count:
                    approvedCount,
                },
                {
                  key: "DECLINED",
                  count:
                    declinedCount,
                },
              ].map(
                ({
                  key,
                  count,
                }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setFilter(
                        key
                      )
                    }
                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                      filter ===
                      key
                        ? "border-sky-500/50 bg-sky-500/10 text-sky-300"
                        : "border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-300"
                    }`}
                  >
                    {key} {count}
                  </button>
                )
              )}
            </div>

            {/* CANDIDATE APPLICATIONS */}

            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/40">
              <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Candidate applications
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Review candidates and update application status.
                  </p>
                </div>

                <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-400">
                  {
                    selectedDepartmentApplications.length
                  }{" "}
                  {selectedDepartmentApplications.length ===
                  1
                    ? "candidate"
                    : "candidates"}
                </span>
              </div>

              {selectedDepartmentApplications.length ===
              0 ? (
                <div className="empty">
                  No applications match this filter.
                </div>
              ) : (
                <div className="space-y-4 p-5">
                  {selectedDepartmentApplications.map(
                    (
                      application
                    ) => {
                      const status =
                        String(
                          application.status ||
                            ""
                        ).toUpperCase();

                      const isApproved =
                        status ===
                        "APPROVED";

                      const interview =
                        isApproved
                          ? getApplicationInterview(
                              application.id
                            )
                          : null;

                      const interviewState =
                        isApproved
                          ? getInterviewState(
                              interview
                            )
                          : "NONE";

                      return (
                        <article
                          key={
                            application.id
                          }
                          className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5"
                        >
                          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                            {/* CANDIDATE */}

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-bold text-white">
                                  {application
                                    .seeker
                                    ?.name ||
                                    "Unknown Candidate"}
                                </h3>

                                <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-2.5 py-1 text-[10px] font-semibold text-sky-300">
                                  CANDIDATE
                                </span>

                                <span
                                  className={`status ${status.toLowerCase()}`}
                                >
                                  {
                                    application.status
                                  }
                                </span>
                              </div>

                              <p className="mt-1 text-sm text-slate-400">
                                {application
                                  .seeker
                                  ?.email ||
                                  "No email"}
                              </p>

                              <p className="mt-2 text-sm text-slate-500">
                                Applied for{" "}
                                <span className="text-slate-300">
                                  {application
                                    .job
                                    ?.title ||
                                    "Unknown Job"}
                                </span>
                              </p>

                              <p className="mt-1 text-xs text-slate-500">
                                Applied{" "}
                                {shortDate(
                                  application.createdAt
                                )}
                              </p>

                              {Array.isArray(
                                application
                                  .seeker
                                  ?.skills
                              ) &&
                                application
                                  .seeker
                                  .skills
                                  .length >
                                  0 && (
                                  <div className="mt-3 flex flex-wrap gap-2">
                                    {application.seeker.skills.map(
                                      (
                                        skill
                                      ) => (
                                        <span
                                          key={
                                            skill.id ||
                                            skill.name
                                          }
                                          className="tag"
                                        >
                                          {
                                            skill.name
                                          }
                                        </span>
                                      )
                                    )}
                                  </div>
                                )}
                            </div>

                            {/* ACTIONS */}

                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              {/* VIEW CV */}

                              <button
                                type="button"
                                onClick={() =>
                                  viewCv(
                                    application.id
                                  )
                                }
                                disabled={
                                  openingCv ===
                                  application.id
                                }
                                className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {openingCv ===
                                application.id
                                  ? "Opening..."
                                  : "View CV"}
                              </button>

                              {/* PENDING */}

                              {status ===
                                "PENDING" && (
                                <>
                                  <button
                                    type="button"
                                    disabled={
                                      updating ===
                                      application.id
                                    }
                                    onClick={() =>
                                      update(
                                        application.id,
                                        "APPROVED"
                                      )
                                    }
                                    className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {updating ===
                                    application.id
                                      ? "Saving..."
                                      : "Approve"}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={
                                      updating ===
                                      application.id
                                    }
                                    onClick={() =>
                                      update(
                                        application.id,
                                        "DECLINED"
                                      )
                                    }
                                    className="btn-danger disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {updating ===
                                    application.id
                                      ? "Saving..."
                                      : "Decline"}
                                  </button>
                                </>
                              )}

                              {/* APPROVED */}

                              {isApproved && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openScheduleModal(
                                      application
                                    )
                                  }
                                  className="btn-primary"
                                >
                                  📅{" "}
                                  {interviewState ===
                                  "SCHEDULED"
                                    ? "Schedule again"
                                    : "Schedule interview"}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* INTERVIEW INFO */}

                          {isApproved &&
                            interviewState ===
                              "SCHEDULED" &&
                            interview && (
                              <div className="mt-4 rounded-xl border border-sky-500/20 bg-sky-500/[0.04] px-4 py-3">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-400/70">
                                      Interview
                                    </p>

                                    <p className="mt-1 text-sm font-semibold text-slate-200">
                                      Scheduled
                                    </p>

                                    <p className="mt-1 text-xs text-slate-400">
                                      {formatInterviewDate(
                                        interview.scheduledAt
                                      )}
                                    </p>
                                  </div>

                                  <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-300">
                                    ✓ Scheduled
                                  </span>
                                </div>
                              </div>
                            )}

                          {/* COVER LETTER */}

                          {application.coverLetter && (
                            <div className="mt-4 rounded-xl border border-sky-500/10 bg-sky-500/[0.025] px-4 py-3">
                              <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-400/50">
                                Cover Letter
                              </p>

                              <p className="line-clamp-2 text-sm leading-5 text-slate-300">
                                {
                                  application.coverLetter
                                }
                              </p>
                            </div>
                          )}
                        </article>
                      );
                    }
                  )}
                </div>
              )}
            </div>
          </PageShell>

          {/* =====================================================
              SCHEDULE INTERVIEW MODAL
              ===================================================== */}

          {scheduleApplication && (
            <div
              className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
              onMouseDown={(event) => {
                if (
                  event.target ===
                    event.currentTarget &&
                  !scheduling
                ) {
                  closeScheduleModal();
                }
              }}
            >
              <div
                className="relative w-full max-w-2xl rounded-3xl border border-slate-700 bg-slate-950 p-7 shadow-2xl"
                onMouseDown={(event) => {
                  event.stopPropagation();
                }}
              >
                {/* HEADER */}

                <div className="flex items-start justify-between gap-5">
                  <div>
                    <span className="inline-flex rounded-full border border-sky-500/40 bg-sky-500/10 px-4 py-2 text-xs font-bold tracking-[0.16em] text-sky-300">
                      SCHEDULE INTERVIEW
                    </span>

                    <h2 className="mt-4 text-2xl font-bold text-white">
                      {scheduleApplication
                        .seeker
                        ?.name ||
                        "Candidate"}
                    </h2>

                    <p className="mt-1 text-lg text-slate-400">
                      {scheduleApplication
                        .job
                        ?.title ||
                        "Job"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={
                      closeScheduleModal
                    }
                    disabled={scheduling}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-lg font-semibold text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    ×
                  </button>
                </div>

                {/* FORM */}

                <form
                  onSubmit={
                    handleScheduleInterview
                  }
                  className="mt-7 space-y-6"
                >
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-slate-300">
                      Interview date
                    </span>

                    <input
                      type="date"
                      name="date"
                      value={
                        scheduleForm.date
                      }
                      onChange={
                        handleScheduleChange
                      }
                      min={
                        new Date()
                          .toISOString()
                          .split(
                            "T"
                          )[0]
                      }
                      disabled={
                        scheduling
                      }
                      className="field w-full"
                      required
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-slate-300">
                      Interview time
                    </span>

                    <input
                      type="time"
                      name="time"
                      value={
                        scheduleForm.time
                      }
                      onChange={
                        handleScheduleChange
                      }
                      disabled={
                        scheduling
                      }
                      className="field w-full"
                      required
                    />
                  </label>

                  {scheduleError && (
                    <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                      {
                        scheduleError
                      }
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={
                        closeScheduleModal
                      }
                      disabled={
                        scheduling
                      }
                      className="btn-secondary"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={
                        scheduling
                      }
                      className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {scheduling
                        ? "Scheduling..."
                        : "Schedule interview"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      );
    }

    // =======================================================
    // EMPLOYER DEPARTMENT OVERVIEW
    // =======================================================

    return (
      <PageShell
        title="Applications"
        description="Manage candidate applications by department."
        actions={
          <button
            type="button"
            onClick={load}
            className="btn-secondary"
          >
            Refresh
          </button>
        }
      >
        {error && (
          <div className="alert mb-6">
            {error}
          </div>
        )}

        {departments.length ===
        0 ? (
          <div className="empty">
            No candidates have applied to your jobs yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {departments.map(
              (department) => {
                const applicationCount =
                  department
                    .applications
                    .length;

                const pendingCount =
                  department
                    .applications
                    .filter(
                      (
                        application
                      ) =>
                        application.status ===
                        "PENDING"
                    ).length;

                const seekerIds =
                  new Set(
                    department.applications
                      .map(
                        (
                          application
                        ) =>
                          application
                            .seeker
                            ?.id
                      )
                      .filter(Boolean)
                  );

                return (
                  <button
                    key={
                      department.name
                    }
                    type="button"
                    onClick={() =>
                      setSelectedDepartment(
                        department
                      )
                    }
                    className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 text-left transition hover:border-sky-500/40"
                  >
                    <div className="flex items-start gap-4">
                      <div className="min-w-0 flex-1 pr-2">
                        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                          Department
                        </p>

                        <h3 className="mt-2 break-words text-xl font-semibold leading-7 text-white">
                          {
                            department.name
                          }
                        </h3>

                        <p className="mt-2 text-sm text-slate-500">
                          Department Head:{" "}
                          <span className="text-slate-300">
                            {
                              department.departmentHeadName ||
                              "—"
                            }
                          </span>
                        </p>
                      </div>

                      <div className="flex h-[76px] w-[76px] shrink-0 flex-col items-center justify-center rounded-xl border border-slate-700">
                        <strong className="text-2xl leading-none text-white">
                          {
                            seekerIds.size
                          }
                        </strong>

                        <span className="mt-1 text-[11px] text-slate-500">
                          {seekerIds.size ===
                          1
                            ? "SEEKER"
                            : "SEEKERS"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-slate-400">
                          📄{" "}
                          {
                            applicationCount
                          }{" "}
                          {applicationCount ===
                          1
                            ? "application"
                            : "applications"}
                        </span>

                        {pendingCount >
                          0 && (
                          <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-[9px] font-semibold text-amber-300">
                            {
                              pendingCount
                            }{" "}
                            pending
                          </span>
                        )}
                      </div>

                      <span className="text-sm font-medium text-sky-400">
                        View applications →
                      </span>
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

  // =========================================================
  // SEEKER SIDE
  // =========================================================

  const seekerFiltered =
    apps.filter(
      (application) => {
        if (filter === "ALL") {
          return true;
        }

        return (
          String(
            application.status ||
              ""
          ).toUpperCase() ===
          filter
        );
      }
    );

  const counts = {
    ALL: apps.length,

    PENDING:
      apps.filter(
        (application) =>
          application.status ===
          "PENDING"
      ).length,

    APPROVED:
      apps.filter(
        (application) =>
          application.status ===
          "APPROVED"
      ).length,

    DECLINED:
      apps.filter(
        (application) =>
          application.status ===
          "DECLINED"
      ).length,
  };

  return (
    <PageShell
      title="My Applications"
      description="Track every job you have applied for."
      actions={
        <button
          type="button"
          onClick={load}
          className="btn-secondary"
        >
          Refresh
        </button>
      }
    >
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          "ALL",
          "PENDING",
          "APPROVED",
          "DECLINED",
        ].map((key) => (
          <button
            key={key}
            type="button"
            onClick={() =>
              setFilter(key)
            }
            className={`card text-left transition ${
              filter === key
                ? "border-sky-500/50 bg-sky-500/5"
                : "hover:border-slate-700"
            }`}
          >
            <div className="text-xs font-medium text-slate-500">
              {key}
            </div>

            <div className="mt-1 text-2xl font-bold text-white">
              {counts[key]}
            </div>
          </button>
        ))}
      </div>

      {error && (
        <div className="alert mb-4">
          {error}
        </div>
      )}

      {seekerFiltered.length ===
      0 ? (
        <div className="empty">
          {apps.length
            ? "No applications match this filter."
            : (
              <>
                No applications yet.{" "}
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      "/jobs"
                    )
                  }
                  className="text-sky-400 hover:text-sky-300"
                >
                  Browse jobs →
                </button>
              </>
            )}
        </div>
      ) : (
        <div className="space-y-4">
          {seekerFiltered.map(
            (application) => {
              const interview =
                application.status ===
                "APPROVED"
                  ? getApplicationInterview(
                      application.id
                    )
                  : null;

              const interviewState =
                application.status ===
                "APPROVED"
                  ? getInterviewState(
                      interview
                    )
                  : "NONE";

              return (
                <article
                  key={
                    application.id
                  }
                  className="card"
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h2 className="text-lg font-semibold text-white">
                          {
                            application
                              .job
                              ?.title ||
                            "Job"
                          }
                        </h2>

                        <p className="mt-1 text-sky-400">
                          {
                            application
                              .job
                              ?.company
                              ?.name ||
                            application
                              .job
                              ?.companyName ||
                            "Company"
                          }
                        </p>

                        <p className="mt-2 text-sm text-slate-400">
                          {
                            application
                              .job
                              ?.location ||
                            "Location not specified"
                          }
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Applied{" "}
                          {shortDate(
                            application.createdAt
                          )}
                        </p>
                      </div>

                      <span
                        className={`status ${String(
                          application.status ||
                            ""
                        ).toLowerCase()}`}
                      >
                        {
                          application.status
                        }
                      </span>
                    </div>

                    {application.status ===
                      "APPROVED" &&
                      interviewState ===
                        "SCHEDULED" &&
                      interview && (
                        <div className="rounded-xl border border-sky-500/20 bg-sky-500/[0.04] px-4 py-3">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-400/70">
                            Interview
                          </p>

                          <p className="mt-1 text-sm font-semibold text-slate-200">
                            Interview scheduled
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            {formatInterviewDate(
                              interview.scheduledAt
                            )}
                          </p>
                        </div>
                      )}

                    {application.coverLetter && (
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                        <div className="mb-1 text-xs uppercase tracking-wide text-slate-500">
                          Cover Letter
                        </div>

                        <p className="text-sm leading-6 text-slate-300">
                          {
                            application.coverLetter
                          }
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-3 border-t border-slate-800 pt-4">
                      {application
                        .job
                        ?.id && (
                        <button
                          type="button"
                          onClick={() =>
                            router.push(
                              `/jobs/${application.job.id}`
                            )
                          }
                          className="btn-secondary"
                        >
                          View Job
                        </button>
                      )}

                      {application
                        .job
                        ?.employerId && (
                        <button
                          type="button"
                          onClick={() =>
                            router.push(
                              `/messages?userId=${application.job.employerId}&jobId=${application.job.id || ""}`
                            )
                          }
                          className="btn-secondary"
                        >
                          💬 Message
                        </button>
                      )}

                      {application.status ===
                        "APPROVED" &&
                        interviewState ===
                          "SCHEDULED" && (
                          <button
                            type="button"
                            onClick={() =>
                              router.push(
                                "/jobs/interviews"
                              )
                            }
                            className="btn-secondary"
                          >
                            📅 View interview
                          </button>
                        )}
                    </div>
                  </div>
                </article>
              );
            }
          )}
        </div>
      )}
    </PageShell>
  );
}