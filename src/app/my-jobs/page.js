"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import PageShell from "@/components/PageShell";
import ConfirmModal from "@/components/ConfirmModal";

import {
  apiFetch,
  getStoredUser,
  money,
  shortDate,
} from "@/lib/client";

function isJobClosed(deadline) {
  if (!deadline) return false;

  const date = new Date(deadline);

  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return date.getTime() < Date.now();
}

function formatJobType(type) {
  if (!type) return "—";

  return String(type)
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function getApplicantCount(job) {
  if (
    typeof job?.applicationCount === "number" &&
    Number.isFinite(job.applicationCount)
  ) {
    return job.applicationCount;
  }

  if (
    typeof job?.applicationCount === "string" &&
    job.applicationCount.trim() !== ""
  ) {
    const count = Number(job.applicationCount);

    if (Number.isFinite(count)) {
      return count;
    }
  }

  if (Array.isArray(job?.applications)) {
    return job.applications.length;
  }

  if (
    typeof job?.applicantsCount === "number" &&
    Number.isFinite(job.applicantsCount)
  ) {
    return job.applicantsCount;
  }

  if (
    typeof job?._count?.applications === "number"
  ) {
    return job._count.applications;
  }

  return 0;
}

function getMessageCount(jobId, messages) {
  if (!Array.isArray(messages)) {
    return 0;
  }

  return messages.filter(
    (message) =>
      Number(message?.jobId) === Number(jobId)
  ).length;
}

function InfoItem({
  icon,
  label,
  value,
  valueClass = "text-slate-100",
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-500">
        <span className="text-base leading-none">
          {icon}
        </span>

        <span>{label}</span>
      </div>

      <p
        className={`mt-2 truncate text-[15px] font-medium ${valueClass}`}
      >
        {value || "Not specified"}
      </p>
    </div>
  );
}

function CounterCard({
  icon,
  title,
  subtitle,
  count,
  href,
  iconClass,
}) {
  return (
    <Link
      href={href}
      className="group flex min-w-0 cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-4 transition hover:border-sky-500/40 hover:bg-slate-950/70"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-lg ${iconClass}`}
        >
          {icon}
        </div>

        <div className="min-w-0">
          <p className="font-medium text-slate-100">
            {title}
          </p>

          <p className="mt-0.5 truncate text-xs text-slate-500">
            {subtitle}
          </p>
        </div>
      </div>

      <span className="ml-3 text-2xl font-semibold text-white">
        {count}
      </span>
    </Link>
  );
}

function JobCard({
  job,
  messageCount,
  onDelete,
}) {
  const [
    contactOpen,
    setContactOpen,
  ] = useState(false);

  const applicantCount =
    getApplicantCount(job);

  const closed =
    isJobClosed(job.deadline);

  const phone =
    job.contactPhone ||
    job.phone ||
    "";

  const email =
    job.contactEmail ||
    job.employer?.email ||
    "";

  /*
   * =========================================================
   * IMPORTANT
   * =========================================================
   *
   * The Message button passes ONLY the selected job ID.
   *
   * messages/page.js will then:
   *
   * 1. Find existing conversations for this job.
   * 2. If one exists, open the conversation/reply area.
   * 3. If none exists, start the new-conversation flow
   *    for this job.
   *
   * No UI is changed here.
   */

  const messageUrl =
    `/messages?jobId=${encodeURIComponent(
      Number(job.id)
    )}`;

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/50 shadow-xl shadow-black/10">

      {/* HEADER */}

      <div className="border-b border-slate-800 px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">

              <h2 className="break-words text-xl font-bold text-white">
                {job.title || "Untitled Job"}
              </h2>

              {closed ? (
                <span className="rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  Closed
                </span>
              ) : (
                <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Active
                </span>
              )}

            </div>

            <p className="mt-2 text-sm text-slate-400">
              {job.company || "Company"}
            </p>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <p className="text-xs uppercase tracking-wider text-slate-500">
              Salary
            </p>

            <p className="mt-1 text-lg font-bold text-sky-300">
              {money(job.salary)}
            </p>
          </div>

        </div>
      </div>

      {/* JOB INFORMATION */}

      <div className="px-5 py-5 sm:px-6">

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">

          <InfoItem
            icon="📍"
            label="Location"
            value={job.location}
          />

          <InfoItem
            icon="💼"
            label="Job Type"
            value={formatJobType(job.type)}
          />

          <InfoItem
            icon="📅"
            label="Posted"
            value={
              job.createdAt
                ? shortDate(job.createdAt)
                : "Not available"
            }
          />

          <InfoItem
            icon="⏰"
            label="Deadline"
            value={
              job.deadline
                ? shortDate(job.deadline)
                : "No deadline"
            }
            valueClass={
              closed
                ? "text-rose-300"
                : "text-amber-200"
            }
          />

        </div>

        {/* DESCRIPTION */}

        {job.description ? (
          <div className="mt-6">

            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Description
            </p>

            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">
              {job.description}
            </p>

          </div>
        ) : null}

        {/* CONTACT */}

        <div className="mt-5">

          <button
            type="button"
            onClick={() =>
              setContactOpen(
                (current) => !current
              )
            }
            className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-sky-500/40 hover:bg-slate-800"
          >
            {contactOpen
              ? "Hide Contact Info"
              : "View Contact Info"}
          </button>

          {contactOpen ? (
            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/50 p-4">

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Phone
                  </span>

                  <span className="truncate text-right text-slate-200">
                    {phone || "Not available"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Email
                  </span>

                  <span className="truncate text-right text-slate-200">
                    {email || "Not available"}
                  </span>
                </div>

              </div>

            </div>
          ) : null}

        </div>

        {/* APPLICANTS + MESSAGES */}

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">

          <CounterCard
            icon="👥"
            title="Applicants"
            subtitle="Applications received"
            count={applicantCount}
            href={`/applicants?jobId=${job.id}`}
            iconClass="text-violet-400"
          />

          {/* ONLY THE LINK LOGIC IS IMPORTANT HERE */}

          <CounterCard
            icon="💬"
            title="Messages"
            subtitle="Total messages"
            count={messageCount}
            href={messageUrl}
            iconClass="text-sky-400"
          />

        </div>

        {/* ACTIONS */}

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto_auto]">

          <Link
            href={`/applicants?jobId=${job.id}`}
            className="inline-flex min-h-[46px] cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-900/70 px-5 text-sm font-semibold text-slate-100 transition hover:border-sky-500/50 hover:bg-sky-500/10 hover:text-sky-300"
          >
            View Applicants
          </Link>

          <Link
            href={`/post-job?edit=${job.id}`}
            className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-5 text-sm font-semibold text-slate-200 transition hover:border-sky-500/50 hover:bg-sky-500/10 hover:text-sky-300"
          >
            <span>✏️</span>
            Edit
          </Link>

          <button
            type="button"
            onClick={() => onDelete(job.id)}
            className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/5 px-5 text-sm font-semibold text-rose-300 transition hover:border-rose-500/60 hover:bg-rose-500/10"
          >
            <span>🗑️</span>
            Delete
          </button>

        </div>

      </div>
    </article>
  );
}

export default function MyJobsPage() {
  const router =
    useRouter();

  const [jobs, setJobs] =
    useState([]);

  const [messages, setMessages] =
    useState([]);

  const [error, setError] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [
    deleteConfirmJob,
    setDeleteConfirmJob,
  ] = useState(null);

  const [
    deletingJobId,
    setDeletingJobId,
  ] = useState(null);

  /*
   * =========================================================
   * LOAD JOBS
   * =========================================================
   */

  const loadJobs =
    useCallback(async () => {
      setLoading(true);
      setError("");

      try {
        const jobsResponse =
          await apiFetch(
            "/api/jobs?mine=true"
          );

        let loadedJobs = [];

        if (
          Array.isArray(
            jobsResponse
          )
        ) {
          loadedJobs =
            jobsResponse;
        } else if (
          Array.isArray(
            jobsResponse?.jobs
          )
        ) {
          loadedJobs =
            jobsResponse.jobs;
        } else if (
          Array.isArray(
            jobsResponse?.data
          )
        ) {
          loadedJobs =
            jobsResponse.data;
        }

        setJobs(
          loadedJobs
        );

        /*
         * Load messages only for displaying
         * the existing count on each job card.
         */

        try {
          const messageResponse =
            await apiFetch(
              "/api/messages"
            );

          let loadedMessages = [];

          if (
            Array.isArray(
              messageResponse
            )
          ) {
            loadedMessages =
              messageResponse;
          } else if (
            Array.isArray(
              messageResponse?.data
            )
          ) {
            loadedMessages =
              messageResponse.data;
          } else if (
            Array.isArray(
              messageResponse?.messages
            )
          ) {
            loadedMessages =
              messageResponse.messages;
          }

          setMessages(
            loadedMessages
          );
        } catch (
          messageError
        ) {
          console.error(
            "[My Jobs] Unable to load messages:",
            messageError
          );

          setMessages([]);
        }
      } catch (err) {
        console.error(
          "[My Jobs] Unable to load jobs:",
          err
        );

        setError(
          err?.message ||
            "Unable to load jobs"
        );
      } finally {
        setLoading(false);
      }
    }, []);

  /*
   * =========================================================
   * AUTH
   * =========================================================
   */

  useEffect(() => {
    const user =
      getStoredUser();

    if (
      !user ||
      user.role !==
        "EMPLOYER"
    ) {
      router.replace(
        "/auth/login"
      );

      return;
    }

    loadJobs();
  }, [
    router,
    loadJobs,
  ]);

  /*
   * =========================================================
   * DELETE
   * =========================================================
   */

  const removeJob =
    (jobId) => {
      const job =
        jobs.find(
          (item) =>
            Number(item?.id) ===
            Number(jobId)
        );

      if (!job) {
        return;
      }

      setDeleteConfirmJob(
        job
      );

      setError("");
    };

  const confirmRemoveJob =
    async () => {
      const job =
        deleteConfirmJob;

      if (!job) {
        return;
      }

      const jobId =
        job.id;

      try {
        setDeletingJobId(
          jobId
        );

        setError("");

        await apiFetch(
          `/api/jobs/${jobId}`,
          {
            method: "DELETE",
          }
        );

        setJobs(
          (previous) =>
            previous.filter(
              (currentJob) =>
                Number(
                  currentJob.id
                ) !==
                Number(jobId)
            )
        );

        setMessages(
          (previous) =>
            previous.filter(
              (message) =>
                Number(
                  message?.jobId
                ) !==
                Number(jobId)
            )
        );

        setDeleteConfirmJob(
          null
        );
      } catch (err) {
        console.error(
          "[My Jobs] Delete error:",
          err
        );

        setError(
          err?.message ||
            "Unable to delete job"
        );
      } finally {
        setDeletingJobId(
          null
        );
      }
    };

  const cancelRemoveJob =
    () => {
      if (
        deletingJobId
      ) {
        return;
      }

      setDeleteConfirmJob(
        null
      );
    };

  /*
   * =========================================================
   * RENDER
   * =========================================================
   */

  return (
    <PageShell
      title="My Jobs"
      description="Manage your job openings and see applicant counts."
    >

      {error ? (
        <div className="alert mb-6">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/40">
          <div className="text-center">

            <div className="text-4xl">
              💼
            </div>

            <h2 className="mt-4 text-xl font-semibold text-white">
              Loading your jobs...
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Please wait while we load your job openings.
            </p>

          </div>
        </div>
      ) : jobs.length === 0 ? (
        <div className="empty">

          <div className="text-4xl">
            💼
          </div>

          <h2 className="mt-4 text-xl font-semibold text-slate-300">
            No jobs posted yet
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Create your first job opening to start receiving applications.
          </p>

          <Link
            href="/post-job"
            className="btn-primary mt-5 cursor-pointer"
          >
            Post a Job
          </Link>

        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">

          {jobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              messageCount={getMessageCount(
                job.id,
                messages
              )}
              onDelete={
                removeJob
              }
            />
          ))}

        </div>
      )}

      <ConfirmModal
        open={
          Boolean(
            deleteConfirmJob
          )
        }
        title="Delete Job"
        message={
          deleteConfirmJob
            ? `Are you sure you want to delete "${deleteConfirmJob.title}"? This action cannot be undone.`
            : ""
        }
        confirmText={
          deletingJobId
            ? "Deleting..."
            : "Yes, Delete"
        }
        cancelText="No"
        danger
        loading={
          Boolean(
            deletingJobId
          )
        }
        onConfirm={
          confirmRemoveJob
        }
        onCancel={
          cancelRemoveJob
        }
      />

    </PageShell>
  );
}