"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PageShell from "@/components/PageShell";

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function getErrorText(error) {
  if (!error) return "Unknown error.";

  if (typeof error === "string") {
    return error;
  }

  if (typeof error === "object") {
    return error.message || error.error || "Unknown error.";
  }

  return String(error);
}

function formatDeadline(deadline) {
  if (!deadline) return null;

  const date = new Date(deadline);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function isDeadlinePassed(deadline) {
  if (!deadline) return false;

  const date = new Date(deadline);

  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return new Date() >= date;
}

function normalizeJobType(type) {
  return String(type || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

function getJobTypeLabel(type) {
  const normalized = normalizeJobType(type);

  switch (normalized) {
    case "FULL_TIME":
      return "Full Time";

    case "PART_TIME":
      return "Part Time";

    case "CONTRACT":
      return "Contract";

    case "INTERNSHIP":
      return "Internship";

    default:
      return type || "Other";
  }
}

export default function JobsPage() {
  const router = useRouter();

  const [jobs, setJobs] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [savedJobIds, setSavedJobIds] = useState([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [jobTypeFilter, setJobTypeFilter] = useState("ALL");

  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);

  const [selectedJob, setSelectedJob] = useState(null);
  const [openContactJobId, setOpenContactJobId] = useState(null);

  const [applicationForm, setApplicationForm] = useState({
    cvUrl: "",
    coverLetter: "",
    yearsOfExperience: "",
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cvUploading, setCvUploading] = useState(false);

  const [error, setError] = useState("");
  const [applyMessage, setApplyMessage] = useState("");
  const [jobMessage, setJobMessage] = useState("");

  /*
   * =========================================================
   * FETCH JOBS
   * =========================================================
   */

  const fetchJobs = async (
    token,
    query = "",
    typeFilter = jobTypeFilter
  ) => {
    try {
      setLoading(true);
      setError("");

      const [jobsRes, applicationsRes] = await Promise.all([
        fetch("/api/jobs", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }),

        fetch("/api/applications", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }),
      ]);

      const jobsPayload = await jobsRes.json();

      let applicationsPayload = null;

      try {
        applicationsPayload = await applicationsRes.json();
      } catch {
        applicationsPayload = null;
      }

      const jobsData =
        jobsPayload.data?.data ??
        jobsPayload.data ??
        [];

      if (!jobsRes.ok || !jobsPayload.success) {
        throw new Error(
          getErrorText(jobsPayload.error) ||
            "Unable to load jobs."
        );
      }

      const allJobs = Array.isArray(jobsData)
        ? jobsData
        : [];

      let seekerApplications = [];

      if (
        applicationsRes.ok &&
        applicationsPayload?.success
      ) {
        const applicationData =
          applicationsPayload.data?.data ??
          applicationsPayload.data ??
          [];

        if (Array.isArray(applicationData)) {
          seekerApplications = applicationData;
        }
      }

      /*
       * =======================================================
       * BUILD SET OF JOBS ALREADY APPLIED TO
       * =======================================================
       *
       * Any existing application means the job is hidden.
       *
       * PENDING  -> hidden
       * APPROVED -> hidden
       * DECLINED -> hidden
       */

      const appliedJobIds = new Set(
        seekerApplications
          .map((application) => {
            const applicationJobId =
              application.jobId ??
              application.job?.id;

            return Number(applicationJobId);
          })
          .filter(
            (id) =>
              Number.isInteger(id) &&
              id > 0
          )
      );

      /*
       * =======================================================
       * ADD CURRENT SEEKER APPLICATIONS TO JOB DATA
       * =======================================================
       */

      const enrichedJobs = allJobs.map((job) => {
        const embeddedApplications = Array.isArray(
          job.applications
        )
          ? job.applications
          : [];

        const currentSeekerApplications =
          seekerApplications.filter((application) => {
            const applicationJobId =
              application.jobId ??
              application.job?.id;

            return (
              Number(applicationJobId) ===
              Number(job.id)
            );
          });

        const combinedApplications = [
          ...embeddedApplications,

          ...currentSeekerApplications.filter(
            (application) =>
              !embeddedApplications.some(
                (existing) =>
                  Number(existing.id) ===
                  Number(application.id)
              )
          ),
        ];

        return {
          ...job,
          applications: combinedApplications,
        };
      });

      /*
       * =======================================================
       * ONLY SHOW JOBS THAT HAVE NEVER BEEN APPLIED TO
       * =======================================================
       */

      let filteredJobs = enrichedJobs.filter(
        (job) =>
          !appliedJobIds.has(
            Number(job.id)
          )
      );

      /*
       * =======================================================
       * JOB TYPE FILTER
       * =======================================================
       */

      if (typeFilter !== "ALL") {
        filteredJobs = filteredJobs.filter(
          (job) =>
            normalizeJobType(
              job.type ??
                job.jobType ??
                job.job_type
            ) === typeFilter
        );
      }

      /*
       * =======================================================
       * SEARCH FILTER
       * =======================================================
       */

      if (query.trim()) {
        const normalizedQuery =
          query.trim().toLowerCase();

        filteredJobs = filteredJobs.filter((job) => {
          const title = String(
            job.title || ""
          ).toLowerCase();

          const company = String(
            job.company || ""
          ).toLowerCase();

          const location = String(
            job.location || ""
          ).toLowerCase();

          const departmentName = String(
            job.departmentName ||
              job.department ||
              ""
          ).toLowerCase();

          const departmentHead =
            typeof job.departmentHead === "object"
              ? String(
                  job.departmentHead?.name ||
                    job.departmentHead?.fullName ||
                    ""
                ).toLowerCase()
              : String(
                  job.departmentHead || ""
                ).toLowerCase();

          return (
            title.includes(normalizedQuery) ||
            company.includes(normalizedQuery) ||
            location.includes(normalizedQuery) ||
            departmentName.includes(normalizedQuery) ||
            departmentHead.includes(normalizedQuery)
          );
        });
      }

      setJobs(filteredJobs);
    } catch (err) {
      console.error(
        "[JobsPage] failed to fetch jobs",
        err
      );

      setError(
        err.message ||
          "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  /*
   * =========================================================
   * INITIAL LOAD
   * =========================================================
   */

  useEffect(() => {
    const token =
      localStorage.getItem("token");

    const storedUser =
      localStorage.getItem("user");

    if (!token || !storedUser) {
      router.replace("/auth/login");
      return;
    }

    let parsedUser;

    try {
      parsedUser = JSON.parse(storedUser);
    } catch {
      router.replace("/auth/login");
      return;
    }

    setCurrentUser(parsedUser);

    try {
      const saved = JSON.parse(
        localStorage.getItem(
          `saved-jobs-${parsedUser.id}`
        ) || "[]"
      );

      setSavedJobIds(
        Array.isArray(saved)
          ? saved.map((job) => Number(job.id))
          : []
      );
    } catch {
      setSavedJobIds([]);
    }

    if (parsedUser.role !== "SEEKER") {
      router.replace(
        parsedUser.role === "EMPLOYER"
          ? "/dashboard"
          : "/"
      );

      return;
    }

    fetchJobs(token, "", "ALL");
  }, [router]);

  /*
   * =========================================================
   * JOB TYPE CHANGE
   * =========================================================
   */

  const handleJobTypeChange = async (event) => {
    const newType = event.target.value;

    setJobTypeFilter(newType);

    const token =
      localStorage.getItem("token");

    if (!token) {
      router.replace("/auth/login");
      return;
    }

    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);

    await fetchJobs(
      token,
      searchQuery,
      newType
    );
  };

  /*
   * =========================================================
   * SAVE / UNSAVE JOB
   * =========================================================
   */

  const toggleSavedJob = (job) => {
    if (!currentUser?.id) {
      return;
    }

    try {
      const key =
        `saved-jobs-${currentUser.id}`;

      const existing = JSON.parse(
        localStorage.getItem(key) || "[]"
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

      setSavedJobIds(
        next.map((item) =>
          Number(item.id)
        )
      );
    } catch (err) {
      console.error(
        "Unable to save job",
        err
      );
    }
  };

  /*
   * =========================================================
   * CURRENT APPLICATION
   * =========================================================
   */

  const getCurrentApplication = (job) => {
    if (
      !currentUser?.id ||
      !Array.isArray(job.applications)
    ) {
      return null;
    }

    return (
      job.applications.find(
        (application) => {
          const applicationSeekerId =
            application.seekerId ??
            application.seeker?.id;

          const applicationJobId =
            application.jobId ??
            application.job?.id;

          return (
            Number(applicationSeekerId) ===
              Number(currentUser.id) &&
            Number(applicationJobId) ===
              Number(job.id)
          );
        }
      ) || null
    );
  };

  /*
   * =========================================================
   * MESSAGE EMPLOYER
   * =========================================================
   *
   * THIS IS THE ONLY MESSAGE-RELATED CHANGE.
   *
   * The Find Jobs Message button opens the Messages page
   * with the exact employer + job information.
   *
   * We intentionally use window.location.href here instead
   * of router.push so the complete query string is loaded
   * directly by /messages.
   */

  const openMessagePage = (job) => {
    const token =
      localStorage.getItem("token");

    if (!token) {
      router.replace("/auth/login");
      return;
    }

    const jobId = Number(job?.id);

    const recipientId = Number(
      job?.employer?.id ??
        job?.employerId ??
        job?.employer?.userId
    );

    if (
      !Number.isInteger(jobId) ||
      jobId <= 0
    ) {
      setJobMessage(
        "Unable to open this conversation."
      );

      return;
    }

    if (
      !Number.isInteger(recipientId) ||
      recipientId <= 0
    ) {
      setJobMessage(
        "Unable to identify the employer for this job."
      );

      return;
    }

    const params =
      new URLSearchParams();

    params.set(
      "jobId",
      String(jobId)
    );

    params.set(
      "recipientId",
      String(recipientId)
    );

    params.set(
      "jobTitle",
      String(
        job?.title || "Job"
      )
    );

    params.set(
      "company",
      String(
        job?.company ||
          job?.employer?.companyName ||
          job?.employer?.name ||
          "Employer"
      )
    );

    /*
     * Direct navigation to Messages.
     *
     * Example:
     *
     * /messages?jobId=21&recipientId=5
     * &jobTitle=NOC%20Intern
     * &company=Delta%20Technologies
     */

    window.location.href =
      `/messages?${params.toString()}`;
  };

  /*
   * =========================================================
   * SEARCH SUGGESTIONS
   * =========================================================
   */

  const jobSuggestions = searchQuery.trim()
    ? jobs
        .filter((job) => {
          const query =
            searchQuery
              .trim()
              .toLowerCase();

          const title = String(
            job.title || ""
          ).toLowerCase();

          const company = String(
            job.company || ""
          ).toLowerCase();

          const location = String(
            job.location || ""
          ).toLowerCase();

          return (
            title.includes(query) ||
            company.includes(query) ||
            location.includes(query)
          );
        })
        .slice(0, 5)
    : [];

  /*
   * =========================================================
   * SEARCH
   * =========================================================
   */

  const handleSearchSubmit = async (event) => {
    event.preventDefault();

    const token =
      localStorage.getItem("token");

    if (!token) {
      router.replace("/auth/login");
      return;
    }

    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);

    await fetchJobs(
      token,
      searchQuery,
      jobTypeFilter
    );
  };

  const handleSuggestionSelect = async (title) => {
    setSearchQuery(title);
    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);

    const token =
      localStorage.getItem("token");

    if (!token) {
      router.replace("/auth/login");
      return;
    }

    await fetchJobs(
      token,
      title,
      jobTypeFilter
    );
  };

  /*
   * =========================================================
   * VIEW ALL JOBS
   * =========================================================
   */

  const handleViewAllJobs = async () => {
    const token =
      localStorage.getItem("token");

    if (!token) {
      router.replace("/auth/login");
      return;
    }

    setSearchQuery("");
    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);
    setJobMessage("");

    await fetchJobs(
      token,
      "",
      jobTypeFilter
    );
  };

  const handleSearchKeyDown = async (event) => {
    if (
      !showSuggestions ||
      jobSuggestions.length === 0
    ) {
      if (event.key === "Escape") {
        setShowSuggestions(false);
        setActiveSuggestionIndex(-1);
      }

      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();

      setActiveSuggestionIndex(
        (current) =>
          (current + 1) %
          jobSuggestions.length
      );

      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();

      setActiveSuggestionIndex(
        (current) =>
          current <= 0
            ? jobSuggestions.length - 1
            : current - 1
      );

      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();

      const selected =
        jobSuggestions[
          activeSuggestionIndex
        ] ||
        jobSuggestions[0];

      if (selected) {
        await handleSuggestionSelect(
          selected.title
        );
      } else {
        await handleSearchSubmit(
          event
        );
      }

      return;
    }

    if (event.key === "Escape") {
      setShowSuggestions(false);
      setActiveSuggestionIndex(-1);
    }
  };

  /*
   * =========================================================
   * CONTACT INFORMATION
   * =========================================================
   */

  const toggleContactInfo = (jobId) => {
    setOpenContactJobId(
      (current) =>
        current === jobId
          ? null
          : jobId
    );
  };

  /*
   * =========================================================
   * APPLY
   * =========================================================
   */

  const handleApplyNow = (job) => {
    if (
      job.deadline &&
      isDeadlinePassed(job.deadline)
    ) {
      setJobMessage(
        "The application deadline for this job has passed."
      );

      return;
    }

    setSelectedJob(job);
    setApplyMessage("");
    setError("");

    setApplicationForm({
      cvUrl: "",
      coverLetter: "",
      yearsOfExperience: "",
    });

    setCvUploading(false);
  };

  const closeApplicationForm = () => {
    setSelectedJob(null);

    setApplicationForm({
      cvUrl: "",
      coverLetter: "",
      yearsOfExperience: "",
    });

    setCvUploading(false);
    setApplyMessage("");
  };

  /*
   * =========================================================
   * CV UPLOAD
   * =========================================================
   */

  const handleCvUpload = async (event) => {
    const file =
      event.target.files?.[0];

    if (!file) {
      return;
    }

    if (
      file.type !==
        "application/pdf" ||
      !file.name
        .toLowerCase()
        .endsWith(".pdf")
    ) {
      setApplyMessage(
        "Please select a PDF file only."
      );

      event.target.value = "";
      return;
    }

    const token =
      localStorage.getItem("token");

    if (!token) {
      router.replace("/auth/login");
      return;
    }

    setCvUploading(true);
    setApplyMessage("");

    try {
      const formData =
        new FormData();

      formData.append(
        "file",
        file
      );

      const res = await fetch(
        "/api/uploads/cv",
        {
          method: "POST",

          headers: {
            Authorization:
              `Bearer ${token}`,
          },

          body: formData,
        }
      );

      const payload =
        await res.json();

      if (
        !res.ok ||
        !payload.success
      ) {
        throw new Error(
          getErrorText(
            payload.error
          ) ||
            "Unable to upload CV."
        );
      }

      const cvUrl =
        payload.data?.data?.cvUrl ??
        payload.data?.cvUrl;

      if (!cvUrl) {
        throw new Error(
          "CV upload completed but no file URL was returned."
        );
      }

      setApplicationForm(
        (current) => ({
          ...current,
          cvUrl,
        })
      );

      setApplyMessage(
        "CV uploaded successfully."
      );
    } catch (err) {
      setApplyMessage(
        err.message ||
          "Unable to upload CV."
      );
    } finally {
      setCvUploading(false);
      event.target.value = "";
    }
  };

  /*
   * =========================================================
   * SUBMIT APPLICATION
   * =========================================================
   */

  const handleApplySubmit = async (event) => {
    event.preventDefault();

    if (!selectedJob) {
      return;
    }

    if (
      selectedJob.deadline &&
      isDeadlinePassed(
        selectedJob.deadline
      )
    ) {
      setApplyMessage(
        "The application deadline for this job has passed."
      );

      return;
    }

    const token =
      localStorage.getItem("token");

    if (!token) {
      router.replace("/auth/login");
      return;
    }

    if (
      !applicationForm.cvUrl.trim() ||
      !applicationForm.coverLetter.trim() ||
      applicationForm.yearsOfExperience === ""
    ) {
      setApplyMessage(
        "Please upload your PDF CV, cover letter, and years of experience."
      );

      return;
    }

    setSubmitting(true);
    setApplyMessage("");

    try {
      const res = await fetch(
        `/api/jobs/${selectedJob.id}/apply`,
        {
          method: "POST",

          headers: {
            Authorization:
              `Bearer ${token}`,
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            cvUrl:
              applicationForm.cvUrl.trim(),

            coverLetter:
              applicationForm.coverLetter.trim(),

            yearsOfExperience:
              Number(
                applicationForm.yearsOfExperience
              ),
          }),
        }
      );

      const payload =
        await res.json();

      if (
        !res.ok ||
        !payload.success
      ) {
        throw new Error(
          getErrorText(
            payload.error
          ) ||
            "Unable to submit application."
        );
      }

      closeApplicationForm();

      setJobMessage(
        "Application submitted successfully."
      );

      await fetchJobs(
        token,
        searchQuery,
        jobTypeFilter
      );
    } catch (err) {
      setApplyMessage(
        err.message ||
          "Unable to submit application."
      );
    } finally {
      setSubmitting(false);
    }
  };

  /*
   * =========================================================
   * LOADING
   * =========================================================
   */

  if (loading) {
    return (
      <PageShell
        title=""
        description=""
      >
        <div className="flex min-h-[420px] items-center justify-center">
          <div className="text-center">
            <div className="text-4xl">
              💼
            </div>

            <h2 className="mt-4 text-xl font-semibold text-white">
              Loading jobs...
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Finding available opportunities.
            </p>
          </div>
        </div>
      </PageShell>
    );
  }

  /*
   * =========================================================
   * MAIN UI
   * =========================================================
   */

  return (
    <PageShell
      title=""
      description=""
    >
      <section className="mb-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />

              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">
                Seeker Jobs
              </span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Find the right opportunity
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
              Browse open roles and apply to
              the positions that match your
              goals.
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex w-fit items-center justify-center rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
          >
            Back to home
          </Link>
        </div>
      </section>

      <section className="mb-8">
        <div className="relative">
          <form
            onSubmit={handleSearchSubmit}
            className="flex w-full items-center gap-2"
          >
            <select
              value={jobTypeFilter}
              onChange={handleJobTypeChange}
              aria-label="Filter jobs by type"
              className="h-[50px] w-[155px] shrink-0 cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-300 outline-none transition hover:border-slate-600 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10"
            >
              <option value="ALL">
                All Job Types
              </option>

              <option value="FULL_TIME">
                Full Time
              </option>

              <option value="PART_TIME">
                Part Time
              </option>

              <option value="CONTRACT">
                Contract
              </option>

              <option value="INTERNSHIP">
                Internship
              </option>
            </select>

            <div className="relative min-w-0 flex-1">
              <input
                type="text"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(
                    event.target.value
                  );

                  setShowSuggestions(
                    Boolean(
                      event.target.value.trim()
                    )
                  );

                  setActiveSuggestionIndex(-1);
                }}
                onFocus={() => {
                  if (searchQuery.trim()) {
                    setShowSuggestions(true);
                  }
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search by job title, company, or location..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10"
              />

              {showSuggestions &&
              jobSuggestions.length > 0 ? (
                <div className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-slate-700 bg-slate-950 shadow-2xl">
                  {jobSuggestions.map(
                    (job, index) => (
                      <button
                        key={job.id}
                        type="button"
                        onClick={() =>
                          handleSuggestionSelect(
                            job.title
                          )
                        }
                        className={`flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition ${
                          index ===
                          activeSuggestionIndex
                            ? "bg-slate-800"
                            : "hover:bg-slate-900"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">
                            {job.title}
                          </p>

                          <p className="mt-1 truncate text-xs text-slate-500">
                            {job.company}

                            {job.location
                              ? ` • ${job.location}`
                              : ""}
                          </p>
                        </div>

                        <span className="text-xs text-sky-400">
                          →
                        </span>
                      </button>
                    )
                  )}
                </div>
              ) : null}
            </div>

            <button
              type="submit"
              className="h-[50px] shrink-0 rounded-xl bg-sky-500 px-5 text-sm font-semibold text-white transition hover:bg-sky-400"
            >
              Search
            </button>
          </form>

          {searchQuery.trim() ? (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={handleViewAllJobs}
                className="text-sm font-semibold text-sky-400 transition hover:text-sky-300"
              >
                View all jobs →
              </button>
            </div>
          ) : null}
        </div>
      </section>

      {error ? (
        <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      ) : null}

      {jobMessage ? (
        <div className="mb-6 rounded-xl border border-sky-500/20 bg-sky-500/10 px-4 py-3 text-sm font-medium text-sky-300">
          {jobMessage}
        </div>
      ) : null}

      {jobTypeFilter !== "ALL" ? (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-sm text-slate-500">
            Showing:
          </span>

          <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
            {getJobTypeLabel(
              jobTypeFilter
            )}
          </span>

          <button
            type="button"
            onClick={() => {
              const token =
                localStorage.getItem(
                  "token"
                );

              setJobTypeFilter("ALL");

              if (token) {
                fetchJobs(
                  token,
                  searchQuery,
                  "ALL"
                );
              }
            }}
            className="text-xs font-semibold text-slate-500 transition hover:text-white"
          >
            Clear filter
          </button>
        </div>
      ) : null}

      {searchQuery.trim() ? (
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-slate-400">
            Search results for{" "}
            <span className="font-semibold text-white">
              "{searchQuery}"
            </span>
          </p>

          <span className="text-xs text-slate-500">
            {jobs.length}{" "}
            {jobs.length === 1
              ? "job"
              : "jobs"}{" "}
            found
          </span>
        </div>
      ) : null}

      {jobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 px-6 py-14 text-center">
          <div className="text-4xl">
            🔎
          </div>

          <h2 className="mt-4 text-xl font-semibold text-white">
            No jobs found
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
            {jobTypeFilter !== "ALL"
              ? `There are no ${getJobTypeLabel(
                  jobTypeFilter
                ).toLowerCase()} jobs matching your search.`
              : "There are currently no new jobs available for you."}
          </p>

          {searchQuery ||
          jobTypeFilter !== "ALL" ? (
            <button
              type="button"
              onClick={async () => {
                const token =
                  localStorage.getItem(
                    "token"
                  );

                if (!token) {
                  router.replace(
                    "/auth/login"
                  );
                  return;
                }

                setSearchQuery("");
                setJobTypeFilter("ALL");
                setShowSuggestions(false);
                setActiveSuggestionIndex(-1);

                await fetchJobs(
                  token,
                  "",
                  "ALL"
                );
              }}
              className="mt-5 rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-400"
            >
              View all jobs
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => {
            const deadlinePassed = Boolean(
              job.deadline &&
                isDeadlinePassed(
                  job.deadline
                )
            );

            const currentApplication =
              getCurrentApplication(
                job
              );

            const hasApplied =
              Boolean(
                currentApplication
              );

            const isSaved =
              savedJobIds.includes(
                Number(job.id)
              );

            const departmentName =
              job.departmentName ??
              job.department ??
              "Not specified";

            const departmentHead =
              typeof job.departmentHead ===
              "object"
                ? job.departmentHead?.name ??
                  job.departmentHead?.fullName ??
                  "Not specified"
                : job.departmentHead ??
                  "Not specified";

            return (
              <article
                key={job.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 transition hover:border-slate-700"
              >
                <div className="flex flex-col gap-5">

                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold text-white">
                          {job.title}
                        </h2>

                        {job.type ? (
                          <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-400">
                            {getJobTypeLabel(
                              job.type
                            )}
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-2 text-base font-semibold text-sky-400">
                        {job.company}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                        {job.location ? (
                          <span>
                            📍 {job.location}
                          </span>
                        ) : null}

                        {job.salary ? (
                          <span>
                            💰{" "}
                            {typeof job.salary ===
                            "number"
                              ? formatCurrency(
                                  job.salary
                                )
                              : job.salary}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        toggleSavedJob(
                          job
                        )
                      }
                      className={`inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold transition ${
                        isSaved
                          ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                          : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white"
                      }`}
                    >
                      {isSaved
                        ? "♥ Saved"
                        : "♡ Save"}
                    </button>
                  </div>

                  {job.description ? (
                    <div>
                      <p className="line-clamp-3 text-sm leading-6 text-slate-400">
                        {job.description}
                      </p>
                    </div>
                  ) : null}

                  <div className="grid gap-3 border-y border-slate-800 py-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                        Company
                      </p>

                      <p className="mt-1 truncate text-sm font-medium text-slate-300">
                        {job.company}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                        Location
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-300">
                        {job.location ||
                          "Not specified"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                        Salary
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-300">
                        {job.salary
                          ? typeof job.salary ===
                            "number"
                            ? formatCurrency(
                                job.salary
                              )
                            : job.salary
                          : "Not specified"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                        Applications
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-300">
                        {job.applicationCount ??
                          0}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3 border-b border-slate-800 pb-4 sm:grid-cols-2">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                        Department Name
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-300">
                        {departmentName}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                        Department Head
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-300">
                        {departmentHead}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">

                    <div className="flex flex-wrap items-center gap-2">
                      {job.deadline ? (
                        <>
                          <span className="text-sm text-slate-500">
                            ⏰ Deadline
                          </span>

                          <span
                            className={
                              deadlinePassed
                                ? "text-sm font-bold text-red-300"
                                : "text-sm font-bold text-amber-200"
                            }
                          >
                            {formatDeadline(
                              job.deadline
                            )}
                          </span>
                        </>
                      ) : (
                        <span className="text-sm text-slate-500">
                          ⏰ No application deadline
                          specified
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">

                      {/* MESSAGE */}

                      <button
                        type="button"
                        onClick={() =>
                          openMessagePage(
                            job
                          )
                        }
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-violet-500/25 bg-violet-500/[0.06] px-4 text-sm font-semibold text-violet-200 transition hover:border-violet-400/40 hover:bg-violet-500/10"
                      >
                        <span>
                          💬
                        </span>

                        Message
                      </button>

                      {/* APPLY */}

                      {!hasApplied &&
                      !deadlinePassed ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleApplyNow(
                              job
                            )
                          }
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-4 text-sm font-bold text-white transition hover:bg-sky-400"
                        >
                          Apply now

                          <span>
                            →
                          </span>
                        </button>
                      ) : null}

                      {/* CLOSED */}

                      {!hasApplied &&
                      deadlinePassed ? (
                        <span className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/50 px-4 text-sm font-semibold text-slate-400">
                          🔒 Closed
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {deadlinePassed ? (
                    <div className="text-xs font-semibold text-red-300">
                      🔒 Applications closed
                    </div>
                  ) : null}

                  {(job.contactPhone ||
                    job.contactEmail) ? (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          toggleContactInfo(
                            job.id
                          )
                        }
                        className="text-sm font-medium text-slate-500 transition hover:text-slate-300"
                      >
                        {openContactJobId ===
                        job.id
                          ? "Hide contact information ↑"
                          : "View contact information ↓"}
                      </button>

                      {openContactJobId ===
                      job.id ? (
                        <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                          <div className="grid gap-3 sm:grid-cols-2">

                            {job.contactEmail ? (
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                                  Email
                                </p>

                                <p className="mt-1 break-all text-sm text-slate-300">
                                  {
                                    job.contactEmail
                                  }
                                </p>
                              </div>
                            ) : null}

                            {job.contactPhone ? (
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                                  Phone
                                </p>

                                <p className="mt-1 text-sm text-slate-300">
                                  {
                                    job.contactPhone
                                  }
                                </p>
                              </div>
                            ) : null}

                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* =========================================================
          APPLICATION MODAL
          ========================================================= */}

      {selectedJob ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-4 backdrop-blur-sm sm:items-center"
          onClick={closeApplicationForm}
        >
          <div
            className="w-full max-w-2xl rounded-t-3xl border border-slate-800 bg-slate-950 p-6 shadow-2xl sm:rounded-3xl"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/20 bg-sky-500/[0.07] px-3 py-1.5">
                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">
                    Apply now
                  </span>
                </div>

                <h2 className="mt-3 text-2xl font-bold text-white">
                  {selectedJob.title}
                </h2>

                <p className="mt-1.5 text-base font-medium text-slate-300">
                  {selectedJob.company}

                  <span className="mx-1.5 text-slate-600">
                    •
                  </span>

                  <span className="text-slate-400">
                    {selectedJob.location}
                  </span>
                </p>

                {selectedJob.deadline ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-sm text-slate-500">
                      ⏰ Deadline
                    </span>

                    <span
                      className={
                        isDeadlinePassed(
                          selectedJob.deadline
                        )
                          ? "text-sm font-bold text-red-300"
                          : "text-sm font-bold text-amber-200"
                      }
                    >
                      {formatDeadline(
                        selectedJob.deadline
                      )}
                    </span>
                  </div>
                ) : null}
              </div>

              <button
                type="button"
                onClick={closeApplicationForm}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-300 transition hover:border-sky-500 hover:text-white"
              >
                Close
              </button>
            </div>

            <form
              onSubmit={handleApplySubmit}
              className="mt-6 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">

                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-300">
                    CV (PDF only)
                  </span>

                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleCvUpload}
                    disabled={cvUploading}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-3 text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-500 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-sky-400 disabled:opacity-60"
                  />

                  {cvUploading ? (
                    <p className="mt-2 text-xs text-sky-400">
                      Uploading CV...
                    </p>
                  ) : null}

                  {applicationForm.cvUrl ? (
                    <a
                      href={
                        applicationForm.cvUrl
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex text-sm font-semibold text-sky-400 hover:text-sky-300"
                    >
                      View uploaded CV ↗
                    </a>
                  ) : null}
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-300">
                    Years of experience
                  </span>

                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={
                      applicationForm.yearsOfExperience
                    }
                    onChange={(event) =>
                      setApplicationForm(
                        (current) => ({
                          ...current,
                          yearsOfExperience:
                            event.target.value,
                        })
                      )
                    }
                    placeholder="3"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10"
                    required
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-300">
                  Cover letter
                </span>

                <textarea
                  rows={5}
                  value={
                    applicationForm.coverLetter
                  }
                  onChange={(event) =>
                    setApplicationForm(
                      (current) => ({
                        ...current,
                        coverLetter:
                          event.target.value,
                      })
                    )
                  }
                  placeholder="Write a short note about why you fit this role."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm leading-6 text-white outline-none placeholder:text-slate-500 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10"
                  required
                />
              </label>

              {applyMessage ? (
                <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.07] px-4 py-3 text-sm font-medium text-sky-300">
                  {applyMessage}
                </div>
              ) : null}

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeApplicationForm}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    Boolean(
                      selectedJob.deadline &&
                        isDeadlinePassed(
                          selectedJob.deadline
                        )
                    )
                  }
                  className="rounded-lg bg-sky-500 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-700"
                >
                  {submitting
                    ? "Submitting..."
                    : "Submit application"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </PageShell>
  );
}