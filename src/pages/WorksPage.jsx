import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client.js";
import { Empty, ErrorNote, Loading, StatusPill } from "../components/States.jsx";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { formatDays, formatPaise } from "../utils/format.js";

const PAGE_SIZE = 10;

const PAY_LABEL = {
  DAILY: "Daily pay",
  END: "Settle at the end",
};

function readView() {
  try {
    return localStorage.getItem("hisab-work-view") === "table" ? "table" : "cards";
  } catch {
    return "cards";
  }
}

export function WorksPage() {
  const [filters, setFilters] = useState({ q: "", payStyle: "", status: "", personId: "" });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [view, setView] = useState(readView);
  const debouncedQ = useDebouncedValue(filters.q, 300);
  const people = useQuery({ queryKey: ["people", "all"], queryFn: () => api("/api/people?limit=100") });

  const queryFilters = { ...filters, q: debouncedQ };
  const params = new URLSearchParams();
  Object.entries(queryFilters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  params.set("page", String(page));
  params.set("limit", String(PAGE_SIZE));

  const jobs = useQuery({
    queryKey: ["jobs", params.toString()],
    queryFn: () => api(`/api/jobs?${params.toString()}`),
  });

  const activeFilterCount = ["payStyle", "status", "personId"].filter((key) => filters[key]).length;
  const totalPages = jobs.data?.pages ?? 1;
  const total = jobs.data?.total ?? 0;
  const items = jobs.data?.items ?? [];

  useEffect(() => {
    setPage(1);
  }, [debouncedQ, filters.payStyle, filters.status, filters.personId]);

  useEffect(() => {
    if (jobs.data?.pages && page > jobs.data.pages) setPage(jobs.data.pages);
  }, [jobs.data?.pages, page]);

  function set(key, value) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function changeView(next) {
    setView(next);
    try {
      localStorage.setItem("hisab-work-view", next);
    } catch {
      // Private browsing can refuse storage.
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl sm:text-4xl">Work</h1>
          <p className="mt-1 text-sm text-ink/60">Building jobs where you hire someone, and what you still owe them.</p>
        </div>
        <Link className="btn-primary w-full sm:w-auto" to="/work/new">New job</Link>
      </div>

      <div className="mt-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <input
            className="field w-full min-w-0 sm:min-w-0 sm:flex-1 sm:basis-48"
            placeholder="Search person, site, or work"
            value={filters.q}
            onChange={(event) => set("q", event.target.value)}
          />
          <div className="flex gap-2">
            <button
              className={`btn-ghost min-w-0 flex-1 gap-2 sm:flex-none ${filtersOpen || activeFilterCount ? "border-forest/40 bg-paper" : ""}`}
              type="button"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                <path d="M4 6h16M7 12h10M10 18h4" strokeLinecap="round" />
              </svg>
              Filters
              {activeFilterCount ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-forest px-1.5 text-[11px] font-medium text-card">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
            <div className="flex shrink-0 overflow-hidden rounded-full border border-line bg-card" role="group" aria-label="View mode">
              <button
                className={`inline-flex h-10 w-10 items-center justify-center transition ${view === "cards" ? "bg-forest text-card" : "text-ink/55 hover:bg-paper hover:text-ink"}`}
                type="button"
                aria-pressed={view === "cards"}
                title="Card view"
                onClick={() => changeView("cards")}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                  <rect x="4" y="4" width="7" height="7" rx="1.5" />
                  <rect x="13" y="4" width="7" height="7" rx="1.5" />
                  <rect x="4" y="13" width="7" height="7" rx="1.5" />
                  <rect x="13" y="13" width="7" height="7" rx="1.5" />
                </svg>
              </button>
              <button
                className={`inline-flex h-10 w-10 items-center justify-center transition ${view === "table" ? "bg-forest text-card" : "text-ink/55 hover:bg-paper hover:text-ink"}`}
                type="button"
                aria-pressed={view === "table"}
                title="Table view"
                onClick={() => changeView("table")}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {filtersOpen ? (
          <div className="card mt-3 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <select className="field" value={filters.payStyle} onChange={(event) => set("payStyle", event.target.value)}>
              <option value="">Any settlement</option>
              <option value="DAILY">Daily pay</option>
              <option value="END">Settle at the end</option>
            </select>
            <select className="field" value={filters.status} onChange={(event) => set("status", event.target.value)}>
              <option value="">Any status</option>
              <option value="OPEN">Open</option>
              <option value="SETTLED">Settled</option>
            </select>
            <select className="field" value={filters.personId} onChange={(event) => set("personId", event.target.value)}>
              <option value="">Any person</option>
              {people.data?.items.map((person) => (
                <option key={person.id} value={person.id}>{person.name}</option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <div className="mt-4">
        {jobs.isLoading ? <Loading /> : null}
        {jobs.isError ? <ErrorNote error={jobs.error} onRetry={() => jobs.refetch()} /> : null}
        {!jobs.isLoading && items.length === 0 ? (
          <Empty title="No jobs match" body="Try another filter, or record the first building job." action={<Link className="btn-primary" to="/work/new">New job</Link>} />
        ) : null}

        {items.length > 0 && view === "cards" ? (
          <div className="grid gap-3">
            {items.map((job) => (
              <Link key={job.id} to={`/work/${job.id}`} className="card block px-4 py-4 hover:border-forest/40">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-medium">{job.person?.name || "Unknown"}</p>
                    <p className="text-sm text-ink/60">
                      {job.site}
                      {job.trade ? ` · ${job.trade}` : ""}
                      {" · "}
                      {PAY_LABEL[job.payStyle]}
                    </p>
                  </div>
                  <StatusPill status={job.status} />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <Figure label="Days" value={formatDays(job.summary.dayUnits)} />
                  <Figure label="Bill" value={formatPaise(job.summary.bill)} />
                  <Figure label="Paid" value={formatPaise(job.summary.paid)} />
                  <Figure label="Still to pay" value={formatPaise(job.summary.outstanding)} />
                </div>
              </Link>
            ))}
          </div>
        ) : null}

        {items.length > 0 && view === "table" ? (
          <div className="card -mx-4 overflow-x-auto sm:mx-0">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-[0.12em] text-ink/45">
                <tr>
                  <th className="px-4 py-3 font-medium">Person</th>
                  <th className="px-4 py-3 font-medium">Site</th>
                  <th className="px-4 py-3 font-medium">Settlement</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Days</th>
                  <th className="px-4 py-3 font-medium">Bill</th>
                  <th className="px-4 py-3 font-medium">Paid</th>
                  <th className="px-4 py-3 font-medium">Still to pay</th>
                </tr>
              </thead>
              <tbody>
                {items.map((job) => (
                  <tr key={job.id} className="border-t border-line hover:bg-paper/70">
                    <td className="px-4 py-3">
                      <Link className="font-medium text-ink hover:text-forest" to={`/work/${job.id}`}>
                        {job.person?.name || "Unknown"}
                      </Link>
                      {job.trade ? <p className="mt-0.5 text-xs text-ink/50">{job.trade}</p> : null}
                    </td>
                    <td className="px-4 py-3 text-ink/70">{job.site}</td>
                    <td className="px-4 py-3 text-ink/70">{PAY_LABEL[job.payStyle]}</td>
                    <td className="px-4 py-3"><StatusPill status={job.status} /></td>
                    <td className="px-4 py-3 font-medium">{formatDays(job.summary.dayUnits)}</td>
                    <td className="px-4 py-3 font-medium">{formatPaise(job.summary.bill)}</td>
                    <td className="px-4 py-3 font-medium">{formatPaise(job.summary.paid)}</td>
                    <td className="px-4 py-3 font-medium">{formatPaise(job.summary.outstanding)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {total > PAGE_SIZE ? (
          <div className="mt-4 flex flex-col gap-3 text-sm text-ink/60 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <p className="text-center sm:text-left">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
            </p>
            <div className="flex items-center justify-center gap-2 sm:justify-end">
              <button className="btn-ghost flex-1 px-3 py-1.5 sm:flex-none" type="button" disabled={page <= 1 || jobs.isFetching} onClick={() => setPage((current) => current - 1)}>
                Previous
              </button>
              <span className="min-w-16 shrink-0 text-center text-ink/70">
                {page} / {totalPages}
              </span>
              <button className="btn-ghost flex-1 px-3 py-1.5 sm:flex-none" type="button" disabled={page >= totalPages || jobs.isFetching} onClick={() => setPage((current) => current + 1)}>
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Figure({ label, value }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.12em] text-ink/45">{label}</p>
      <p className="mt-1 font-medium">{value}</p>
    </div>
  );
}
