import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client.js";
import { Empty, ErrorNote, Loading, StatusPill } from "../components/States.jsx";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { formatDay, formatPaise } from "../utils/format.js";
import { reminderStatusLabel } from "../utils/reminders.js";

const PAGE_SIZE = 20;

export function RemindersPage() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const debouncedQ = useDebouncedValue(q, 300);

  const params = new URLSearchParams();
  if (debouncedQ) params.set("q", debouncedQ);
  params.set("page", String(page));
  params.set("limit", String(PAGE_SIZE));

  const loans = useQuery({
    queryKey: ["reminder-loans", params.toString()],
    queryFn: () => api(`/api/reminders/loans?${params.toString()}`),
  });

  useEffect(() => {
    setPage(1);
  }, [debouncedQ]);

  const items = loans.data?.items ?? [];
  const total = loans.data?.total ?? 0;
  const totalPages = loans.data?.pages ?? 1;

  return (
    <div>
      <div>
        <h1 className="font-serif text-3xl sm:text-4xl">Reminders</h1>
        <p className="mt-1 text-sm text-ink/60">Open a lent loan to see whether each due-date email was sent.</p>
      </div>

      <div className="mt-5">
        <input
          className="field"
          placeholder="Search person"
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />
      </div>

      <div className="mt-4">
        {loans.isLoading ? <Loading /> : null}
        {loans.isError ? <ErrorNote error={loans.error} onRetry={() => loans.refetch()} /> : null}
        {!loans.isLoading && items.length === 0 ? (
          <Empty
            title="No lent loans here"
            body="Loans you gave out will show here. Open one to track its reminder emails."
          />
        ) : null}

        {items.length > 0 ? (
          <ul className="grid gap-3">
            {items.map((row) => (
              <li key={row.loanId}>
                <Link to={`/reminders/${row.loanId}`} className="card block px-4 py-4 hover:border-forest/40">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-medium">{row.personName}</p>
                      <p className="text-sm text-ink/60">You lent {formatPaise(row.principal)}</p>
                      <p className="mt-1 text-sm text-ink/50">
                        {row.personEmail || "No email yet"}
                        {row.nextDueDate ? ` · next due ${formatDay(row.nextDueDate)}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <StatusPill status={row.lastEmailStatus} label={reminderStatusLabel(row.lastEmailStatus)} />
                      {row.failedCount ? (
                        <p className="text-xs text-rose">{row.failedCount} failed email{row.failedCount === 1 ? "" : "s"}</p>
                      ) : null}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}

        {total > PAGE_SIZE ? (
          <div className="mt-4 flex items-center justify-center gap-2 text-sm text-ink/60">
            <button className="btn-ghost px-3 py-1.5" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
              Previous
            </button>
            <span>{page} / {totalPages}</span>
            <button className="btn-ghost px-3 py-1.5" type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>
              Next
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
