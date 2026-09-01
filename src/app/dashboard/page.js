"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import PageShell from "@/components/PageShell";
import { apiFetch, getStoredUser, money, shortDate } from "@/lib/client";

const seekerCards = [
  ["👤", "My Profile", "Personal details, skills and CV", "/profile"],
  ["🔎", "Find Jobs", "Search current openings", "/jobs"],
  ["❤️", "Saved Jobs", "Your shortlisted jobs", "/saved-jobs"],
  ["📄", "Applications", "Track every application", "/applications"],
  ["💬", "Messages", "Talk to employers", "/messages"],
  ["🔔", "Notifications", "Application and message updates", "/notifications"],
];

const employerCards = [
  ["🏢", "Company Profile", "Manage company information", "/company-profile"],
  ["➕", "Post Job", "Create a new opening", "/post-job"],
  ["💼", "My Jobs", "Manage your openings", "/my-jobs"],
  ["👥", "Applicants", "Review candidates", "/applicants"],
  ["📅", "Interviews", "Plan your interviews", "/interviews"],
  ["💬", "Messages", "Talk to candidates", "/messages"],
  ["🔔", "Notifications", "Hiring updates", "/notifications"],
];

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [data, setData] = useState([]);
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const u = getStoredUser();
    const t = localStorage.getItem("token");

    if (!u || !t) {
      router.replace("/auth/login");
      return;
    }

    // Keep localStorage user in sync so RoleNav can detect the user's role.
    localStorage.setItem("user", JSON.stringify(u));

    setUser(u);

    Promise.all([
      u.role === "EMPLOYER"
        ? apiFetch("/api/dashboard")
        : apiFetch("/api/applications"),
      apiFetch("/api/notifications"),
    ])
      .then(([d, n]) => {
        setData(d || []);
        setNotifs(n || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [router]);

  const employer = user?.role === "EMPLOYER";
  const cards = employer ? employerCards : seekerCards;

  const stats = useMemo(
    () =>
      employer
        ? [
            ["Active Jobs", data.length],
            [
              "Applicants",
              data.reduce(
                (n, j) => n + (j.applications?.length || 0),
                0
              ),
            ],
            [
              "Approved",
              data.reduce(
                (n, j) =>
                  n +
                  (j.applications?.filter(
                    (a) => a.status === "APPROVED"
                  ).length || 0),
                0
              ),
            ],
          ]
        : [
            ["Applications", data.length],
            [
              "Approved",
              data.filter((a) => a.status === "APPROVED").length,
            ],
            [
              "Pending",
              data.filter((a) => a.status === "PENDING").length,
            ],
          ],
    [data, employer]
  );

  if (!user) {
    return <div className="min-h-screen bg-slate-950" />;
  }

  return (
    <PageShell
      title={`Welcome, ${user.name || "there"} 👋`}
      description={
        employer
          ? "Manage your hiring workflow from one place."
          : "Find opportunities, manage your profile, and track your applications."
      }
    >
      <div className="grid sm:grid-cols-3 gap-4 mb-8">
        {stats.map(([l, v]) => (
          <div key={l} className="card">
            <div className="text-sm text-slate-400">{l}</div>
            <div className="text-3xl font-bold mt-2">
              {loading ? "—" : v}
            </div>
          </div>
        ))}
      </div>

      <h2 className="text-xl font-semibold mb-4">Quick access</h2>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map(([icon, title, text, href]) => (
          <Link
            key={href}
            href={href}
            className="card hover:border-sky-500/40"
          >
            <div className="text-2xl">{icon}</div>
            <h3 className="font-semibold mt-4">{title}</h3>
            <p className="text-sm text-slate-400 mt-1">{text}</p>
          </Link>
        ))}
      </div>

      {!employer && (
        <div className="mt-8 grid lg:grid-cols-2 gap-6">
          <section className="card">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">
                Recent applications
              </h2>

              <Link
                href="/applications"
                className="text-sm text-sky-400"
              >
                View all
              </Link>
            </div>

            {!data.length ? (
              <p className="text-sm text-slate-500">
                No applications yet.{" "}
                <Link href="/jobs" className="text-sky-400">
                  Find a job →
                </Link>
              </p>
            ) : (
              <div className="space-y-3">
                {data.slice(0, 5).map((a) => (
                  <div
                    key={a.id}
                    className="flex justify-between gap-3 border-b border-slate-800 pb-3 last:border-0"
                  >
                    <div>
                      <div className="font-medium">
                        {a.job.title}
                      </div>

                      <div className="text-sm text-slate-500">
                        {a.job.company} · {shortDate(a.createdAt)}
                      </div>
                    </div>

                    <span
                      className={`status ${a.status.toLowerCase()}`}
                    >
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">
                Latest notifications
              </h2>

              <Link
                href="/notifications"
                className="text-sm text-sky-400"
              >
                View all
              </Link>
            </div>

            {!notifs.length ? (
              <p className="text-sm text-slate-500">
                No new updates.
              </p>
            ) : (
              <div className="space-y-3">
                {notifs.slice(0, 5).map((n) => (
                  <div
                    key={n.id}
                    className="border-b border-slate-800 pb-3 last:border-0"
                  >
                    <div className="font-medium text-sm">
                      {n.title}
                    </div>

                    <div className="text-xs text-slate-500 mt-1">
                      {n.message}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {employer && data.length > 0 && (
        <div className="mt-8 card">
          <h2 className="text-xl font-semibold mb-4">
            Your latest jobs
          </h2>

          <div className="space-y-3">
            {data.slice(0, 5).map((job) => (
              <div
                key={job.id}
                className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3 last:border-0"
              >
                <div>
                  <div className="font-medium">{job.title}</div>

                  <div className="text-sm text-slate-500">
                    {job.location} · {money(job.salary)}
                  </div>
                </div>

                <Link
                  href="/my-jobs"
                  className="text-sky-400 text-sm"
                >
                  Manage
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </PageShell>
  );
}