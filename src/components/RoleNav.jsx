"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const seekerLinks = [
  ["🏠", "Dashboard", "/jobs/dashboard"],
  ["👤", "My Profile", "/profile"],
  ["🔎", "Find Jobs", "/jobs"],
  ["❤️", "Saved Jobs", "/saved-jobs"],
  ["📄", "Applications", "/applications"],
  ["📅", "Scheduled Interviews", "/jobs/interviews"],
  ["💬", "Messages", "/messages"],
  ["🔔", "Notifications", "/notifications"],
];

const employerLinks = [
  ["🏠", "Dashboard", "/dashboard"],
  ["🏢", "Company Profile", "/company-profile"],
  ["➕", "Post Job", "/post-job"],
  ["💼", "My Jobs", "/my-jobs"],
  ["👥", "Applicants", "/applicants"],
  ["📅", "Interviews", "/interviews"],
  ["💬", "Messages", "/messages"],
  ["🔔", "Notifications", "/notifications"],
];

export default function RoleNav() {
  const pathname = usePathname();
  const [role, setRole] = useState(null);

  useEffect(() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "null");
      setRole(user?.role || null);
    } catch {
      setRole(null);
    }
  }, [pathname]);

  if (!role) return null;

  const links = role === "EMPLOYER" ? employerLinks : seekerLinks;

  const isActive = (href) => {
    // /jobs must be an exact match.
    // Otherwise /jobs/dashboard would also activate Find Jobs.
    if (href === "/jobs") {
      return pathname === "/jobs";
    }

    // Seeker dashboard must also be an exact match.
    if (href === "/jobs/dashboard") {
      return pathname === "/jobs/dashboard";
    }

    // Employer dashboard must remain exact.
    if (href === "/dashboard") {
      return pathname === "/dashboard";
    }

    // For other pages, allow their nested routes to remain active.
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 bg-slate-950/80 min-h-[calc(100vh-4rem)]">
      <div className="sticky top-16 p-4">
        <div className="px-3 py-2 mb-3 text-xs uppercase tracking-wider text-slate-500 font-semibold">
          {role === "EMPLOYER" ? "Employer" : "Job Seeker"}
        </div>

        <nav className="space-y-1">
          {links.map(([icon, label, href]) => {
            const active = isActive(href);

            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-sky-500/15 text-sky-300 border border-sky-500/20"
                    : "text-slate-400 hover:bg-slate-900 hover:text-white"
                }`}
              >
                <span>{icon}</span>
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}