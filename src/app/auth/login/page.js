// src/app/auth/login/page.js
// ─── Login Page ─────────────────────────────────────────────
// Client-side form for user login (SEEKER or EMPLOYER).

"use client";

import {
  loginHandler,
  logoutHandler,
} from "@/app/actions/auth";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  /*
   * =========================================================
   * CLEAR STALE AUTHENTICATION STATE
   * =========================================================
   *
   * Clear both:
   *
   * 1. Client-side token/user
   * 2. HTTP-only auth-token cookie
   *
   * This ensures that when the user reaches the login page
   * after logout/account deletion, they remain on the login
   * page instead of being treated as already authenticated.
   */

  useEffect(() => {
    const clearStaleAuth = async () => {
      try {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        await logoutHandler();
      } catch (error) {
        console.error(
          "[Login] Unable to clear stale authentication:",
          error
        );
      }
    };

    clearStaleAuth();
  }, []);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const res = await fetch(
        "/api/auth/login",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify(form),
        }
      );

      const data =
        await res.json();

      if (!data.success) {
        setError(
          data.error ||
            "Login failed"
        );

        return;
      }

      // =====================================================
      // SAVE NEW AUTHENTICATION DATA
      // =====================================================

      const token =
        data.data.token;

      localStorage.setItem(
        "token",
        token
      );

      localStorage.setItem(
        "user",
        JSON.stringify(
          data.data.user
        )
      );

      // =====================================================
      // SERVER LOGIN HANDLER
      // =====================================================

      const result =
        await loginHandler(
          token
        );

      if (result?.error) {
        /*
         * If server-side login handling fails,
         * remove the newly stored client credentials too.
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

      // =====================================================
      // REDIRECT AFTER SUCCESSFUL LOGIN
      // =====================================================

      router.push(
        result.redirectTo ||
          "/"
      );

      router.refresh();
    } catch (err) {
      console.error(
        "[Login]",
        err
      );

      setError(
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 animate-fade-in">
      <div className="w-full max-w-md">

        {/* Header */}

        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white">
            Welcome Back
          </h1>

          <p className="text-slate-400 mt-2">
            Sign in to your CareerHub account
          </p>
        </div>

        {/* Form Card */}

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-8">

          {error && (
            <div className="mb-6 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              {error}
            </div>
          )}

          <form
            onSubmit={
              handleSubmit
            }
            className="space-y-5"
          >

            {/* Email */}

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-300 mb-1.5"
              >
                Email Address
              </label>

              <input
                id="email"
                name="email"
                type="email"
                required
                value={
                  form.email
                }
                onChange={
                  handleChange
                }
                className="w-full px-4 py-2.5 rounded-lg bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 transition-all"
                placeholder="john@example.com"
              />
            </div>

            {/* Password */}

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-300 mb-1.5"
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
                className="w-full px-4 py-2.5 rounded-lg bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 transition-all"
                placeholder="Your password"
              />
            </div>

            {/* Submit */}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-white font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading
                ? "Signing in..."
                : "Sign In"}
            </button>

          </form>

          {/* Register link */}

          <p className="mt-6 text-center text-sm text-slate-400">
            Don't have an account?{" "}

            <Link
              href="/auth/register"
              className="text-sky-400 hover:text-sky-300 font-medium"
            >
              Create one now
            </Link>

          </p>

        </div>
      </div>
    </div>
  );
}