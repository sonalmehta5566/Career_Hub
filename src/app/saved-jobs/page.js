"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import PageShell from "@/components/PageShell";
import {
  getStoredUser,
  money,
  shortDate,
} from "@/lib/client";
import { useRouter } from "next/navigation";

export default function SavedJobsPage() {
  const router = useRouter();

  const [jobs, setJobs] = useState([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const user = getStoredUser();

    if (!user || user.role !== "SEEKER") {
      router.replace("/auth/login");
      return;
    }

    try {
      const savedJobs = JSON.parse(
        localStorage.getItem(
          `saved-jobs-${user.id}`
        ) || "[]"
      );

      setJobs(
        Array.isArray(savedJobs)
          ? savedJobs
          : []
      );
    } catch {
      setJobs([]);
    }
  }, [router]);

  const remove = (id) => {
    const user = getStoredUser();

    if (!user) {
      return;
    }

    const next = jobs.filter(
      (job) =>
        Number(job.id) !== Number(id)
    );

    setJobs(next);

    localStorage.setItem(
      `saved-jobs-${user.id}`,
      JSON.stringify(next)
    );
  };

  // Search only — no job-type filter here.
  const filtered = useMemo(() => {
    const normalizedQuery =
      query.trim().toLowerCase();

    if (!normalizedQuery) {
      return jobs;
    }

    return jobs.filter((job) =>
      `${job.title || ""} ${
        job.company || ""
      } ${job.location || ""}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [jobs, query]);

  return (
    <PageShell
      title="Saved Jobs"
      description="Keep interesting opportunities here so you can return to them later."
    >
      {/* Search */}
      <div className="mb-6">
        <input
          className="field w-full"
          placeholder="Search saved jobs..."
          value={query}
          onChange={(e) =>
            setQuery(e.target.value)
          }
        />
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div className="empty">
          {jobs.length ? (
            "No saved jobs match your search."
          ) : (
            <>
              You have no saved jobs yet.{" "}
              <Link
                href="/jobs"
                className="text-sky-400 hover:text-sky-300"
              >
                Find a job →
              </Link>
            </>
          )}
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          {filtered.map((job) => (
            <article
              key={job.id}
              className="card"
            >
              <div className="flex justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="font-semibold text-lg truncate">
                    {job.title}
                  </h2>

                  <p className="text-sky-400">
                    {job.company}
                  </p>

                  <p className="text-sm text-slate-400 mt-2">
                    {job.location ||
                      "Location not specified"}
                    {" · "}
                    {money(job.salary)}
                  </p>

                  <p className="text-xs text-slate-500 mt-1">
                    {job.type || "Job"}
                    {" · Deadline "}
                    {job.deadline
                      ? shortDate(job.deadline)
                      : "Not specified"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    remove(job.id)
                  }
                  className="text-rose-300 hover:text-rose-200 text-sm shrink-0 cursor-pointer"
                >
                  Remove
                </button>
              </div>

              <div className="flex gap-3 mt-5">
                {/* Open THIS saved job */}
                <Link
                  href={`/jobs/${job.id}`}
                  className="btn-primary cursor-pointer"
                >
                  Open job
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </PageShell>
  );
}