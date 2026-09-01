"use client";
import Link from "next/link";
import { useState } from "react";

function getStoredUser() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export default function HomePage() {
  const [user] = useState(() => getStoredUser());

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
      <div className="max-w-4xl text-center py-20">
        <div className="text-6xl mb-6">💼</div>
        <h1 className="text-5xl sm:text-6xl font-bold">
          Welcome to <span className="text-sky-400">CareerHub</span>
        </h1>
        <p className="text-lg text-slate-400 mt-6 max-w-2xl mx-auto">
          A simple place for job seekers to discover opportunities and employers to find the right people.
        </p>

        {user ? (
          <div className="mt-10">
            <Link href="/dashboard" className="btn-primary">
              Open Dashboard →
            </Link>
          </div>
        ) : (
          <p className="mt-10 text-sm text-slate-500">
            Use <span className="text-slate-300">Login</span> or <span className="text-slate-300">Register</span> in the top navigation to get started.
          </p>
        )}

        <div className="mt-16 grid sm:grid-cols-2 gap-4 text-left">
          <div className="card">
            <div className="text-2xl">👤</div>
            <h2 className="font-semibold mt-3">For Seekers</h2>
            <p className="text-sm text-slate-400 mt-1">
              Build your profile, find jobs, save opportunities, apply and track your applications.
            </p>
          </div>
          <div className="card">
            <div className="text-2xl">🏢</div>
            <h2 className="font-semibold mt-3">For Employers</h2>
            <p className="text-sm text-slate-400 mt-1">
              Manage your company, post jobs, review applicants, schedule interviews and message seekers.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
