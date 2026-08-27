"use client";

import {
  Suspense,
  useEffect,
  useState,
} from "react";
import {
  useRouter,
  useSearchParams,
} from "next/navigation";

import PageShell from "@/components/PageShell";
import {
  apiFetch,
  getStoredUser,
} from "@/lib/client";

const initialForm = {
  title: "",
  description: "",
  company: "",
  location: "",
  salary: "",
  type: "FULL_TIME",
  deadline: "",
  contactPhone: "",
  department: "",
  departmentHeadName: "",
};

const DEPARTMENTS = [
  {
    value: "CYBERSECURITY",
    label: "Cybersecurity",
  },
  {
    value: "SOFTWARE_DEVELOPMENT",
    label: "Software Development",
  },
  {
    value: "NETWORKING",
    label: "Networking",
  },
  {
    value: "DATA_ANALYTICS",
    label: "Data Analytics",
  },
  {
    value: "CLOUD_COMPUTING",
    label: "Cloud Computing",
  },
  {
    value: "DEVOPS",
    label: "DevOps",
  },
  {
    value: "MARKETING",
    label: "Marketing",
  },
  {
    value: "HUMAN_RESOURCES",
    label: "Human Resources",
  },
  {
    value: "OTHER",
    label: "Other",
  },
];

function formatDateForInput(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  /*
   * Use local date instead of UTC date so that the
   * displayed deadline does not shift by one day.
   */

  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function PostJobPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  /*
   * If ?edit=123 exists, this page becomes Edit Job mode.
   */

  const editId = searchParams.get("edit");
  const isEditMode = Boolean(editId);

  const [form, setForm] =
    useState(initialForm);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  /*
   * =========================================================
   * LOAD EMPLOYER / JOB
   * =========================================================
   */

  useEffect(() => {
    let cancelled = false;

    async function loadPage() {
      const user = getStoredUser();

      if (
        !user ||
        user.role !== "EMPLOYER"
      ) {
        router.replace("/auth/login");
        return;
      }

      /*
       * =======================================================
       * EDIT MODE
       * =======================================================
       */

      if (isEditMode) {
        try {
          setLoading(true);
          setError("");

          const result = await apiFetch(
            `/api/jobs/${editId}`
          );

          /*
           * The API currently returns:
           *
           * {
           *   message: "...",
           *   data: job
           * }
           *
           * apiFetch returns payload.data.
           *
           * Therefore support both:
           * result.data
           * and result itself.
           */

          const job =
            result?.data ||
            result;

          if (!job?.id) {
            throw new Error(
              "Job could not be found."
            );
          }

          /*
           * Security/UI protection:
           * Only the employer who owns the job
           * should be editing it.
           */

          if (
            Number(job.employerId) !==
            Number(user.id)
          ) {
            throw new Error(
              "You are not allowed to edit this job."
            );
          }

          if (!cancelled) {
            setForm({
              title:
                job.title || "",

              description:
                job.description || "",

              /*
               * Always use the registered company
               * from the logged-in account.
               */

              company:
                user.companyName?.trim() ||
                user.name?.trim() ||
                job.company ||
                "",

              location:
                job.location || "",

              salary:
                job.salary !== null &&
                job.salary !== undefined
                  ? String(job.salary)
                  : "",

              type:
                job.type ||
                "FULL_TIME",

              deadline:
                formatDateForInput(
                  job.deadline
                ),

              contactPhone:
                job.contactPhone ||
                "",

              department:
                job.department ||
                "",

              departmentHeadName:
                job.departmentHeadName ||
                "",
            });
          }
        } catch (err) {
          console.error(
            "[Edit Job] Error loading job:",
            err
          );

          if (!cancelled) {
            setError(
              err?.message ||
                "Unable to load job."
            );
          }
        } finally {
          if (!cancelled) {
            setLoading(false);
          }
        }

        return;
      }

      /*
       * =======================================================
       * NEW JOB MODE
       * =======================================================
       */

      const registeredCompany =
        user.companyName?.trim() ||
        user.name?.trim() ||
        "";

      if (!cancelled) {
        setForm((current) => ({
          ...current,
          company:
            registeredCompany,
        }));

        setLoading(false);
      }
    }

    loadPage();

    return () => {
      cancelled = true;
    };
  }, [
    editId,
    isEditMode,
    router,
  ]);

  /*
   * =========================================================
   * HANDLE INPUT
   * =========================================================
   */

  const handleChange = (event) => {
    const {
      name,
      value,
    } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  };

  /*
   * =========================================================
   * SUBMIT
   * =========================================================
   */

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    /*
     * JOB TITLE
     */

    if (!form.title.trim()) {
      setError(
        "Job title is required."
      );
      return;
    }

    /*
     * DESCRIPTION
     */

    if (!form.description.trim()) {
      setError(
        "Job description is required."
      );
      return;
    }

    /*
     * COMPANY
     */

    if (!form.company.trim()) {
      setError(
        "Your registered company name could not be found. Please update your company profile first."
      );
      return;
    }

    /*
     * LOCATION
     */

    if (!form.location.trim()) {
      setError(
        "Location is required."
      );
      return;
    }

    /*
     * SALARY
     */

    if (
      form.salary === "" ||
      Number(form.salary) < 0 ||
      !Number.isFinite(
        Number(form.salary)
      )
    ) {
      setError(
        "Please enter a valid salary."
      );
      return;
    }

    /*
     * DEPARTMENT
     */

    if (!form.department) {
      setError(
        "Please select a department."
      );
      return;
    }

    /*
     * DEPARTMENT HEAD
     */

    if (
      !form.departmentHeadName.trim()
    ) {
      setError(
        "Please enter the department head name."
      );
      return;
    }

    /*
     * PHONE
     */

    if (!form.contactPhone.trim()) {
      setError(
        "Contact phone number is required."
      );
      return;
    }

    const phonePattern =
      /^[+]?[\d\s().-]{7,20}$/;

    if (
      !phonePattern.test(
        form.contactPhone.trim()
      )
    ) {
      setError(
        "Please enter a valid contact phone number."
      );
      return;
    }

    setSaving(true);

    try {
      const payload = {
        title:
          form.title.trim(),

        description:
          form.description.trim(),

        company:
          form.company.trim(),

        location:
          form.location.trim(),

        salary:
          Number(form.salary),

        type:
          form.type,

        deadline:
          form.deadline ||
          null,

        contactPhone:
          form.contactPhone.trim(),

        department:
          form.department,

        departmentHeadName:
          form.departmentHeadName.trim(),
      };

      /*
       * =======================================================
       * EDIT EXISTING JOB
       * =======================================================
       */

      if (isEditMode) {
        await apiFetch(
          `/api/jobs/${editId}`,
          {
            method: "PUT",
            body: JSON.stringify(
              payload
            ),
          }
        );

        setSuccess(
          "Job updated successfully."
        );

        setTimeout(() => {
          router.push("/my-jobs");
        }, 700);

        return;
      }

      /*
       * =======================================================
       * CREATE NEW JOB
       * =======================================================
       */

      await apiFetch(
        "/api/jobs",
        {
          method: "POST",
          body: JSON.stringify(
            payload
          ),
        }
      );

      setSuccess(
        "Job posted successfully."
      );

      setTimeout(() => {
        router.push("/my-jobs");
      }, 700);
    } catch (err) {
      console.error(
        "[Post/Edit Job]",
        err
      );

      setError(
        err?.message ||
          (isEditMode
            ? "Unable to update job."
            : "Unable to post job.")
      );
    } finally {
      setSaving(false);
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
        title={
          isEditMode
            ? "Edit Job"
            : "Post a Job"
        }
      >
        <div className="empty">
          {isEditMode
            ? "Loading job..."
            : "Loading..."}
        </div>
      </PageShell>
    );
  }

  /*
   * =========================================================
   * PAGE
   * =========================================================
   */

  return (
    <PageShell
      title={
        isEditMode
          ? "Edit Job"
          : "Post a Job"
      }
      description={
        isEditMode
          ? "Update your job posting and keep the information current."
          : "Create a new opportunity and provide candidates with the information they need."
      }
    >
      <div className="max-w-4xl">
        <form
          onSubmit={handleSubmit}
          className="card space-y-6"
        >
          {/* =================================================
              JOB INFORMATION
              ================================================= */}

          <div>
            <h2 className="text-xl font-semibold text-white">
              Job Information
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Add the main details about the position.
            </p>
          </div>

          {/* JOB TITLE */}

          <div>
            <label
              htmlFor="title"
              className="label"
            >
              Job Title
            </label>

            <input
              id="title"
              name="title"
              type="text"
              required
              value={form.title}
              onChange={handleChange}
              placeholder="e.g. Cybersecurity Analyst"
              className="field"
              disabled={saving}
            />
          </div>

          {/* COMPANY */}

          <div>
            <label
              htmlFor="company"
              className="label"
            >
              Company Name
            </label>

            <input
              id="company"
              name="company"
              type="text"
              value={form.company}
              readOnly
              className="field cursor-not-allowed bg-slate-950/70 text-slate-300"
              disabled={saving}
            />

            <p className="mt-2 text-xs text-slate-500">
              Company name is automatically taken
              from the name registered with your account.
            </p>
          </div>

          {/* DESCRIPTION */}

          <div>
            <label
              htmlFor="description"
              className="label"
            >
              Job Description
            </label>

            <textarea
              id="description"
              name="description"
              required
              rows={7}
              value={form.description}
              onChange={handleChange}
              placeholder="Describe the role, responsibilities, requirements, and qualifications..."
              className="field resize-y"
              disabled={saving}
            />
          </div>

          {/* =================================================
              DEPARTMENT
              ================================================= */}

          <div className="border-t border-slate-800 pt-6">
            <h2 className="text-xl font-semibold text-white">
              Department Information
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Select the department and provide the
              department head's name.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {/* DEPARTMENT */}

            <div>
              <label
                htmlFor="department"
                className="label"
              >
                Job Department
              </label>

              <select
                id="department"
                name="department"
                value={form.department}
                onChange={handleChange}
                className="field"
                disabled={saving}
                required
              >
                <option value="">
                  Select department
                </option>

                {DEPARTMENTS.map(
                  (department) => (
                    <option
                      key={
                        department.value
                      }
                      value={
                        department.value
                      }
                    >
                      {department.label}
                    </option>
                  )
                )}
              </select>
            </div>

            {/* DEPARTMENT HEAD */}

            <div>
              <label
                htmlFor="departmentHeadName"
                className="label"
              >
                Department Head Name
              </label>

              <input
                id="departmentHeadName"
                name="departmentHeadName"
                type="text"
                required
                value={
                  form.departmentHeadName
                }
                onChange={handleChange}
                placeholder={
                  form.department ===
                  "CYBERSECURITY"
                    ? "e.g. John Doe"
                    : "Enter department head name"
                }
                className="field"
                disabled={saving}
              />

              <p className="mt-2 text-xs text-slate-500">
                Enter the name of the person heading
                this department.
              </p>
            </div>
          </div>

          {/* =================================================
              JOB DETAILS
              ================================================= */}

          <div className="border-t border-slate-800 pt-6">
            <h2 className="text-xl font-semibold text-white">
              Job Details
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Provide the location, salary, job type,
              and application deadline.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {/* LOCATION */}

            <div>
              <label
                htmlFor="location"
                className="label"
              >
                Location
              </label>

              <input
                id="location"
                name="location"
                type="text"
                required
                value={form.location}
                onChange={handleChange}
                placeholder="Kathmandu, Nepal"
                className="field"
                disabled={saving}
              />
            </div>

            {/* SALARY */}

            <div>
              <label
                htmlFor="salary"
                className="label"
              >
                Salary
              </label>

              <input
                id="salary"
                name="salary"
                type="number"
                min="0"
                required
                value={form.salary}
                onChange={handleChange}
                placeholder="50000"
                className="field"
                disabled={saving}
              />

              <p className="mt-1 text-xs text-slate-500">
                Enter the amount in NPR.
              </p>
            </div>

            {/* JOB TYPE */}

            <div>
              <label
                htmlFor="type"
                className="label"
              >
                Job Type
              </label>

              <select
                id="type"
                name="type"
                value={form.type}
                onChange={handleChange}
                className="field"
                disabled={saving}
              >
                <option value="FULL_TIME">
                  Full Time
                </option>

                <option value="PART_TIME">
                  Part Time
                </option>

                <option value="INTERNSHIP">
                  Internship
                </option>

                <option value="CONTRACT">
                  Contract
                </option>
              </select>
            </div>

            {/* DEADLINE */}

            <div>
              <label
                htmlFor="deadline"
                className="label"
              >
                Application Deadline
              </label>

              <input
                id="deadline"
                name="deadline"
                type="date"
                value={form.deadline}
                onChange={handleChange}
                className="field"
                disabled={saving}
              />
            </div>
          </div>

          {/* =================================================
              CONTACT INFORMATION
              ================================================= */}

          <div className="border-t border-slate-800 pt-6">
            <h2 className="text-xl font-semibold text-white">
              Contact Information
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Candidates can view this information by
              clicking the Contact Info button on your job.
            </p>
          </div>

          <div>
            <label
              htmlFor="contactPhone"
              className="label"
            >
              Contact Phone Number
            </label>

            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg">
                📞
              </span>

              <input
                id="contactPhone"
                name="contactPhone"
                type="tel"
                required
                value={form.contactPhone}
                onChange={handleChange}
                placeholder="+977 9812345678"
                className="field pl-11"
                disabled={saving}
              />
            </div>

            <p className="mt-2 text-xs text-slate-500">
              Company email is automatically taken from
              the email used during company registration.
            </p>
          </div>

          {/* =================================================
              ERROR
              ================================================= */}

          {error && (
            <div className="alert">
              {error}
            </div>
          )}

          {/* =================================================
              SUCCESS
              ================================================= */}

          {success && (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              {success}
            </div>
          )}

          {/* =================================================
              ACTIONS
              ================================================= */}

          <div className="flex flex-col gap-3 border-t border-slate-800 pt-6 sm:flex-row">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary"
            >
              {saving
                ? isEditMode
                  ? "Updating Job..."
                  : "Posting Job..."
                : isEditMode
                  ? "Update Job"
                  : "Post Job"}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() =>
                router.push("/my-jobs")
              }
              className="btn-secondary"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </PageShell>
  );
}

export default function PostJobPage() {
  return (
    <Suspense
      fallback={
        <PageShell
          title="Post a Job"
          description="Create a new opportunity and provide candidates with the information they need."
        >
          <div className="empty">
            Loading...
          </div>
        </PageShell>
      }
    >
      <PostJobPageContent />
    </Suspense>
  );
}