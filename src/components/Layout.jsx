import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client.js";

const links = [
  ["/", "Dashboard"],
  ["/loans", "Loans"],
  ["/reminders", "Reminders"],
  // Work section paused for now. Will see this feature in some time.
  // ["/work", "Work"],
  ["/people", "People"],
];

function readNavOpen() {
  try {
    return localStorage.getItem("hisab-nav") !== "collapsed";
  } catch {
    return true;
  }
}

export function Layout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const user = queryClient.getQueryData(["me"])?.user;
  const [open, setOpen] = useState(readNavOpen);

  function toggleNav() {
    setOpen((current) => {
      const next = !current;
      try {
        localStorage.setItem("hisab-nav", next ? "open" : "collapsed");
      } catch {
        // Private browsing can refuse storage. The button still works for this visit.
      }
      return next;
    });
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    queryClient.clear();
    navigate("/login");
  }

  return (
    <div className="min-h-screen md:flex md:h-screen md:overflow-hidden">
      <aside className={`flex w-full shrink-0 flex-col border-b border-line bg-card md:h-screen md:overflow-hidden md:border-b-0 md:border-r ${open ? "md:w-60" : "md:w-20"}`}>
        <div className={`flex flex-col gap-3 px-4 py-4 ${open ? "md:gap-4 md:px-5" : "md:items-center md:px-2"}`}>
          <div className={`flex items-center justify-between gap-3 ${open ? "" : "md:flex-col md:items-center md:gap-3"}`}>
            <div className={`min-w-0 ${open ? "" : "md:contents"}`}>
              {open ? (
                <div>
                  <p className="font-serif text-2xl leading-none sm:text-3xl">Hisab</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.16em] text-ink/50">Your book</p>
                </div>
              ) : (
                <>
                  <div className="md:hidden">
                    <p className="font-serif text-2xl leading-none">Hisab</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.16em] text-ink/50">Your book</p>
                  </div>
                  <p className="hidden font-serif text-2xl leading-none md:block">H</p>
                </>
              )}
            </div>
            <button
              className="btn-ghost shrink-0 px-3 py-1.5 text-xs md:hidden"
              type="button"
              onClick={logout}
            >
              Log out
            </button>
            <button
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink/55 transition hover:bg-paper hover:text-ink md:inline-flex"
              type="button"
              aria-expanded={open}
              aria-label={open ? "Collapse sidebar" : "Expand sidebar"}
              title={open ? "Collapse sidebar" : "Expand sidebar"}
              onClick={toggleNav}
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                <rect x="3.75" y="4.75" width="16.5" height="14.5" rx="2" />
                <path d="M9.25 5v14" />
              </svg>
            </button>
          </div>
          <nav className={`flex flex-wrap gap-1 md:flex md:flex-col ${open ? "md:mt-4" : "md:mt-2 md:items-center"}`}>
            {links.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                title={label}
                className={({ isActive }) =>
                  `rounded-full px-3 py-2 text-sm ${open ? "text-left" : "text-left md:w-10 md:px-0 md:text-center"} ${isActive ? "bg-forest text-card" : "text-ink/70 hover:bg-paper"}`
                }
              >
                <span className={open ? "" : "md:sr-only"}>{label}</span>
                <span className={open ? "hidden" : "hidden md:inline"} aria-hidden="true">{label.slice(0, 1)}</span>
              </NavLink>
            ))}
          </nav>
        </div>
        <div className={`mt-auto hidden md:block ${open ? "px-5 py-6" : "px-2 py-4"}`}>
          {open ? (
            <>
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="truncate text-xs text-ink/50">{user?.email}</p>
              <button className="btn-ghost mt-3" type="button" onClick={logout}>
                Log out
              </button>
            </>
          ) : (
            <button className="btn-ghost w-full px-2 text-xs" type="button" onClick={logout}>
              Log out
            </button>
          )}
        </div>
      </aside>
      <div className="min-w-0 flex-1 md:overflow-y-auto">
        <main className="w-full min-w-0 px-4 py-5 sm:px-6 sm:py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
