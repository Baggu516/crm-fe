import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client.js";
import { ErrorNote, Loading, StatusPill } from "../components/States.jsx";
import { formatDay, formatPaise } from "../utils/format.js";
import { reminderResultText, reminderStatusLabel } from "../utils/reminders.js";

export function ReminderLoanPage() {
  const { loanId } = useParams();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const track = useQuery({
    queryKey: ["reminder-track", loanId],
    queryFn: () => api(`/api/reminders/loans/${loanId}`),
  });

  const retry = useMutation({
    mutationFn: (id) => api(`/api/reminders/${id}/retry`, { method: "POST" }),
    onSuccess: () => {
      setError("");
      queryClient.invalidateQueries({ queryKey: ["reminder-track", loanId] });
      queryClient.invalidateQueries({ queryKey: ["reminder-loans"] });
      queryClient.invalidateQueries({ queryKey: ["loan", loanId] });
    },
    onError: (err) => setError(err.message),
  });

  if (track.isLoading) return <Loading />;
  if (track.isError) return <ErrorNote error={track.error} onRetry={() => track.refetch()} />;

  const { loan, rows, upcoming } = track.data;

  return (
    <div className="space-y-5">
      <Link className="text-sm text-forest hover:underline" to="/reminders">Back to reminders</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-ink/60">You lent this</p>
          <h1 className="font-serif text-3xl sm:text-4xl">{loan.personName}</h1>
          <p className="mt-1 text-sm text-ink/60">
            {formatPaise(loan.principal)} lent
            {loan.personEmail ? ` · ${loan.personEmail}` : " · no email yet"}
          </p>
        </div>
        <StatusPill status={loan.status} />
      </div>

      {error ? <p className="text-sm text-rose">{error}</p> : null}

      <section className="card px-4 py-4 text-sm">
        <h2 className="font-serif text-2xl">Upcoming emails</h2>
        {upcoming.length === 0 ? (
          <p className="mt-2 text-ink/60">No upcoming reminder emails on this loan.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {upcoming.map((row) => (
              <li key={`upcoming-${row.sequence}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{formatDay(row.dueDate)}</p>
                  <p className="text-ink/60">
                    {row.emailStatus === "WAITING"
                      ? `Due today. Reminder time ${loan.reminderTime || "09:00"} India time.`
                      : "This email has not gone out yet."}
                  </p>
                </div>
                <StatusPill status={row.emailStatus} label={reminderStatusLabel(row.emailStatus)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card overflow-auto p-4">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-2xl">Email tracking</h2>
          <Link className="text-sm text-forest hover:underline" to={`/loans/${loan.id}`}>Open loan</Link>
        </div>
        <p className="mb-3 text-sm text-ink/60">
          Each due date shows the installment and whether the reminder email was sent. Retry appears only after a failed email.
        </p>
        {rows.length === 0 ? <p className="text-sm text-ink/60">No installments left on this loan.</p> : null}
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.12em] text-ink/45">
            <tr>
              <th className="py-2 pr-3">Due</th>
              <th className="py-2 pr-3">Email</th>
              <th className="py-2 pr-3">Opening</th>
              <th className="py-2 pr-3">Principal</th>
              <th className="py-2 pr-3">Interest</th>
              <th className="py-2 pr-3">Paid</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.sequence} className="border-t border-line align-top">
                <td className="py-2 pr-3">{formatDay(row.dueDate)}</td>
                <td className="py-2 pr-3">
                  <StatusPill status={row.emailStatus} label={reminderStatusLabel(row.emailStatus)} />
                  <p className="mt-1 max-w-xs text-xs text-ink/55">
                    {reminderResultText({
                      status: row.emailStatus,
                      recipientEmail: row.recipientEmail,
                      sentAt: row.sentAt,
                      skipReason: row.skipReason,
                      reminderTime: loan.reminderTime,
                      canSend: false,
                      timeReached: row.emailStatus !== "UPCOMING",
                    })}
                  </p>
                </td>
                <td className="py-2 pr-3">{formatPaise(row.openingPrincipal)}</td>
                <td className="py-2 pr-3">{formatPaise(row.expectedPrincipal)}</td>
                <td className="py-2 pr-3">{formatPaise(row.expectedInterest)}</td>
                <td className="py-2 pr-3">{formatPaise(row.paidAmount)}</td>
                <td className="py-2 pr-3"><StatusPill status={row.installmentStatus} /></td>
                <td className="py-2 text-right">
                  {row.canRetry && row.emailId ? (
                    <button
                      className="btn-ghost px-3 py-1"
                      type="button"
                      disabled={retry.isPending}
                      onClick={() => retry.mutate(row.emailId)}
                    >
                      {retry.isPending && retry.variables === row.emailId ? "Sending…" : "Retry"}
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
