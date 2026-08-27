// src/app/auth/register/page.js
// ─── Registration Page ────────────────────────────────────────
// Creates either a SEEKER or EMPLOYER account.
//
// SEEKER:
//   Full Name
//   Email
//   Password
//
// EMPLOYER:
//   Company Name
//   Company Email
//   Password

"use client";

import { loginHandler } from "@/app/actions/auth";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function RegisterPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    companyName: "",
    email: "",
    password: "",
    role: "SEEKER",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // ───────────────────────────────────────────────────────────
  // HANDLE INPUT
  // ───────────────────────────────────────────────────────────

  const handleChange = (e) => {
    const {
      name,
      value,
    } = e.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  // ───────────────────────────────────────────────────────────
  // CHANGE ROLE
  // ───────────────────────────────────────────────────────────

  const handleRoleChange = (role) => {
    setError("");

    setForm((current) => ({
      ...current,
      role,
    }));
  };

  // ───────────────────────────────────────────────────────────
  // SUBMIT
  // ───────────────────────────────────────────────────────────

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      /*
       * Build the request based on
       * selected account type.
       */

      const payload = {
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      };

      if (form.role === "EMPLOYER") {
        payload.companyName =
          form.companyName.trim();
      } else {
        payload.name =
          form.name.trim();
      }

      const res = await fetch(
        "/api/auth/register",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify(
            payload
          ),
        }
      );

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(
          data?.error ||
            "Registration failed. Please try again."
        );

        return;
      }

      // ───────────────────────────────────────────────────────
      // SAVE AUTH DATA
      // ───────────────────────────────────────────────────────

      const token =
        data.data.token;

      const registeredUser =
        data.data.user;

      localStorage.setItem(
        "token",
        token
      );

      localStorage.setItem(
        "user",
        JSON.stringify(
          registeredUser
        )
      );

      // ───────────────────────────────────────────────────────
      // CREATE SERVER AUTH COOKIE
      // ───────────────────────────────────────────────────────
      //
      // This is the important fix.
      //
      // The proxy and protected server-side API routes use
      // the "auth-token" HTTP-only cookie.
      //
      // Previously registration only saved the token in
      // localStorage, so the browser appeared logged in on
      // the client but the server considered the user logged
      // out and redirected to /auth/login.
      //

      const result =
        await loginHandler(token);

      if (result?.error) {
        /*
         * If the server-side authentication cookie could
         * not be created, remove the client-side auth data
         * as well so the application does not end up in a
         * partially logged-in state.
         */

        localStorage.removeItem(
          "token"
        );

        localStorage.removeItem(
          "user"
        );

        setError(
          result.error
        );

        return;
      }

      // ───────────────────────────────────────────────────────
      // REDIRECT TO CORRECT DASHBOARD
      // ───────────────────────────────────────────────────────

      router.replace(
        result.redirectTo ||
          (
            registeredUser.role ===
            "EMPLOYER"
              ? "/dashboard"
              : "/jobs/dashboard"
          )
      );

      router.refresh();
    } catch (error) {
      console.error(
        "[Register Page]",
        error
      );

      setError(
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const isEmployer =
    form.role === "EMPLOYER";

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-10 animate-fade-in">
      <div className="w-full max-w-md">

        {/* ===================================================
            HEADER
            =================================================== */}

        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-white">
            {isEmployer
              ? "Create Company Account"
              : "Create an Account"}
          </h1>

          <p className="mt-2 text-slate-400">
            {isEmployer
              ? "Create your company account on CareerHub"
              : "Join CareerHub and start your journey"}
          </p>
        </div>

        {/* ===================================================
            FORM CARD
            =================================================== */}

        <div className="rounded-2xl border border-slate-700/50 bg-slate-800/50 p-8">

          {/* ERROR */}

          {error && (
            <div className="mb-6 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="space-y-5"
          >

            {/* =================================================
                SEEKER NAME
                ================================================= */}

            {!isEmployer && (
              <div>
                <label
                  htmlFor="name"
                  className="mb-1.5 block text-sm font-medium text-slate-300"
                >
                  Full Name
                </label>

                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  value={form.name}
                  onChange={
                    handleChange
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900/50 px-4 py-2.5 text-white placeholder-slate-500 transition-all focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                  placeholder="John Doe"
                />
              </div>
            )}

            {/* =================================================
                EMPLOYER COMPANY NAME
                ================================================= */}

            {isEmployer && (
              <div>
                <label
                  htmlFor="companyName"
                  className="mb-1.5 block text-sm font-medium text-slate-300"
                >
                  Company Name
                </label>

                <input
                  id="companyName"
                  name="companyName"
                  type="text"
                  required
                  value={
                    form.companyName
                  }
                  onChange={
                    handleChange
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900/50 px-4 py-2.5 text-white placeholder-slate-500 transition-all focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                  placeholder="ABC Technologies"
                />
              </div>
            )}

            {/* =================================================
                EMAIL
                ================================================= */}

            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-slate-300"
              >
                {isEmployer
                  ? "Company Email"
                  : "Email Address"}
              </label>

              <input
                id="email"
                name="email"
                type="email"
                required
                value={form.email}
                onChange={
                  handleChange
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900/50 px-4 py-2.5 text-white placeholder-slate-500 transition-all focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                placeholder={
                  isEmployer
                    ? "hr@company.com"
                    : "john@example.com"
                }
              />
            </div>

            {/* =================================================
                PASSWORD
                ================================================= */}

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-slate-300"
              >
                Password
              </label>

              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                value={
                  form.password
                }
                onChange={
                  handleChange
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900/50 px-4 py-2.5 text-white placeholder-slate-500 transition-all focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                placeholder="At least 6 characters"
              />
            </div>

            {/* =================================================
                ROLE
                ================================================= */}

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                I am a...
              </label>

              <div className="grid grid-cols-2 gap-3">

                <RoleButton
                  selected={
                    form.role ===
                    "SEEKER"
                  }
                  onClick={() =>
                    handleRoleChange(
                      "SEEKER"
                    )
                  }
                  icon="🔍"
                  label="Job Seeker"
                />

                <RoleButton
                  selected={
                    form.role ===
                    "EMPLOYER"
                  }
                  onClick={() =>
                    handleRoleChange(
                      "EMPLOYER"
                    )
                  }
                  icon="🏢"
                  label="Employer"
                />

              </div>
            </div>

            {/* =================================================
                SUBMIT
                ================================================= */}

            <button
              type="submit"
              disabled={loading}
              className="w-full cursor-pointer rounded-lg bg-sky-500 py-3 font-semibold text-white transition-all hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? "Creating account..."
                : isEmployer
                  ? "Create Company Account"
                  : "Create Account"}
            </button>

          </form>

          {/* =================================================
              LOGIN
              ================================================= */}

          <p className="mt-6 text-center text-sm text-slate-400">
            Already have an account?{" "}

            <Link
              href="/auth/login"
              className="font-medium text-sky-400 hover:text-sky-300"
            >
              Login
            </Link>
          </p>

        </div>
      </div>
    </div>
  );
}


// ─────────────────────────────────────────────────────────────
// ROLE BUTTON
// ─────────────────────────────────────────────────────────────

function RoleButton({
  selected,
  onClick,
  icon,
  label,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`cursor-pointer rounded-lg border p-3 text-center transition-all ${
        selected
          ? "border-sky-500 bg-sky-500/10 text-sky-400"
          : "border-slate-700 bg-slate-900/30 text-slate-400 hover:border-slate-600"
      }`}
    >
      <span className="mb-1 block text-xl">
        {icon}
      </span>

      <span className="text-sm font-medium">
        {label}
      </span>
    </button>
  );
}