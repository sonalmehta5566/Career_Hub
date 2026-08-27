"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  useParams,
  useRouter,
} from "next/navigation";

import PageShell from "@/components/PageShell";
import {
  getStoredUser,
  money,
  shortDate,
  apiFetch,
} from "@/lib/client";

export default function JobDetailsPage() {
  const params = useParams();
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const loadJob = async () => {
      const storedUser = getStoredUser();
      const token =
        localStorage.getItem("token");

      if (!storedUser || !token) {
        router.replace("/auth/login");
        return;
      }

      if (storedUser.role !== "SEEKER") {
        router.replace(
          storedUser.role === "EMPLOYER"
            ? "/dashboard"
            : "/auth/login"
        );
        return;
      }

      setUser(storedUser);

      const jobId = Number(params?.id);

      if (
        !Number.isInteger(jobId) ||
        jobId <= 0
      ) {
        setError("Invalid job ID.");
        setLoading(false);
        return;
      }

      try {
        const result = await apiFetch(
          `/api/jobs/${jobId}`
        );

        const jobData =
          result?.data?.data ??
          result?.data ??
          result;

        if (!jobData || !jobData.id) {
          throw new Error(
            "Job does not exist."
          );
        }

        setJob(jobData);

        try {
          const savedJobs =
            JSON.parse(
              localStorage.getItem(
                `saved-jobs-${storedUser.id}`
              ) || "[]"
            );

          setSaved(
            Array.isArray(savedJobs) &&
              savedJobs.some(
                (item) =>
                  Number(item.id) ===
                  Number(jobData.id)
              )
          );
        } catch {
          setSaved(false);
        }
      } catch (err) {
        console.error(
          "[JobDetailsPage]",
          err
        );

        setError(
          err?.message ||
            "Unable to load this job."
        );
      } finally {
        setLoading(false);
      }
    };

    loadJob();
  }, [params, router]);

  const toggleSaved = () => {
    if (!user || !job) {
      return;
    }

    try {
      const key =
        `saved-jobs-${user.id}`;

      const existing =
        JSON.parse(
          localStorage.getItem(key) ||
            "[]"
        );

      const list = Array.isArray(existing)
        ? existing
        : [];

      const exists = list.some(
        (item) =>
          Number(item.id) ===
          Number(job.id)
      );

      const next = exists
        ? list.filter(
            (item) =>
              Number(item.id) !==
              Number(job.id)
          )
        : [...list, job];

      localStorage.setItem(
        key,
        JSON.stringify(next)
      );

      setSaved(!exists);
    } catch (err) {
      console.error(
        "Unable to save job",
        err
      );
    }
  };

  const openMessages = () => {
    if (!job) {
      return;
    }

    const employerId = Number(
      job.employer?.id ??
        job.employerId
    );

    const messageParams =
      new URLSearchParams();

    messageParams.set(
      "jobId",
      String(job.id)
    );

    if (
      Number.isInteger(employerId) &&
      employerId > 0
    ) {
      messageParams.set(
        "recipientId",
        String(employerId)
      );
    }

    messageParams.set(
      "jobTitle",
      job.title || "Job"
    );

    messageParams.set(
      "company",
      job.company ||
        job.employer?.companyName ||
        job.employer?.name ||
        "Employer"
    );

    router.push(
      `/messages?${messageParams.toString()}`
    );
  };

  if (loading) {
    return (
      <PageShell
        title=""
        description=""
      >
        <div className="flex min-h-[420px] items-center justify-center">
          <div className="text-center">
            <div className="text-3xl">
              💼
            </div>

            <h2 className="mt-3 text-lg font-semibold">
              Loading job...
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Loading job details.
            </p>
          </div>
        </div>
      </PageShell>
    );
  }

  if (error || !job) {
    return (
      <PageShell
        title="Job not found"
        description=""
      >
        <div className="alert">
          {error ||
            "This job could not be found."}
        </div>

        <div className="mt-5">
          <Link
            href="/saved-jobs"
            className="btn-secondary cursor-pointer"
          >
            ← Back to Saved Jobs
          </Link>
        </div>
      </PageShell>
    );
  }

  const company =
    job.company ||
    job.employer?.companyName ||
    job.employer?.name ||
    "Company";

  const location =
    job.location ||
    "Not specified";

  const department =
    job.department ||
    job.departmentName ||
    "Not specified";

  const departmentHead =
    job.departmentHeadName ||
    job.departmentHead?.name ||
    job.departmentHead?.fullName ||
    "Not specified";

  const deadline = job.deadline
    ? shortDate(job.deadline)
    : "Not specified";

  const application =
    Array.isArray(job.applications)
      ? job.applications.find(
          (item) =>
            Number(item.seekerId) ===
            Number(user?.id)
        )
      : null;

  const status = String(
    application?.status || ""
  ).toUpperCase();

  return (
    <PageShell
      title="Job Details"
      description="View the complete job information."
    >
      {/* Back to Saved Jobs */}
      <div className="mb-5">
        <Link
          href="/saved-jobs"
          className="text-sm text-sky-400 hover:text-sky-300 cursor-pointer"
        >
          ← Back to Saved Jobs
        </Link>
      </div>

      <article className="card">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold">
                {job.title}
              </h1>

              {job.type && (
                <span className="tag">
                  {job.type}
                </span>
              )}
            </div>

            <p className="text-sky-400 text-base mt-2">
              🏢 {company}
            </p>
          </div>

          <button
            type="button"
            onClick={toggleSaved}
            className="btn-secondary self-start cursor-pointer"
          >
            {saved
              ? "♥ Saved"
              : "♡ Save"}
          </button>
        </div>

        {/* Description */}
        <div className="mt-6 pt-5 border-t border-slate-800">
          <h2 className="text-lg font-semibold">
            Job Description
          </h2>

          <p className="text-sm text-slate-300 whitespace-pre-wrap mt-3 leading-6">
            {job.description ||
              "No description provided."}
          </p>
        </div>

        {/* Job Information */}
        <div className="mt-6 pt-5 border-t border-slate-800 grid md:grid-cols-2 gap-5">
          <div>
            <div className="text-xs text-slate-500">
              📍 LOCATION
            </div>

            <div className="mt-1 text-sm">
              {location}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">
              💰 SALARY
            </div>

            <div className="mt-1 text-sm text-emerald-400">
              {money(job.salary)}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">
              💼 JOB TYPE
            </div>

            <div className="mt-1 text-sm">
              {job.type ||
                "Not specified"}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">
              📅 DEADLINE
            </div>

            <div className="mt-1 text-sm">
              {deadline}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">
              🏢 DEPARTMENT
            </div>

            <div className="mt-1 text-sm text-sky-400">
              {department}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">
              👤 DEPARTMENT HEAD
            </div>

            <div className="mt-1 text-sm text-violet-400">
              {departmentHead}
            </div>
          </div>
        </div>

        {/* Contact Information */}
        <div className="mt-6 pt-5 border-t border-slate-800">
          <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-4">
            <h2 className="font-semibold text-base">
              📞 Contact Info
            </h2>

            <div className="mt-2 space-y-1.5 text-sm text-slate-400">
              {job.contactPhone && (
                <p>
                  Phone:{" "}
                  <span className="text-slate-200">
                    {job.contactPhone}
                  </span>
                </p>
              )}

              {job.employer?.email && (
                <p>
                  Email:{" "}
                  <span className="text-slate-200">
                    {job.employer.email}
                  </span>
                </p>
              )}

              {!job.contactPhone &&
                !job.employer?.email && (
                  <p>
                    Contact information not
                    specified.
                  </p>
                )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 pt-5 border-t border-slate-800 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={openMessages}
            className="btn-secondary cursor-pointer"
          >
            💬 Message
          </button>

          {application ? (
            <span className="inline-flex items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-2.5 text-sm font-semibold text-emerald-300">
              ✓{" "}
              {status === "APPROVED"
                ? "Approved"
                : status === "DECLINED"
                ? "Declined"
                : "Applied"}
            </span>
          ) : (
            <Link
              href={`/jobs?apply=${job.id}`}
              className="btn-primary cursor-pointer"
            >
              Apply now →
            </Link>
          )}
        </div>
      </article>
    </PageShell>
  );
}