"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import { useRouter } from "next/navigation";

import PageShell from "@/components/PageShell";

import {
  apiFetch,
  getStoredUser,
  getToken,
} from "@/lib/client";

export default function ProfilePage() {
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    email: "",
    skills: "",
  });

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [status, setStatus] =
    useState("");

  const [error, setError] =
    useState("");

  // =========================================================
  // PASSWORD STATE
  // =========================================================

  const [passwordForm, setPasswordForm] =
    useState({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });

  const [
    changingPassword,
    setChangingPassword,
  ] = useState(false);

  const [
    passwordStatus,
    setPasswordStatus,
  ] = useState("");

  const [
    passwordError,
    setPasswordError,
  ] = useState("");

  const [
    showPasswordForm,
    setShowPasswordForm,
  ] = useState(false);

  /*
   * =========================================================
   * LOAD PROFILE
   * =========================================================
   */

  useEffect(() => {
    const user = getStoredUser();

    if (
      !user ||
      user.role !== "SEEKER" ||
      !getToken()
    ) {
      router.replace("/auth/login");
      return;
    }

    apiFetch("/api/profile")
      .then((profile) => {
        const skills =
          Array.isArray(profile.skills)
            ? profile.skills
                .map(
                  (skill) =>
                    skill?.name
                )
                .filter(Boolean)
            : [];

        setForm({
          name:
            profile.name || "",

          email:
            profile.email || "",

          skills:
            skills.join(", "),
        });
      })
      .catch((e) => {
        setError(
          e?.message ||
            "Unable to load your profile."
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, [router]);

  /*
   * =========================================================
   * SKILLS PREVIEW
   * =========================================================
   */

  const skillList = useMemo(() => {
    return form.skills
      .split(",")
      .map((skill) =>
        skill.trim()
      )
      .filter(Boolean);
  }, [form.skills]);

  /*
   * =========================================================
   * SAVE PROFILE
   * =========================================================
   */

  const saveProfile = async (
    event
  ) => {
    event.preventDefault();

    setSaving(true);
    setStatus("");
    setError("");

    try {
      const profile =
        await apiFetch(
          "/api/profile",
          {
            method: "PATCH",

            body: JSON.stringify({
              name:
                form.name.trim(),

              skills:
                skillList,
            }),
          }
        );

      const currentUser =
        getStoredUser();

      if (currentUser) {
        localStorage.setItem(
          "user",
          JSON.stringify({
            ...currentUser,

            name:
              profile.name ||
              form.name.trim(),
          })
        );
      }

      setForm(
        (previous) => ({
          ...previous,

          name:
            profile.name ||
            previous.name,
        })
      );

      setStatus(
        "Your profile has been updated successfully."
      );
    } catch (e) {
      setError(
        e?.message ||
          "Unable to save your profile."
      );
    } finally {
      setSaving(false);
    }
  };

  /*
   * =========================================================
   * CHANGE PASSWORD
   * =========================================================
   */

  const changePassword = async (
    event
  ) => {
    event.preventDefault();

    setChangingPassword(true);
    setPasswordStatus("");
    setPasswordError("");

    try {
      await apiFetch(
        "/api/account/password",
        {
          method: "PATCH",

          body: JSON.stringify(
            passwordForm
          ),
        }
      );

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      setPasswordStatus(
        "Your password has been changed successfully."
      );
    } catch (e) {
      console.error(
        "[Seeker Password Change]",
        e
      );

      const message =
        e?.message ||
        "Unable to change password.";

      if (
        message
          .toLowerCase()
          .includes("unauthorized")
      ) {
        localStorage.removeItem(
          "token"
        );

        localStorage.removeItem(
          "user"
        );

        router.replace(
          "/auth/login"
        );

        return;
      }

      setPasswordError(
        message
      );
    } finally {
      setChangingPassword(false);
    }
  };

  /*
   * =========================================================
   * CLOSE PASSWORD FORM
   * =========================================================
   */

  const closePasswordForm = () => {
    if (changingPassword) {
      return;
    }

    setShowPasswordForm(false);

    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });

    setPasswordStatus("");
    setPasswordError("");
  };

  /*
   * =========================================================
   * LOADING
   * =========================================================
   */

  if (loading) {
    return (
      <PageShell
        title="My Profile"
        description="Manage your personal information and skills."
      >
        <div className="flex min-h-[400px] items-center justify-center">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 px-8 py-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sky-500/10 text-2xl">
              👤
            </div>

            <p className="text-sm text-slate-400">
              Loading your profile...
            </p>
          </div>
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
      title="My Profile"
      description="Manage your personal information and skills."
    >
      <div className="space-y-6">

        {/* ===================================================
            PROFILE HEADER
            =================================================== */}

        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 shadow-xl shadow-black/10">
          <div className="relative h-28 bg-gradient-to-r from-sky-500/20 via-slate-900 to-indigo-500/10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(14,165,233,0.15),transparent_45%)]" />
          </div>

          <div className="px-6 pb-6 sm:px-8">
            <div className="-mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">

                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-4 border-slate-950 bg-sky-500/15 text-3xl font-bold text-sky-300 shadow-lg">
                  {getInitials(
                    form.name
                  )}
                </div>

                <div className="pb-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                    Job Seeker
                  </p>

                  <h2 className="mt-1 text-2xl font-bold text-white">
                    {form.name ||
                      "Your Profile"}
                  </h2>

                  <p className="mt-1 text-sm text-slate-400">
                    {form.email ||
                      "No email available"}
                  </p>
                </div>

              </div>

              <div className="hidden sm:block">
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2 text-center">
                  <p className="text-xs text-slate-500">
                    Skills
                  </p>

                  <p className="text-lg font-bold text-white">
                    {skillList.length}
                  </p>
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* ===================================================
            ERROR / SUCCESS
            =================================================== */}

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            <span className="text-base">
              ⚠️
            </span>

            <span>{error}</span>
          </div>
        )}

        {status && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            <span className="text-base">
              ✓
            </span>

            <span>{status}</span>
          </div>
        )}

        {/* ===================================================
            PERSONAL INFORMATION
            =================================================== */}

        <form
          onSubmit={saveProfile}
          className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-xl shadow-black/10 sm:p-7"
        >
          <div className="flex items-start gap-4 border-b border-slate-800 pb-5">

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-xl">
              👤
            </div>

            <div>
              <h2 className="text-xl font-semibold text-white">
                Personal Information
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Your account information and professional skills.
              </p>
            </div>

          </div>

          <div className="mt-6 space-y-5">

            {/* NAME */}

            <div>
              <label
                htmlFor="name"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Full Name
              </label>

              <div className="relative">

                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                  👤
                </span>

                <input
                  id="name"
                  type="text"
                  required
                  disabled={saving}
                  value={form.name}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      name:
                        event.target
                          .value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10 disabled:cursor-not-allowed disabled:opacity-60"
                  placeholder="Enter your full name"
                />

              </div>
            </div>

            {/* EMAIL */}

            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Email Address
              </label>

              <div className="relative">

                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                  ✉️
                </span>

                <input
                  id="email"
                  type="email"
                  value={form.email}
                  disabled
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/40 py-3 pl-11 pr-4 text-sm text-slate-400 outline-none"
                />

              </div>

              <p className="mt-2 text-xs text-slate-600">
                Your account email cannot be changed from this page.
              </p>
            </div>

            {/* SKILLS */}

            <div>
              <label
                htmlFor="skills"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Skills
              </label>

              <div className="relative">

                <span className="pointer-events-none absolute left-4 top-3.5 text-slate-500">
                  🛠️
                </span>

                <input
                  id="skills"
                  type="text"
                  value={form.skills}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      skills:
                        event.target
                          .value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10"
                  placeholder="Python, Cybersecurity, Linux, React"
                />

              </div>

              <p className="mt-2 text-xs text-slate-600">
                Separate each skill with a comma.
              </p>

              {skillList.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {skillList.map(
                    (
                      skill,
                      index
                    ) => (
                      <span
                        key={`${skill}-${index}`}
                        className="rounded-full border border-sky-500/20 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-300"
                      >
                        {skill}
                      </span>
                    )
                  )}
                </div>
              )}

            </div>

            {/* SAVE */}

            <div className="flex justify-end border-t border-slate-800 pt-5">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-sky-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/10 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : "Save Profile"}
              </button>
            </div>

          </div>
        </form>

        {/* ===================================================
            ACCOUNT SECURITY
            =================================================== */}

        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 shadow-xl shadow-black/10">

          {/* SECURITY HEADER */}

          <div className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">

            <div className="flex items-center gap-4">

              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-xl">
                🔒
              </div>

              <div>
                <h2 className="text-lg font-bold text-white">
                  Account Security
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Keep your CareerHub account secure.
                </p>
              </div>

            </div>

            <button
              type="button"
              onClick={() => {
                setShowPasswordForm(
                  (current) =>
                    !current
                );

                setPasswordError("");
                setPasswordStatus("");
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-800/70 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-sky-500/40 hover:bg-slate-800 hover:text-white sm:w-auto"
            >
              {showPasswordForm
                ? "Cancel"
                : "Change Password"}
            </button>

          </div>

          {/* PASSWORD FORM */}

          {showPasswordForm && (
            <form
              onSubmit={changePassword}
              className="border-t border-slate-800 bg-slate-950/20 p-6 sm:p-7"
            >

              {passwordError && (
                <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                  <span>⚠️</span>

                  <span>
                    {passwordError}
                  </span>
                </div>
              )}

              {passwordStatus && (
                <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                  <span>✓</span>

                  <span>
                    {passwordStatus}
                  </span>
                </div>
              )}

              <div className="grid gap-5 lg:grid-cols-3">

                {/* CURRENT PASSWORD */}

                <div>
                  <label
                    htmlFor="currentPassword"
                    className="mb-2 block text-sm font-medium text-slate-300"
                  >
                    Current Password
                  </label>

                  <input
                    id="currentPassword"
                    type="password"
                    required
                    value={
                      passwordForm.currentPassword
                    }
                    onChange={(event) =>
                      setPasswordForm(
                        (current) => ({
                          ...current,
                          currentPassword:
                            event.target
                              .value,
                        })
                      )
                    }
                    disabled={
                      changingPassword
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10 disabled:cursor-not-allowed disabled:opacity-60"
                    placeholder="Current password"
                  />
                </div>

                {/* NEW PASSWORD */}

                <div>
                  <label
                    htmlFor="newPassword"
                    className="mb-2 block text-sm font-medium text-slate-300"
                  >
                    New Password
                  </label>

                  <input
                    id="newPassword"
                    type="password"
                    required
                    minLength={6}
                    value={
                      passwordForm.newPassword
                    }
                    onChange={(event) =>
                      setPasswordForm(
                        (current) => ({
                          ...current,
                          newPassword:
                            event.target
                              .value,
                        })
                      )
                    }
                    disabled={
                      changingPassword
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10 disabled:cursor-not-allowed disabled:opacity-60"
                    placeholder="New password"
                  />

                  <p className="mt-2 text-xs text-slate-600">
                    Minimum 6 characters.
                  </p>
                </div>

                {/* CONFIRM PASSWORD */}

                <div>
                  <label
                    htmlFor="confirmPassword"
                    className="mb-2 block text-sm font-medium text-slate-300"
                  >
                    Confirm New Password
                  </label>

                  <input
                    id="confirmPassword"
                    type="password"
                    required
                    minLength={6}
                    value={
                      passwordForm.confirmPassword
                    }
                    onChange={(event) =>
                      setPasswordForm(
                        (current) => ({
                          ...current,
                          confirmPassword:
                            event.target
                              .value,
                        })
                      )
                    }
                    disabled={
                      changingPassword
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/10 disabled:cursor-not-allowed disabled:opacity-60"
                    placeholder="Confirm new password"
                  />
                </div>

              </div>

              <div className="mt-6 flex flex-col gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">

                <p className="text-xs text-slate-500">
                  Your password is securely hashed before being stored.
                </p>

                <button
                  type="submit"
                  disabled={
                    changingPassword
                  }
                  className="rounded-xl bg-sky-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/10 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {changingPassword
                    ? "Changing Password..."
                    : "Change Password"}
                </button>

              </div>

            </form>
          )}

        </section>
      </div>
    </PageShell>
  );
}

/*
 * =========================================================
 * GET INITIALS
 * =========================================================
 */

function getInitials(name) {
  const value =
    String(name || "").trim();

  if (!value) {
    return "U";
  }

  const parts =
    value
      .split(/\s+/)
      .filter(Boolean);

  if (parts.length === 1) {
    return parts[0]
      .slice(0, 2)
      .toUpperCase();
  }

  return (
    parts[0][0] +
    parts[parts.length - 1][0]
  ).toUpperCase();
}