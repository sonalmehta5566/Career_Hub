"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import ConfirmModal from "@/components/ConfirmModal";
import {
  apiFetch,
  getStoredUser,
  getToken,
  shortDate,
} from "@/lib/client";
import { useRouter } from "next/navigation";

export default function ApplicationsPage() {
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [apps, setApps] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(null);
  const [openingCv, setOpeningCv] = useState(null);
  const [cancelConfirmApplication, setCancelConfirmApplication] =
    useState(null);

  const [selectedDepartment, setSelectedDepartment] = useState(null);

  // =========================================================
  // SCHEDULE INTERVIEW
  // Same scheduling logic/UI as app/interviews/page.js
  // =========================================================

  const [selectedApplication, setSelectedApplication] =
    useState(null);

  const [scheduleForm, setScheduleForm] = useState({
    date: "",
    time: "",
  });

  const [scheduling, setScheduling] = useState(false);
  const [scheduleError, setScheduleError] = useState("");
  const [scheduleSuccess, setScheduleSuccess] = useState("");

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

      setApps(
        Array.isArray(applicationData)
          ? applicationData
          : []
      );

      const currentUser = getStoredUser();

      if (
        currentUser?.role === "EMPLOYER" ||
        currentUser?.role === "SEEKER"
      ) {
        try {
          const interviewData = await apiFetch(
            "/api/interviews"
          );

          setInterviews(
            Array.isArray(interviewData)
              ? interviewData
              : []
          );
        } catch (interviewError) {
          console.error(
            "[Applications] Interview load error:",
            interviewError
          );

          setInterviews([]);
        }
      } else {
        setInterviews([]);
      }
    } catch (e) {
      console.error(
        "[Applications] Load error:",
        e
      );

      setError(
        e?.message ||
          "Unable to load applications."
      );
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
  // GET INTERVIEW FOR APPLICATION
  // =========================================================

  const getApplicationInterview = (applicationId) => {
    const matching = interviews.filter(
      (interview) =>
        Number(interview.applicationId) ===
        Number(applicationId)
    );

    if (matching.length === 0) {
      return null;
    }

    return matching.sort(
      (a, b) =>
        new Date(b.scheduledAt).getTime() -
        new Date(a.scheduledAt).getTime()
    )[0];
  };

  // =========================================================
  // INTERVIEW DISPLAY STATE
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
  // OPEN SCHEDULE MODAL
  // =========================================================
  //
  // IMPORTANT:
  // This does NOT navigate to /interviews.
  // It opens the same scheduling card directly here.
  // =========================================================

  const openScheduleModal = (application) => {
    if (!application) {
      return;
    }

    setSelectedApplication(application);

    setScheduleForm({
      date: "",
      time: "",
    });

    setScheduleError("");
    setScheduleSuccess("");
    setError("");
  };

  // =========================================================
  // CLOSE SCHEDULE MODAL
  // =========================================================

  const closeScheduleModal = () => {
    if (scheduling) {
      return;
    }

    setSelectedApplication(null);

    setScheduleForm({
      date: "",
      time: "",
    });

    setScheduleError("");
    setScheduleSuccess("");
  };

  // =========================================================
  // SCHEDULE FORM CHANGE
  // =========================================================

  const handleScheduleFormChange = (event) => {
    const {
      name,
      value,
    } = event.target;

    setScheduleForm((current) => ({
      ...current,
      [name]: value,
    }));

    setScheduleError("");
    setScheduleSuccess("");
  };

  // =========================================================
  // SCHEDULE INTERVIEW
  // EXACT SAME API LOGIC AS INTERVIEWS PAGE
  // =========================================================

  const scheduleInterview = async (event) => {
    event.preventDefault();

    if (!selectedApplication) {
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

    const scheduledAt = new Date(
      `${scheduleForm.date}T${scheduleForm.time}`
    );

    if (Number.isNaN(scheduledAt.getTime())) {
      setScheduleError(
        "Please enter a valid date and time."
      );

      return;
    }

    if (scheduledAt.getTime() <= Date.now()) {
      setScheduleError(
        "Interview date and time must be in the future."
      );

      return;
    }

    try {
      setScheduling(true);
      setScheduleError("");
      setScheduleSuccess("");

      // =====================================================
      // SAVE DIRECTLY TO DATABASE
      // NO REDIRECT TO /INTERVIEWS
      // =====================================================

      const createdInterview = await apiFetch(
        "/api/interviews",
        {
          method: "POST",
          body: JSON.stringify({
            applicationId:
              Number(selectedApplication.id),

            scheduledAt:
              scheduledAt.toISOString(),
          }),
        }
      );

      // =====================================================
      // UPDATE CURRENT PAGE IMMEDIATELY
      // =====================================================

      setInterviews((current) => {
        const next = [
          ...current,
          createdInterview,
        ];

        return next.sort(
          (a, b) =>
            new Date(
              a.scheduledAt
            ).getTime() -
            new Date(
              b.scheduledAt
            ).getTime()
        );
      });

      setScheduleSuccess(
        "Interview scheduled successfully."
      );

      // Refresh from database.
      await load();

      // Close after successful scheduling.
      setTimeout(() => {
        setSelectedApplication(null);

        setScheduleForm({
          date: "",
          time: "",
        });

        setScheduleSuccess("");
      }, 700);
    } catch (err) {
      console.error(
        "[Applications] Schedule error:",
        err
      );

      setScheduleError(
        err?.message ||
          "Unable to schedule interview."
      );
    } finally {
      setScheduling(false);
    }
  };

  // =========================================================
  // VIEW APPLICATION-SPECIFIC CV
  // =========================================================

  const viewCv = async (applicationId) => {
    if (
      applicationId === null ||
      applicationId === undefined ||
      applicationId === ""
    ) {
      setError(
        "Unable to open CV because the application ID is missing."
      );
      return;
    }

    if (openingCv !== null) {
      return;
    }

    const applicationKey = String(applicationId);

    setOpeningCv(applicationKey);
    setError("");

    try {
      const token = getToken();

      if (!token) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        router.push("/auth/login");
        return;
      }

      const url = `/api/uploads/cv?applicationId=${encodeURIComponent(
        applicationId
      )}`;

      const response = await fetch(url, {
        method: "GET",

        headers: {
          Authorization: `Bearer ${token}`,
        },

        cache: "no-store",
      });

      if (!response.ok) {
        const contentType =
          response.headers.get("content-type") ||
          "";

        let message = `Unable to open CV. Server returned ${response.status}.`;

        if (
          contentType.includes(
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
          } catch {
            // Keep default message.
          }
        } else {
          try {
            const text =
              await response.text();

            if (text) {
              message = text;
            }
          } catch {
            // Keep default message.
          }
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
          "Your browser blocked the PDF window. Please allow pop-ups for this site."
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
        "[Applications View CV]",
        e
      );

      setError(
        e?.message ||
          "Unable to open CV."
      );
    } finally {
      setOpeningCv(null);
    }
  };

  // =========================================================
  // EMPLOYER - APPROVE / DECLINE
  // =========================================================

  const updateApplicationStatus = async (
    applicationId,
    status
  ) => {
    const token = getToken();

    if (!token) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      router.push("/auth/login");
      return;
    }

    const actionKey =
      status === "APPROVED"
        ? `approve-${applicationId}`
        : `decline-${applicationId}`;

    setBusy(actionKey);
    setError("");

    try {
      const response = await fetch(
        `/api/applications/${applicationId}`,
        {
          method: "PATCH",

          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            status,
          }),
        }
      );

      const payload =
        await response
          .json()
          .catch(() => ({}));

      if (
        !response.ok ||
        payload.success === false
      ) {
        const message =
          payload?.error?.message ||
          payload?.error ||
          payload?.message ||
          `Unable to ${
            status === "APPROVED"
              ? "approve"
              : "decline"
          } application.`;

        throw new Error(message);
      }

      setApps((current) =>
        current.map(
          (application) =>
            Number(application.id) ===
            Number(applicationId)
              ? {
                  ...application,
                  status,
                }
              : application
        )
      );

      setSelectedDepartment(
        (current) => {
          if (!current) {
            return current;
          }

          return {
            ...current,

            applications:
              current.applications.map(
                (application) =>
                  Number(
                    application.id
                  ) ===
                  Number(applicationId)
                    ? {
                        ...application,
                        status,
                      }
                    : application
              ),
          };
        }
      );
    } catch (e) {
      console.error(
        "[Applications] Status update error:",
        e
      );

      setError(
        e?.message ||
          `Unable to ${
            status === "APPROVED"
              ? "approve"
              : "decline"
          } application.`
      );
    } finally {
      setBusy(null);
    }
  };

  // =========================================================
  // FILTER APPLICATIONS
  // =========================================================

  const filtered = useMemo(() => {
    if (filter === "ALL") {
      return apps;
    }

    return apps.filter(
      (application) =>
        application.status ===
        filter
    );
  }, [apps, filter]);

  // =========================================================
  // COUNTS
  // =========================================================

  const counts = {
    ALL: apps.length,

    PENDING: apps.filter(
      (application) =>
        application.status ===
        "PENDING"
    ).length,

    APPROVED: apps.filter(
      (application) =>
        application.status ===
        "APPROVED"
    ).length,

    DECLINED: apps.filter(
      (application) =>
        application.status ===
        "DECLINED"
    ).length,
  };

  // =========================================================
  // EMPLOYER DEPARTMENTS
  // =========================================================

  const departments = useMemo(() => {
    if (
      !user ||
      user.role !== "EMPLOYER"
    ) {
      return [];
    }

    const departmentMap =
      new Map();

    apps.forEach(
      (application) => {
        const job =
          application?.job;

        if (!job) {
          return;
        }

        const rawDepartment =
          typeof job.department ===
          "string"
            ? job.department.trim()
            : typeof job.departmentName ===
              "string"
            ? job.departmentName.trim()
            : "";

        const finalDepartment =
          rawDepartment ||
          "OTHER";

        const rawDepartmentHead =
          typeof job.departmentHeadName ===
          "string"
            ? job.departmentHeadName.trim()
            : typeof job.departmentHead ===
              "string"
            ? job.departmentHead.trim()
            : "";

        if (
          !departmentMap.has(
            finalDepartment
          )
        ) {
          departmentMap.set(
            finalDepartment,
            {
              name:
                finalDepartment,
              departmentHeadName:
                rawDepartmentHead,
              applications: [],
            }
          );
        }

        const departmentGroup =
          departmentMap.get(
            finalDepartment
          );

        departmentGroup.applications.push(
          application
        );

        if (
          rawDepartmentHead &&
          !departmentGroup.departmentHeadName
        ) {
          departmentGroup.departmentHeadName =
            rawDepartmentHead;
        }
      }
    );

    return Array.from(
      departmentMap.values()
    ).sort((a, b) =>
      a.name.localeCompare(
        b.name
      )
    );
  }, [apps, user]);

  // =========================================================
  // SEEKER - CANCEL APPLICATION
  // =========================================================

  const cancelApplication = (
    application
  ) => {
    if (!application) {
      return;
    }

    setCancelConfirmApplication(
      application
    );
    setError("");
  };

  const confirmCancelApplication =
    async () => {
      const application =
        cancelConfirmApplication;

      if (!application) {
        return;
      }

      setBusy(application.id);
      setError("");

      try {
        await apiFetch(
          `/api/jobs/${application.job.id}/apply`,
          {
            method: "DELETE",
          }
        );

        setCancelConfirmApplication(
          null
        );

        await load();
      } catch (e) {
        setError(
          e?.message ||
            "Unable to cancel application."
        );
      } finally {
        setBusy(null);
      }
    };

  // =========================================================
  // TODAY FOR DATE INPUT
  // =========================================================

  const today = new Date()
    .toISOString()
    .split("T")[0];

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

  if (user.role === "EMPLOYER") {
    // =======================================================
    // DEPARTMENT DETAIL
    // =======================================================

    if (selectedDepartment) {
      const departmentApplications =
        selectedDepartment.applications.filter(
          (application) => {
            if (filter === "ALL") {
              return true;
            }

            return (
              application.status ===
              filter
            );
          }
        );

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
                      {selectedDepartment.departmentHeadName ||
                        "—"}
                    </span>
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5">
                  <span className="text-sm font-medium text-slate-300">
                    {
                      selectedDepartment
                        .applications
                        .length
                    }
                  </span>

                  <span className="ml-1.5 text-xs text-slate-500">
                    {
                      selectedDepartment
                        .applications
                        .length === 1
                        ? "application"
                        : "applications"
                    }
                  </span>
                </div>
              </div>
            </div>

            <div className="mb-5 flex flex-wrap items-center gap-2">
              {[
                "ALL",
                "PENDING",
                "APPROVED",
                "DECLINED",
              ].map((key) => {
                const count =
                  key === "ALL"
                    ? selectedDepartment
                        .applications
                        .length
                    : selectedDepartment.applications.filter(
                        (application) =>
                          application.status ===
                          key
                      ).length;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setFilter(
                        key
                      )
                    }
                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                      filter === key
                        ? "border-sky-500/40 bg-sky-500/10 text-sky-300"
                        : "border-slate-800 bg-slate-900/60 text-slate-500 hover:border-slate-700 hover:text-slate-300"
                    }`}
                  >
                    {key}

                    <span className="ml-1.5 opacity-60">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {departmentApplications.length ===
            0 ? (
              <div className="empty">
                No applications match this filter.
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/40 shadow-[0_10px_40px_rgba(0,0,0,0.12)]">
                <div className="flex flex-col gap-3 border-b border-slate-800 bg-slate-900/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-[17px] font-semibold text-white">
                      Candidate applications
                    </h3>

                    <p className="mt-1 text-[13px] text-slate-500">
                      Review candidates and update application status.
                    </p>
                  </div>

                  <span className="w-fit rounded-full border border-slate-700 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-slate-400">
                    {
                      departmentApplications.length
                    }{" "}
                    {departmentApplications.length ===
                    1
                      ? "candidate"
                      : "candidates"}
                  </span>
                </div>

                <div>
                  {departmentApplications.map(
                    (
                      application,
                      index
                    ) => {
                      const seeker =
                        application.seeker ||
                        application.user;

                      const job =
                        application.job;

                      const approveBusy =
                        busy ===
                        `approve-${application.id}`;

                      const declineBusy =
                        busy ===
                        `decline-${application.id}`;

                      const anyStatusBusy =
                        approveBusy ||
                        declineBusy;

                      const initials =
                        seeker?.name
                          ? seeker.name
                              .split(" ")
                              .filter(
                                Boolean
                              )
                              .map(
                                (
                                  part
                                ) =>
                                  part[0]
                              )
                              .join("")
                              .slice(
                                0,
                                2
                              )
                              .toUpperCase()
                          : "A";

                      const status =
                        String(
                          application.status ||
                            ""
                        ).toUpperCase();

                      const statusClass =
                        status ===
                        "APPROVED"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : status ===
                            "DECLINED"
                          ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-300";

                      const interview =
                        getApplicationInterview(
                          application.id
                        );

                      const interviewState =
                        status ===
                        "APPROVED"
                          ? getInterviewState(
                              interview
                            )
                          : "NONE";

                      return (
                        <div
                          key={
                            application.id
                          }
                          className={`group relative px-5 py-5 transition hover:bg-slate-900/70 ${
                            index !==
                            departmentApplications.length -
                              1
                              ? "border-b border-slate-800"
                              : ""
                          }`}
                        >
                          <div className="absolute bottom-4 left-0 top-4 w-[2px] rounded-r-full bg-sky-500/30 opacity-0 transition group-hover:opacity-100" />

                          <div className="flex flex-col gap-5 xl:flex-row xl:items-center">
                            <div className="flex min-w-0 flex-1 items-center gap-4 rounded-xl border border-slate-800/70 bg-slate-950/20 px-3 py-3">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-sky-500/20 bg-sky-500/10 text-sm font-bold text-sky-300">
                                {initials}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="text-base font-semibold text-white">
                                    {seeker?.name ||
                                      "Candidate"}
                                  </h4>

                                  <span className="rounded-full border border-sky-500/15 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                                    Candidate
                                  </span>

                                  <span
                                    className={`rounded-md border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${statusClass}`}
                                  >
                                    {
                                      application.status
                                    }
                                  </span>
                                </div>

                                <p className="mt-1 truncate text-sm text-slate-400">
                                  {seeker?.email ||
                                    "No email provided"}
                                </p>

                                {job && (
                                  <p className="mt-2 text-sm text-slate-500">
                                    Applied for{" "}
                                    <span className="font-medium text-slate-200">
                                      {
                                        job.title
                                      }
                                    </span>
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-7 rounded-xl border border-slate-800/70 bg-slate-950/20 px-4 py-3 text-sm">
                              <div>
                                <p className="uppercase tracking-wider text-[10px] text-slate-600">
                                  Experience
                                </p>

                                <p className="mt-1 font-semibold text-slate-200">
                                  {application.yearsOfexperience ||
                                    "—"}
                                </p>
                              </div>

                              <div>
                                <p className="uppercase tracking-wider text-[10px] text-slate-600">
                                  Applied
                                </p>

                                <p className="mt-1 font-semibold text-slate-200">
                                  {shortDate(
                                    application.createdAt
                                  )}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-2 xl:justify-end">
                              <button
                                type="button"
                                disabled={
                                  openingCv ===
                                  String(
                                    application.id
                                  )
                                }
                                onClick={() =>
                                  viewCv(
                                    application.id
                                  )
                                }
                                className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 px-3.5 text-sm font-semibold text-slate-300 transition hover:border-sky-500/30 hover:bg-sky-500/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {openingCv ===
                                String(
                                  application.id
                                )
                                  ? "Opening..."
                                  : "View CV"}
                              </button>

                              {application.status ===
                              "PENDING" ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={
                                      anyStatusBusy
                                    }
                                    onClick={() =>
                                      updateApplicationStatus(
                                        application.id,
                                        "APPROVED"
                                      )
                                    }
                                    className="inline-flex h-9 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 text-sm font-semibold text-emerald-300 transition hover:border-emerald-400/40 hover:bg-emerald-500/15 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {approveBusy
                                      ? "Saving..."
                                      : "Approve"}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={
                                      anyStatusBusy
                                    }
                                    onClick={() =>
                                      updateApplicationStatus(
                                        application.id,
                                        "DECLINED"
                                      )
                                    }
                                    className="inline-flex h-9 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 text-sm font-semibold text-rose-300 transition hover:border-rose-400/40 hover:bg-rose-500/15 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {declineBusy
                                      ? "Saving..."
                                      : "Decline"}
                                  </button>
                                </>
                              ) : null}

                              {/* =================================================
                                  FIXED:
                                  NO LINK TO /INTERVIEWS ANYMORE.
                                  OPEN THE SAME SCHEDULING CARD DIRECTLY.
                                  ================================================= */}

                              {application.status ===
                              "APPROVED" ? (
                                interviewState ===
                                "NONE" ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openScheduleModal(
                                        application
                                      )
                                    }
                                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3.5 text-sm font-semibold text-sky-300 transition hover:border-sky-400/50 hover:bg-sky-500/15 hover:text-sky-200"
                                  >
                                    <span>
                                      📅
                                    </span>

                                    <span>
                                      Schedule interview
                                    </span>
                                  </button>
                                ) : interviewState ===
                                  "SCHEDULED" ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openScheduleModal(
                                        application
                                      )
                                    }
                                    className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-sky-500/25 bg-sky-500/10 px-3.5 py-1.5 text-sm font-semibold text-sky-300 transition hover:border-sky-400/40 hover:bg-sky-500/15"
                                  >
                                    <span>
                                      📅
                                    </span>

                                    <div className="text-left">
                                      <div>
                                        Schedule again
                                      </div>

                                      <div className="text-[11px] font-normal text-sky-400/70">
                                        {formatInterviewDate(
                                          interview?.scheduledAt
                                        )}
                                      </div>
                                    </div>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openScheduleModal(
                                        application
                                      )
                                    }
                                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 text-sm font-semibold text-slate-400 transition hover:border-slate-600 hover:text-slate-300"
                                  >
                                    <span>
                                      ✓
                                    </span>

                                    Schedule again
                                  </button>
                                )
                              ) : null}
                            </div>
                          </div>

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
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            )}
          </PageShell>

          {/* =====================================================
              EXACT SCHEDULING CARD
              ===================================================== */}

          {selectedApplication ? (
            <div
              className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/80 p-4 backdrop-blur-sm sm:items-center"
              onClick={closeScheduleModal}
            >
              <div
                className="w-full max-w-lg rounded-t-3xl border border-slate-800 bg-slate-950 p-6 shadow-2xl sm:rounded-3xl"
                onClick={(event) =>
                  event.stopPropagation()
                }
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1">
                      <span className="text-xs font-semibold uppercase tracking-[0.15em] text-sky-300">
                        Schedule interview
                      </span>
                    </div>

                    <h2 className="mt-3 text-xl font-bold text-white">
                      {selectedApplication.seeker?.name ||
                        selectedApplication.user?.name ||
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
                      value={
                        scheduleForm.date
                      }
                      onChange={
                        handleScheduleFormChange
                      }
                      min={today}
                      disabled={
                        scheduling
                      }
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
                      value={
                        scheduleForm.time
                      }
                      onChange={
                        handleScheduleFormChange
                      }
                      disabled={
                        scheduling
                      }
                      required
                      className="h-12 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 text-sm text-white outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10 disabled:opacity-60"
                    />
                  </label>

                  {scheduleError ? (
                    <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                      {scheduleError}
                    </div>
                  ) : null}

                  {scheduleSuccess ? (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
                      {scheduleSuccess}
                    </div>
                  ) : null}

                  <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={
                        closeScheduleModal
                      }
                      disabled={
                        scheduling
                      }
                      className="h-11 rounded-lg border border-slate-700 bg-slate-900 px-5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={
                        scheduling
                      }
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
        </>
      );
    }

    // =======================================================
    // EMPLOYER DEPARTMENT OVERVIEW
    // =======================================================

    return (
      <PageShell
        title="Candidate Applications"
        description="Review and manage applications by department."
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

        {departments.length === 0 ? (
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
                  department.applications.filter(
                    (application) =>
                      application.status ===
                      "PENDING"
                  ).length;

                return (
                  <button
                    key={
                      department.name
                    }
                    type="button"
                    onClick={() => {
                      setSelectedDepartment(
                        department
                      );

                      setFilter("ALL");
                    }}
                    className="group rounded-2xl border border-slate-800 bg-slate-900/50 p-5 text-left transition hover:-translate-y-0.5 hover:border-sky-500/30 hover:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-5">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                          Department
                        </p>

                        <h3 className="mt-2 break-words text-lg font-semibold text-white">
                          {
                            department.name
                          }
                        </h3>

                        <p className="mt-2 text-sm text-slate-500">
                          Department Head:{" "}
                          <span className="font-medium text-slate-300">
                            {
                              department.departmentHeadName ||
                              "—"
                            }
                          </span>
                        </p>
                      </div>

                      <div className="flex h-[72px] w-[82px] shrink-0 flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-950/70">
                        <span className="text-2xl font-bold text-white">
                          {
                            applicationCount
                          }
                        </span>

                        <span className="mt-1 text-[9px] font-medium uppercase tracking-wider text-slate-600">
                          {applicationCount ===
                          1
                            ? "Application"
                            : "Applications"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-500">
                          {
                            applicationCount
                          }{" "}
                          {applicationCount ===
                          1
                            ? "application"
                            : "applications"}
                        </span>

                        {pendingCount > 0 && (
                          <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-[9px] font-semibold text-amber-300">
                            {
                              pendingCount
                            }{" "}
                            pending
                          </span>
                        )}
                      </div>

                      <span className="text-xs font-semibold text-sky-400 transition group-hover:text-sky-300">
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

      {filtered.length === 0 ? (
        <div className="empty">
          {apps.length ? (
            "No applications match this filter."
          ) : (
            <>
              No applications yet.{" "}
              <Link
                href="/jobs"
                className="text-sky-400 hover:text-sky-300"
              >
                Browse jobs →
              </Link>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map(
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

              const applicationCvKey =
                String(application.id);

              return (
                <article
                  key={
                    application.id
                  }
                  className="card"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                      <h2 className="text-lg font-semibold text-white">
                        {
                          application
                            .job
                            .title
                        }
                      </h2>

                      <p className="mt-1 text-sky-400">
                        {
                          application
                            .job
                            .company
                        }
                      </p>

                      <p className="mt-1 text-sm text-slate-400">
                        Applied{" "}
                        {shortDate(
                          application.createdAt
                        )}{" "}
                        · Deadline{" "}
                        {shortDate(
                          application
                            .job
                            .deadline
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

                  <div className="mt-4 grid gap-3 text-sm text-slate-400 sm:grid-cols-2">
                    <div>
                      Experience:{" "}
                      <span className="text-slate-200">
                        {
                          application.yearsOfexperience ||
                          "—"
                        }
                      </span>
                    </div>

                    <div>
                      CV:{" "}
                      <button
                        type="button"
                        disabled={
                          openingCv ===
                          applicationCvKey
                        }
                        onClick={() =>
                          viewCv(
                            application.id
                          )
                        }
                        className="text-sky-400 hover:text-sky-300 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {openingCv ===
                        applicationCvKey
                          ? "Opening..."
                          : "View PDF"}
                      </button>
                    </div>
                  </div>

                  {application.coverLetter && (
                    <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-300">
                      <div className="mb-1 text-xs uppercase tracking-wide text-slate-500">
                        Cover Letter
                      </div>

                      {
                        application.coverLetter
                      }
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    {application.status ===
                      "PENDING" && (
                      <button
                        type="button"
                        onClick={() =>
                          cancelApplication(
                            application
                          )
                        }
                        disabled={
                          busy ===
                          application.id
                        }
                        className="btn-secondary"
                      >
                        {busy ===
                        application.id
                          ? "Cancelling..."
                          : "Cancel application"}
                      </button>
                    )}

                    {application.status ===
                      "APPROVED" && (
                      <>
                        {interviewState ===
                        "NONE" ? (
                          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm font-medium text-slate-500">
                            <span>
                              📅
                            </span>

                            <span>
                              Interview not scheduled yet
                            </span>
                          </div>
                        ) : interviewState ===
                          "SCHEDULED" ? (
                          <Link
                            href="/jobs/interviews"
                            className="inline-flex items-center gap-2 rounded-lg border border-sky-500/25 bg-sky-500/10 px-3.5 py-2 text-sm font-semibold text-sky-300 transition hover:border-sky-400/40"
                          >
                            <span>
                              📅
                            </span>

                            <span>
                              Interview scheduled
                            </span>

                            <span className="text-xs font-normal text-sky-400/70">
                              ·{" "}
                              {
                                formatInterviewDate(
                                  interview?.scheduledAt
                                )
                              }
                            </span>
                          </Link>
                        ) : (
                          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-semibold text-slate-400">
                            <span>
                              ✓
                            </span>

                            <span>
                              Interview completed
                            </span>
                          </div>
                        )}
                      </>
                    )}

                    <Link
                      href="/jobs"
                      className="btn-secondary"
                    >
                      Find more jobs
                    </Link>
                  </div>
                </article>
              );
            }
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(
          cancelConfirmApplication
        )}
        icon="🗑️"
        title="Cancel Application"
        message={
          cancelConfirmApplication
            ? `Are you sure you want to cancel your application for ${cancelConfirmApplication.job.title}?`
            : "Are you sure you want to cancel this application?"
        }
        confirmText="Yes"
        cancelText="No"
        confirming={Boolean(busy)}
        onCancel={() => {
          if (!busy) {
            setCancelConfirmApplication(
              null
            );
          }
        }}
        onConfirm={
          confirmCancelApplication
        }
      />
    </PageShell>
  );
}