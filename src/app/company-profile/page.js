"use client";

import {
  useEffect,
  useState,
} from "react";

import { useRouter } from "next/navigation";

import PageShell from "@/components/PageShell";

import {
  apiFetch,
  getStoredUser,
  getToken,
} from "@/lib/client";

export default function CompanyProfilePage() {
  const router = useRouter();

  const [form, setForm] = useState({
    company: "",
    website: "",
    about: "",
    location: "",
  });

  const [email, setEmail] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [saved, setSaved] =
    useState(false);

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
    showPasswordModal,
    setShowPasswordModal,
  ] = useState(false);

  // =========================================================
  // DELETE ACCOUNT STATE
  // =========================================================

  const [
    showDeleteModal,
    setShowDeleteModal,
  ] = useState(false);

  const [
    deletingAccount,
    setDeletingAccount,
  ] = useState(false);

  const [
    deleteError,
    setDeleteError,
  ] = useState("");

  // =========================================================
  // LOAD COMPANY PROFILE
  // =========================================================

  useEffect(() => {
    const storedUser =
      getStoredUser();

    if (
      !storedUser ||
      storedUser.role !== "EMPLOYER" ||
      !getToken()
    ) {
      router.replace(
        "/auth/login"
      );

      return;
    }

    let active = true;

    const loadProfile =
      async () => {
        try {
          const profile =
            await apiFetch(
              "/api/company-profile"
            );

          if (!active) {
            return;
          }

          const companyName =
            profile.companyName ||
            profile.name ||
            storedUser.name ||
            "";

          const website =
            profile.website || "";

          const about =
            profile.about || "";

          const location =
            profile.location || "";

          const profileEmail =
            profile.email ||
            storedUser.email ||
            "";

          setForm({
            company:
              companyName,

            website,

            about,

            location,
          });

          setEmail(
            profileEmail
          );

          if (storedUser?.id) {
            try {
              localStorage.setItem(
                `company-profile-${storedUser.id}`,
                JSON.stringify({
                  company:
                    companyName,

                  website,

                  about,

                  location,
                })
              );
            } catch {
              // Ignore localStorage errors.
            }
          }
        } catch (error) {
          console.error(
            "[Company Profile]",
            error
          );

          if (!active) {
            return;
          }

          const message =
            error?.message || "";

          if (
            message
              .toLowerCase()
              .includes(
                "unauthorized"
              )
          ) {
            router.replace(
              "/auth/login"
            );

            return;
          }

          let localProfile =
            null;

          if (storedUser?.id) {
            try {
              const stored =
                localStorage.getItem(
                  `company-profile-${storedUser.id}`
                );

              if (stored) {
                localProfile =
                  JSON.parse(
                    stored
                  );
              }
            } catch {
              localProfile =
                null;
            }
          }

          setForm({
            company:
              localProfile?.company ||
              storedUser?.name ||
              "",

            website:
              localProfile?.website ||
              "",

            about:
              localProfile?.about ||
              "",

            location:
              localProfile?.location ||
              "",
          });

          setEmail(
            storedUser?.email ||
              ""
          );

          setError(
            message ||
              "Unable to load company profile"
          );
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      };

    loadProfile();

    return () => {
      active = false;
    };
  }, [router]);

  // =========================================================
  // INPUT HANDLER
  // =========================================================

  const handleChange = (
    field,
    value
  ) => {
    setSaved(false);
    setError("");

    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  // =========================================================
  // SAVE COMPANY PROFILE
  // =========================================================

  const save = async (
    event
  ) => {
    event.preventDefault();

    setSaved(false);
    setError("");

    try {
      const profile =
        await apiFetch(
          "/api/company-profile",
          {
            method: "PATCH",

            body: JSON.stringify({
              companyName:
                form.company.trim(),

              website:
                form.website.trim(),

              location:
                form.location.trim(),

              about:
                form.about.trim(),
            }),
          }
        );

      setForm({
        company:
          profile.companyName ||
          profile.name ||
          form.company,

        website:
          profile.website || "",

        location:
          profile.location || "",

        about:
          profile.about || "",
      });

      setEmail(
        profile.email ||
          email ||
          getStoredUser()?.email ||
          ""
      );

      const user =
        getStoredUser();

      if (user?.id) {
        try {
          localStorage.setItem(
            `company-profile-${user.id}`,
            JSON.stringify({
              company:
                profile.companyName ||
                profile.name ||
                form.company,

              website:
                profile.website || "",

              location:
                profile.location || "",

              about:
                profile.about || "",
            })
          );
        } catch {
          // Ignore localStorage errors.
        }
      }

      setSaved(true);

      setTimeout(() => {
        setSaved(false);
      }, 3000);
    } catch (error) {
      console.error(
        "[Company Profile Save]",
        error
      );

      const message =
        error?.message ||
        "Unable to save company profile";

      if (
        message
          .toLowerCase()
          .includes("unauthorized")
      ) {
        router.replace(
          "/auth/login"
        );

        return;
      }

      setError(message);
    }
  };

  // =========================================================
  // OPEN PASSWORD MODAL
  // =========================================================

  const openPasswordModal = () => {
    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });

    setPasswordError("");
    setPasswordStatus("");

    setShowPasswordModal(true);
  };

  // =========================================================
  // CLOSE PASSWORD MODAL
  // =========================================================

  const closePasswordModal = () => {
    if (changingPassword) {
      return;
    }

    setShowPasswordModal(false);

    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });

    setPasswordError("");
    setPasswordStatus("");
  };

  // =========================================================
  // CHANGE PASSWORD
  // =========================================================

  const changePassword =
    async (event) => {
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

        setTimeout(() => {
          setShowPasswordModal(false);
          setPasswordStatus("");
        }, 1200);
      } catch (error) {
        console.error(
          "[Company Password Change]",
          error
        );

        const message =
          error?.message ||
          "Unable to change password.";

        if (
          message
            .toLowerCase()
            .includes(
              "unauthorized"
            )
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
        setChangingPassword(
          false
        );
      }
    };

  // =========================================================
  // OPEN DELETE MODAL
  // =========================================================

  const openDeleteModal = () => {
    setDeleteError("");
    setShowDeleteModal(true);
  };

  // =========================================================
  // CLOSE DELETE MODAL
  // =========================================================

  const closeDeleteModal = () => {
    if (deletingAccount) {
      return;
    }

    setShowDeleteModal(false);
    setDeleteError("");
  };

  // =========================================================
  // DELETE ACCOUNT
  // =========================================================

  const deleteAccount = async () => {
    if (deletingAccount) {
      return;
    }

    setDeletingAccount(true);
    setDeleteError("");

    try {
      const token =
        getToken();

      if (!token) {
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

      const response =
        await fetch(
          "/api/account",
          {
            method: "DELETE",

            headers: {
              Authorization:
                `Bearer ${token}`,
            },

            cache: "no-store",
          }
        );

      let data = null;

      try {
        data =
          await response.json();
      } catch {
        data = null;
      }

      if (!response.ok) {
        throw new Error(
          data?.error ||
            data?.message ||
            "Unable to delete account."
        );
      }

      localStorage.removeItem(
        "token"
      );

      localStorage.removeItem(
        "user"
      );

      setShowDeleteModal(false);

      router.replace(
        "/auth/login"
      );

      router.refresh();
    } catch (error) {
      console.error(
        "[Company Delete Account]",
        error
      );

      setDeleteError(
        error?.message ||
          "Unable to delete account."
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  // =========================================================
  // LOADING
  // =========================================================

  if (loading) {
    return (
      <PageShell
        title="Company Profile"
      >
        <div className="empty">
          Loading company profile...
        </div>
      </PageShell>
    );
  }

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <PageShell
      title="Company Profile"
      description="Build a professional company presence and help candidates understand who you are."
    >
      <div className="max-w-6xl">

        {/* ===================================================
            PROFILE HEADER
            =================================================== */}

        <section className="mb-6 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">

          <div className="border-b border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-sky-950/30 px-6 py-7 sm:px-8">

            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">

              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-sky-500/20 bg-sky-500/10 text-4xl shadow-lg shadow-sky-950/20">
                🏢
              </div>

              <div className="min-w-0 flex-1">

                <div className="flex flex-wrap items-center gap-2">

                  <h2 className="truncate text-2xl font-bold text-white sm:text-3xl">
                    {form.company ||
                      "Your Company"}
                  </h2>

                  <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                    Employer
                  </span>

                </div>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  Your company profile is visible to candidates through your job postings and employer activities.
                </p>

                {email ? (
                  <div className="mt-3 flex items-center gap-2 text-sm text-slate-400">
                    <span>✉️</span>
                    <span>{email}</span>
                  </div>
                ) : null}

                {form.location ? (
                  <div className="mt-2 flex items-center gap-2 text-sm text-slate-400">
                    <span>📍</span>
                    <span>
                      {form.location}
                    </span>
                  </div>
                ) : null}

              </div>

            </div>

          </div>

          <div className="grid gap-px bg-slate-800 sm:grid-cols-3">

            <div className="bg-slate-900/80 px-6 py-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Profile
              </p>

              <p className="mt-1 text-sm font-semibold text-white">
                Company Account
              </p>
            </div>

            <div className="bg-slate-900/80 px-6 py-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Registered Email
              </p>

              <p className="mt-1 truncate text-sm font-semibold text-white">
                {email ||
                  "Not available"}
              </p>
            </div>

            <div className="bg-slate-900/80 px-6 py-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Location
              </p>

              <p className="mt-1 truncate text-sm font-semibold text-white">
                {form.location ||
                  "Not added"}
              </p>
            </div>

          </div>

        </section>

        {/* ERROR */}

        {error ? (
          <div className="alert mb-6">
            {error}
          </div>
        ) : null}

        {/* ===================================================
            COMPANY PROFILE CONTENT
            =================================================== */}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">

          <form
            onSubmit={save}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-xl shadow-black/10 sm:p-7"
          >

            <div className="flex items-start gap-4 border-b border-slate-800 pb-5">

              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-xl">
                🏢
              </div>

              <div>
                <h2 className="text-xl font-semibold text-white">
                  Company Information
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Keep your company information accurate and professional.
                </p>
              </div>

            </div>

            <div className="mt-6 space-y-5">

              <label className="block">

                <span className="mb-2 block text-sm font-semibold text-slate-300">
                  Company Name
                </span>

                <input
                  type="text"
                  value={form.company}
                  onChange={(event) =>
                    handleChange(
                      "company",
                      event.target.value
                    )
                  }
                  className="field"
                  placeholder="Your company name"
                />

              </label>

              <label className="block">

                <span className="mb-2 block text-sm font-semibold text-slate-300">
                  Company Website
                </span>

                <div className="relative">

                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-600">
                    🌐
                  </span>

                  <input
                    type="url"
                    value={form.website}
                    onChange={(event) =>
                      handleChange(
                        "website",
                        event.target.value
                      )
                    }
                    className="field pl-11"
                    placeholder="https://example.com"
                  />

                </div>

              </label>

              <label className="block">

                <span className="mb-2 block text-sm font-semibold text-slate-300">
                  Company Location
                </span>

                <div className="relative">

                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-600">
                    📍
                  </span>

                  <input
                    type="text"
                    value={form.location}
                    onChange={(event) =>
                      handleChange(
                        "location",
                        event.target.value
                      )
                    }
                    className="field pl-11"
                    placeholder="e.g. Kathmandu, Nepal"
                  />

                </div>

              </label>

              <label className="block">

                <span className="mb-2 block text-sm font-semibold text-slate-300">
                  About Company
                </span>

                <textarea
                  rows={7}
                  value={form.about}
                  onChange={(event) =>
                    handleChange(
                      "about",
                      event.target.value
                    )
                  }
                  className="field resize-y"
                  placeholder="Tell candidates about your company, what you do, your culture, and what makes your organization a great place to work."
                />

                <span className="mt-2 block text-xs text-slate-500">
                  A clear company description helps candidates understand your organization before applying.
                </span>

              </label>

              {saved ? (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3">

                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/10 text-sm">
                    ✓
                  </span>

                  <div>

                    <p className="text-sm font-semibold text-emerald-300">
                      Company profile saved
                    </p>

                    <p className="text-xs text-emerald-400/70">
                      Your company information has been updated successfully.
                    </p>

                  </div>

                </div>
              ) : null}

              <div className="flex flex-col gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">

                <p className="text-xs text-slate-500">
                  Changes are saved to your company profile.
                </p>

                <button
                  type="submit"
                  className="btn-primary"
                >
                  Save Company Profile
                </button>

              </div>

            </div>

          </form>

          {/* PROFILE PREVIEW / TIPS */}

          <aside className="space-y-6">

            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">

              <div className="flex items-center justify-between">

                <h2 className="text-base font-bold text-white">
                  Profile Preview
                </h2>

                <span className="text-xs text-slate-600">
                  Preview
                </span>

              </div>

              <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950 p-5">

                <div className="flex items-center gap-3">

                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/10 text-xl">
                    🏢
                  </div>

                  <div className="min-w-0">

                    <h3 className="truncate font-semibold text-white">
                      {form.company ||
                        "Company Name"}
                    </h3>

                    <p className="mt-0.5 text-xs text-slate-500">
                      Employer
                    </p>

                  </div>

                </div>

                {email ? (
                  <div className="mt-4 flex min-w-0 gap-2 text-xs">

                    <span>✉️</span>

                    <span className="truncate text-slate-400">
                      {email}
                    </span>

                  </div>
                ) : null}

                {form.location ? (
                  <div className="mt-2 flex gap-2 text-xs text-slate-400">

                    <span>📍</span>

                    <span>
                      {form.location}
                    </span>

                  </div>
                ) : null}

                {form.website ? (
                  <div className="mt-2 flex min-w-0 gap-2 text-xs">

                    <span>🌐</span>

                    <span className="truncate text-sky-400">
                      {form.website}
                    </span>

                  </div>
                ) : null}

                {form.about ? (
                  <p className="mt-4 line-clamp-5 border-t border-slate-800 pt-4 text-xs leading-5 text-slate-500">
                    {form.about}
                  </p>
                ) : (
                  <p className="mt-4 border-t border-slate-800 pt-4 text-xs leading-5 text-slate-600">
                    Add an About section to give candidates more information about your company.
                  </p>
                )}

              </div>

            </section>

            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">

              <div className="flex items-center gap-3">

                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/10 text-sm">
                  💡
                </div>

                <h2 className="font-semibold text-white">
                  Make it professional
                </h2>

              </div>

              <ul className="mt-4 space-y-3 text-sm leading-5 text-slate-400">

                <li className="flex gap-2">
                  <span className="text-sky-400">
                    ✓
                  </span>

                  <span>
                    Use your official company name.
                  </span>
                </li>

                <li className="flex gap-2">
                  <span className="text-sky-400">
                    ✓
                  </span>

                  <span>
                    Add your company website.
                  </span>
                </li>

                <li className="flex gap-2">
                  <span className="text-sky-400">
                    ✓
                  </span>

                  <span>
                    Add your operating location.
                  </span>
                </li>

                <li className="flex gap-2">
                  <span className="text-sky-400">
                    ✓
                  </span>

                  <span>
                    Write a concise company description.
                  </span>
                </li>

              </ul>

            </section>

          </aside>

        </div>

        {/* ===================================================
            ACCOUNT SECURITY
            =================================================== */}

        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 shadow-xl shadow-black/10">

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
                  Keep your employer account secure.
                </p>

              </div>

            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">

              <button
                type="button"
                onClick={
                  openPasswordModal
                }
                className="rounded-xl border border-slate-700 bg-slate-800/70 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-sky-500/40 hover:bg-slate-800 hover:text-white"
              >
                Change Password
              </button>

              <button
                type="button"
                onClick={
                  openDeleteModal
                }
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-2.5 text-sm font-semibold text-red-300 transition hover:border-red-500/50 hover:bg-red-500/15 hover:text-red-200"
              >
                Delete Account
              </button>

            </div>

          </div>

        </section>

      </div>

      {/* =====================================================
          CHANGE PASSWORD MODAL
          ===================================================== */}

      {showPasswordModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closePasswordModal();
            }
          }}
        >

          <div className="relative w-full max-w-[560px] rounded-2xl border border-slate-700 bg-slate-950 p-6 shadow-2xl shadow-black/70 sm:p-7">

            <button
              type="button"
              onClick={
                closePasswordModal
              }
              disabled={
                changingPassword
              }
              className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-lg font-bold text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
            >
              ×
            </button>

            <div className="pr-12">

              <div className="inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-sky-300">
                🔒 Account Security
              </div>

              <h2 className="mt-4 text-2xl font-bold text-white">
                Change Password
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-400">
                Enter your current password and choose a new password.
              </p>

            </div>

            {passwordError && (
              <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                ⚠️ {passwordError}
              </div>
            )}

            {passwordStatus && (
              <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                ✓ {passwordStatus}
              </div>
            )}

            <form
              onSubmit={
                changePassword
              }
              className="mt-6 space-y-5"
            >

              <div>

                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  Current Password
                </label>

                <input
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
                          event.target.value,
                      })
                    )
                  }
                  disabled={
                    changingPassword
                  }
                  className="field"
                  placeholder="Current password"
                />

              </div>

              <div>

                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  New Password
                </label>

                <input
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
                          event.target.value,
                      })
                    )
                  }
                  disabled={
                    changingPassword
                  }
                  className="field"
                  placeholder="New password"
                />

                <p className="mt-2 text-xs text-slate-500">
                  Minimum 6 characters.
                </p>

              </div>

              <div>

                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  Confirm New Password
                </label>

                <input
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
                          event.target.value,
                      })
                    )
                  }
                  disabled={
                    changingPassword
                  }
                  className="field"
                  placeholder="Confirm new password"
                />

              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={
                    closePasswordModal
                  }
                  disabled={
                    changingPassword
                  }
                  className="rounded-xl border border-slate-700 bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    changingPassword
                  }
                  className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {changingPassword
                    ? "Changing..."
                    : "Change Password"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {/* =====================================================
          DELETE ACCOUNT MODAL
          ===================================================== */}

      {showDeleteModal && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeDeleteModal();
            }
          }}
        >

          <div className="relative w-full max-w-[560px] rounded-2xl border border-slate-700 bg-slate-950 p-6 shadow-2xl shadow-black/70 sm:p-7">

            <button
              type="button"
              onClick={
                closeDeleteModal
              }
              disabled={
                deletingAccount
              }
              className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-lg font-bold text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
            >
              ×
            </button>

            <div className="flex flex-col items-center text-center">

              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-red-500/40 bg-red-500/10 text-2xl">
                🗑️
              </div>

              <h2 className="mt-5 text-2xl font-bold text-white">
                Delete Account
              </h2>

              <p className="mt-3 max-w-md text-sm leading-6 text-slate-400">
                Are you sure you want to permanently delete your CareerHub account?
              </p>

              <p className="mt-2 text-sm font-semibold text-red-300">
                This action cannot be undone.
              </p>

            </div>

            {deleteError && (
              <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                ⚠️ {deleteError}
              </div>
            )}

            <div className="mt-7 flex gap-3">

              <button
                type="button"
                onClick={
                  closeDeleteModal
                }
                disabled={
                  deletingAccount
                }
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-bold text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
              >
                No
              </button>

              <button
                type="button"
                onClick={
                  deleteAccount
                }
                disabled={
                  deletingAccount
                }
                className="flex-1 rounded-xl border border-red-500/40 bg-red-500/10 px-5 py-3 text-sm font-bold text-red-300 transition hover:bg-red-500/20 hover:text-red-200 disabled:opacity-50"
              >
                {deletingAccount
                  ? "Deleting..."
                  : "Yes"}
              </button>

            </div>

          </div>

        </div>
      )}

    </PageShell>
  );
}