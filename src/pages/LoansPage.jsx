import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client.js";
import { Empty, ErrorNote, Loading, StatusPill } from "../components/States.jsx";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { formatDay, formatPaise } from "../utils/format.js";

const PAGE_SIZE = 10;

function readView() {
  try {
    return localStorage.getItem("hisab-loans-view") === "table" ? "table" : "cards";
  } catch {
    return "cards";
  }
}

export function LoansPage() {
  const [filters, setFilters] = useState({ q: "", direction: "", status: "", personId: "", from: "", to: "" });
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

  const loans = useQuery({
    queryKey: ["loans", params.toString()],
    queryFn: () => api(`/api/loans?${params.toString()}`),
  });

  const activeFilterCount = ["direction", "status", "personId", "from", "to"].filter((key) => filters[key]).length;
  const totalPages = loans.data?.pages ?? 1;
  const total = loans.data?.total ?? 0;

  useEffect(() => {
    setPage(1);
  }, [debouncedQ, filters.direction, filters.status, filters.personId, filters.from, filters.to]);

  useEffect(() => {
    if (loans.data?.pages && page > loans.data.pages) setPage(loans.data.pages);
  }, [loans.data?.pages, page]);

  function set(key, value) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function changeView(next) {
    setView(next);
    try {
      localStorage.setItem("hisab-loans-view", next);
    } catch {
      // Private browsing can refuse storage.
    }
  }

  const items = loans.data?.items ?? [];

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl sm:text-4xl">Loans</h1>
          <p className="mt-1 text-sm text-ink/60">Money you gave out, and money you took.</p>
        </div>
        <Link className="btn-primary w-full sm:w-auto" to="/loans/new">New loan</Link>
      </div>

      <div className="mt-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <input
            className="field w-full min-w-0 sm:min-w-0 sm:flex-1 sm:basis-48"
            placeholder="Search person or notes"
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
            <select className="field" value={filters.direction} onChange={(event) => set("direction", event.target.value)}>
              <option value="">Any direction</option>
              <option value="LENT">I lent</option>
              <option value="BORROWED">I borrowed</option>
            </select>
            <select className="field" value={filters.status} onChange={(event) => set("status", event.target.value)}>
              <option value="">Any status</option>
              <option value="ACTIVE">Active</option>
              <option value="OVERDUE">Overdue</option>
              <option value="CLOSED">Closed</option>
            </select>
            <select className="field" value={filters.personId} onChange={(event) => set("personId", event.target.value)}>
              <option value="">Any person</option>
              {people.data?.items.map((person) => (
                <option key={person.id} value={person.id}>{person.name}</option>
              ))}
            </select>
            <label className="block text-xs text-ink/60">
              From
              <input className="field mt-1" type="date" value={filters.from} onChange={(event) => set("from", event.target.value)} />
            </label>
            <label className="block text-xs text-ink/60">
              To
              <input className="field mt-1" type="date" value={filters.to} onChange={(event) => set("to", event.target.value)} />
            </label>
          </div>
        ) : null}
      </div>

      <div className="mt-4">
        {loans.isLoading ? <Loading /> : null}
        {loans.isError ? <ErrorNote error={loans.error} onRetry={() => loans.refetch()} /> : null}
        {!loans.isLoading && items.length === 0 ? (
          <Empty title="No loans match" body="Try another filter, or record the first loan." action={<Link className="btn-primary" to="/loans/new">New loan</Link>} />
        ) : null}

        {items.length > 0 && view === "cards" ? (
          <div className="grid gap-3">
            {items.map((loan) => (
              <Link key={loan.id} to={`/loans/${loan.id}`} className="card block px-4 py-4 hover:border-forest/40">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-medium">{loan.person?.name || "Unknown"}</p>
                    <p className="text-sm text-ink/60">
                      {loan.direction === "LENT" ? "You lent" : "You borrowed"} · started {formatDay(loan.startDate)}
                    </p>
                  </div>
                  <StatusPill status={loan.status} />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <Figure label="Principal" value={formatPaise(loan.principal)} />
                  <Figure label="Outstanding" value={formatPaise(loan.summary?.totalOutstanding)} />
                  <Figure label="Paid" value={formatPaise(loan.summary?.totalPaid)} />
                  <Figure label="Next due" value={formatDay(loan.summary?.nextDueDate)} />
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
                  <th className="px-4 py-3 font-medium">Direction</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Principal</th>
                  <th className="px-4 py-3 font-medium">Outstanding</th>
                  <th className="px-4 py-3 font-medium">Paid</th>
                  <th className="px-4 py-3 font-medium">Next due</th>
                </tr>
              </thead>
              <tbody>
                {items.map((loan) => (
                  <tr key={loan.id} className="border-t border-line hover:bg-paper/70">
                    <td className="px-4 py-3">
                      <Link className="font-medium text-ink hover:text-forest" to={`/loans/${loan.id}`}>
                        {loan.person?.name || "Unknown"}
                      </Link>
                      <p className="mt-0.5 text-xs text-ink/50">Started {formatDay(loan.startDate)}</p>
                    </td>
                    <td className="px-4 py-3 text-ink/70">{loan.direction === "LENT" ? "Lent" : "Borrowed"}</td>
                    <td className="px-4 py-3"><StatusPill status={loan.status} /></td>
                    <td className="px-4 py-3 font-medium">{formatPaise(loan.principal)}</td>
                    <td className="px-4 py-3 font-medium">{formatPaise(loan.summary?.totalOutstanding)}</td>
                    <td className="px-4 py-3 font-medium">{formatPaise(loan.summary?.totalPaid)}</td>
                    <td className="px-4 py-3 text-ink/70">{formatDay(loan.summary?.nextDueDate)}</td>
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
              <button className="btn-ghost flex-1 px-3 py-1.5 sm:flex-none" type="button" disabled={page <= 1 || loans.isFetching} onClick={() => setPage((current) => current - 1)}>
                Previous
              </button>
              <span className="min-w-16 shrink-0 text-center text-ink/70">
                {page} / {totalPages}
              </span>
              <button className="btn-ghost flex-1 px-3 py-1.5 sm:flex-none" type="button" disabled={page >= totalPages || loans.isFetching} onClick={() => setPage((current) => current + 1)}>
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
