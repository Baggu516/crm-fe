import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client.js";
import { ErrorNote, Loading, Modal, StatusPill } from "../components/States.jsx";
import { INTEREST_LABEL, MODE_LABEL, bpsLabel, formatDay, formatPaise, inputDay, paiseToInput, rupeesToPaise, todayInput, whatsappLink } from "../utils/format.js";
import { reminderResultText, reminderStatusLabel } from "../utils/reminders.js";

export function LoanDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [paying, setPaying] = useState(null);
  const [closing, setClosing] = useState(null);
  const [closeQuote, setCloseQuote] = useState(null);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState(null);
  const loanQuery = useQuery({
    queryKey: ["loan", id],
    queryFn: () => api(`/api/loans/${id}`),
    refetchInterval: (query) => {
      const status = query.state.data?.loan?.confirmationStatus;
      return status === "QUEUED" || status === "SENDING" ? 2000 : false;
    },
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["loan", id] });
    queryClient.invalidateQueries({ queryKey: ["loans"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["reminders"] });
  };

  const pay = useMutation({
    mutationFn: (body) => api(`/api/loans/${id}/payments`, { method: "POST", body }),
    onSuccess: () => {
      setPaying(null);
      setClosing(null);
      setCloseQuote(null);
      setError("");
      refresh();
    },
    onError: (err) => setError(err.message),
  });

  useEffect(() => {
    if (!closing?.date) return undefined;
    let cancelled = false;
    setCloseQuote(null);
    api(`/api/loans/${id}/payoff?date=${closing.date}`)
      .then((quote) => {
        if (!cancelled) setCloseQuote(quote);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [closing?.date, id]);

  const removePayment = useMutation({
    mutationFn: (paymentId) => api(`/api/loans/${id}/payments/${paymentId}`, { method: "DELETE" }),
    onSuccess: refresh,
    onError: (err) => setError(err.message),
  });

  const saveNotes = useMutation({
    mutationFn: (value) => api(`/api/loans/${id}`, { method: "PATCH", body: { notes: value } }),
    onSuccess: refresh,
    onError: (err) => setError(err.message),
  });

  const retryReminder = useMutation({
    mutationFn: (reminderId) => api(`/api/reminders/${reminderId}/retry`, { method: "POST" }),
    onSuccess: () => {
      setError("");
      refresh();
    },
    onError: (err) => setError(err.message),
  });

  const removeLoan = useMutation({
    mutationFn: () => api(`/api/loans/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      refresh();
      navigate("/loans");
    },
    onError: (err) => setError(err.message),
  });

  if (loanQuery.isLoading) return <Loading />;
  if (loanQuery.isError) return <ErrorNote error={loanQuery.error} onRetry={() => loanQuery.refetch()} />;

  const { loan, schedule, payments, reminderDeliveries = [] } = loanQuery.data;
  const summary = loan.summary;
  const noteValue = notes ?? loan.notes;
  const nextDue = schedule.find((row) => row.source !== "PREPAYMENT" && row.status !== "PAID" && rowRemainder(row) > 0);

  function submitPayment(event) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const amount = rupeesToPaise(form.get("amount"));
    if (amount == null) {
      setError("Enter the amount in rupees, with at most two decimals.");
      return;
    }
    pay.mutate({ date: form.get("date"), amount, mode: form.get("mode"), note: form.get("note") });
  }

  return (
    <div className="space-y-5">
      <Link className="text-sm text-forest hover:underline" to="/loans">Back to loans</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-ink/60">{loan.direction === "LENT" ? "You lent this" : "You borrowed this"}</p>
          <h1 className="font-serif text-4xl">{loan.person?.name}</h1>
          <p className="mt-1 text-sm text-ink/60">
            {INTEREST_LABEL[loan.interestType]}
            {loan.interestType === "NONE" ? "" : ` · ${bpsLabel(loan.interestRateBps, loan.rateUnit)}`}
            {loan.compoundingFrequency ? ` · compounds ${loan.compoundingFrequency.toLowerCase().replace("_", " ")}` : ""}
            {" · "}
            {MODE_LABEL[loan.repaymentMode]}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={loan.status} />
          <Link className="btn-ghost" to={`/loans/${id}/edit`}>Edit details</Link>
          {loan.status !== "CLOSED" ? (
            <>
              <button
                className="btn-ghost"
                type="button"
                onClick={() => {
                  setError("");
                  setPaying({ title: loan.direction === "LENT" ? "Money received" : "Money you paid", date: todayInput(), amount: "", note: "" });
                }}
              >
                Record payment
              </button>
              <button
                className="btn-primary"
                type="button"
                onClick={() => {
                  setError("");
                  setCloseQuote(null);
                  setClosing({ date: todayInput(), mode: "UPI", note: "Paid in full and closed" });
                }}
              >
                Pay everything and close
              </button>
            </>
          ) : null}
        </div>
      </div>

      {error ? <p className="text-sm text-rose">{error}</p> : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Summary label="Principal" value={formatPaise(loan.principal)} />
        <Summary label="Interest accrued" value={formatPaise(summary.accruedInterest)} />
        <Summary label="Paid" value={formatPaise(summary.totalPaid)} />
        <Summary label="Outstanding" value={formatPaise(summary.totalOutstanding)} detail={`${formatPaise(summary.outstandingPrincipal)} principal · ${formatPaise(summary.unpaidInterest)} interest`} />
      </section>

      {loan.direction === "LENT" ? (
        <section className="card px-4 py-4 text-sm">
          <h2 className="font-serif text-2xl">Due-date reminders</h2>
          {loan.remindersEnabled ? (
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Status</dt>
                <dd className="mt-1">On · email reminder</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Sent to</dt>
                <dd className="mt-1">{loan.person?.email || "No email yet"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Days</dt>
                <dd className="mt-1">
                  {formatDay(loan.reminderStartDate)} to {formatDay(loan.reminderEndDate)}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Time</dt>
                <dd className="mt-1">{loan.reminderTime} India time</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-ink/60">Off. Edit the loan if you want an email reminder on unpaid due dates.</p>
          )}
          <p className="mt-3 text-sm text-ink/60">WhatsApp reminders will come later. For now, due-date reminders go by email.</p>
          {loan.remindersEnabled ? (
            <div className="mt-4 border-t border-line pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-medium">Did the reminder email go out?</h3>
                <Link className="text-forest hover:underline" to="/reminders">See all reminders</Link>
              </div>
              {reminderDeliveries.length === 0 ? (
                <p className="mt-2 text-ink/60">
                  No result yet. After the reminder time, this list will say whether the email was sent, failed, or not needed that day.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {reminderDeliveries.map((row) => (
                    <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium">{formatDay(row.dueDate)}</p>
                        <p className="text-ink/60">{reminderResultText(row)}</p>
                        {row.canRetry ? (
                          <button
                            className="btn-ghost mt-2"
                            type="button"
                            disabled={retryReminder.isPending}
                            onClick={() => retryReminder.mutate(row.id)}
                          >
                            {retryReminder.isPending ? "Sending…" : "Try again"}
                          </button>
                        ) : null}
                      </div>
                      <StatusPill status={row.status} label={reminderStatusLabel(row.status)} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="card overflow-auto p-4">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-2xl">Schedule</h2>
          {summary.nextDueDate ? <p className="text-sm text-ink/60">Next due {formatDay(summary.nextDueDate)}</p> : null}
        </div>
        <p className="mb-3 text-sm text-ink/60">
          Mark paid records whatever is still left on the next due, on that due date. Earlier dues are cleared first. Interest is taken before principal.
        </p>
        {schedule.length === 0 ? <p className="text-sm text-ink/60">No installments left on this loan.</p> : null}
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.12em] text-ink/45">
            <tr>
              <th className="py-2 pr-3">Due</th>
              <th className="py-2 pr-3">Opening</th>
              <th className="py-2 pr-3">Principal</th>
              <th className="py-2 pr-3">Interest</th>
              <th className="py-2 pr-3">Paid</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {schedule.map((row) => (
              <tr key={`${row.sequence}-${row.source}`} className="border-t border-line">
                <td className="py-2 pr-3">
                  {formatDay(row.dueDate)}
                  {row.source === "PREPAYMENT" ? <span className="ml-2 text-xs text-ink/50">Prepayment</span> : null}
                </td>
                <td className="py-2 pr-3">{formatPaise(row.openingPrincipal)}</td>
                <td className="py-2 pr-3">{formatPaise(row.expectedPrincipal)}</td>
                <td className="py-2 pr-3">{formatPaise(row.expectedInterest)}</td>
                <td className="py-2 pr-3">{formatPaise(row.paidPrincipal + row.paidInterest)}</td>
                <td className="py-2 pr-3"><StatusPill status={row.status} /></td>
                <td className="py-2 text-right">
                  {nextDue && row.sequence === nextDue.sequence && row.source === nextDue.source ? (
                    <button
                      className="btn-ghost px-3 py-1"
                      type="button"
                      onClick={() => {
                        setError("");
                        setPaying({
                          title: `Mark ${formatDay(row.dueDate)} paid`,
                          date: inputDay(row.dueDate),
                          amount: paiseToInput(rowRemainder(row)),
                          note: "",
                        });
                      }}
                    >
                      Mark paid
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card p-4">
        <h2 className="font-serif text-2xl">Payments</h2>
        {payments.length === 0 ? <p className="mt-3 text-sm text-ink/60">No payments yet. For a loan you gave, these are amounts you received. For a loan you took, these are amounts you paid.</p> : null}
        <ul className="mt-3 divide-y divide-line">
          {[...payments].reverse().map((payment) => (
            <li key={payment.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-medium">{formatPaise(payment.amount)} · {payment.mode}</p>
                <p className="text-ink/60">
                  {formatDay(payment.date)} · {formatPaise(payment.principalPart)} principal · {formatPaise(payment.interestPart)} interest
                </p>
                {payment.note ? <p className="text-ink/70">{payment.note}</p> : null}
              </div>
              <button
                className="btn-danger"
                type="button"
                onClick={() => {
                  if (window.confirm("Delete this payment? The balance and schedule will be recalculated.")) {
                    removePayment.mutate(payment.id);
                  }
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card p-4">
        <h2 className="font-serif text-2xl">Notes</h2>
        <textarea className="field mt-3 min-h-24" value={noteValue} onChange={(event) => setNotes(event.target.value)} />
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-ghost" type="button" disabled={saveNotes.isPending} onClick={() => saveNotes.mutate(noteValue)}>
            {saveNotes.isPending ? "Saving…" : "Save notes"}
          </button>
          {payments.length === 0 ? (
            <button
              className="btn-danger"
              type="button"
              onClick={() => {
                if (window.confirm("Delete this loan?")) removeLoan.mutate();
              }}
            >
              Delete loan
            </button>
          ) : null}
        </div>
        {loan.confirmationMessage ? (
          <div className="mt-4">
            <p className="text-xs uppercase tracking-[0.12em] text-ink/45">Note to the other person</p>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-6 text-ink/80">{loan.confirmationMessage}</pre>
            {whatsappLink(loan.person?.phone, loan.confirmationMessage) ? (
              <a
                className={`btn mt-3 ${location.state?.askWhatsApp ? "btn-primary" : "btn-ghost"}`}
                href={whatsappLink(loan.person?.phone, loan.confirmationMessage)}
                target="_blank"
                rel="noreferrer"
              >
                {location.state?.askWhatsApp ? "Open WhatsApp and send this note" : "Open WhatsApp with this note"}
              </a>
            ) : (
              <p className="mt-2 text-sm text-ink/60">Add a phone number on People if you want to send this note on WhatsApp.</p>
            )}
            {loan.confirmationStatus === "QUEUED" || loan.confirmationStatus === "SENDING" ? (
              <p className="mt-2 text-sm text-ink/60">Email is on its way to {loan.person?.email || "the other person"}.</p>
            ) : null}
            {loan.confirmationStatus === "SENT" ? (
              <p className="mt-2 text-sm text-forest">Sent to {loan.person?.email || "the other person"}.</p>
            ) : null}
            {loan.confirmationStatus === "SKIPPED" ? (
              <p className="mt-2 text-sm text-ink/60">
                {loan.confirmationSkipReason === "missing_email"
                  ? "Not emailed: this person has no email."
                  : loan.confirmationSkipReason === "email_not_configured" || loan.confirmationSkipReason === "sns_not_configured"
                    ? "Not emailed: outgoing mail is not configured yet."
                    : loan.confirmationSkipReason === "not_requested"
                      ? "Not emailed: sending was turned off."
                      : "Not emailed."}
              </p>
            ) : null}
            {loan.confirmationStatus === "FAILED" ? (
              <p className="mt-2 text-sm text-rose">Email failed: {loan.confirmationSkipReason || "send failed"}</p>
            ) : null}
          </div>
        ) : null}
      </section>

      {closing ? (
        <Modal
          title={loan.direction === "LENT" ? "They want to pay everything and close" : "Pay everything and close"}
          onClose={() => {
            setClosing(null);
            setCloseQuote(null);
          }}
        >
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!closeQuote) return;
              setError("");
              pay.mutate({
                date: closing.date,
                amount: closeQuote.totalOutstanding,
                mode: closing.mode,
                note: closing.note,
              });
            }}
          >
            <p className="text-sm leading-6 text-ink/70">
              This records the full amount still owed on that day. Interest due is taken first, then the principal. Future months are dropped and the loan is closed.
            </p>
            <label className="block">
              <span className="label">Close date</span>
              <input
                className="field"
                type="date"
                required
                value={closing.date}
                onChange={(event) => setClosing((current) => ({ ...current, date: event.target.value }))}
              />
            </label>
            {closeQuote ? (
              <dl className="grid gap-2 rounded-xl border border-line bg-paper px-3 py-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink/60">Principal still owed</dt>
                  <dd className="font-medium">{formatPaise(closeQuote.outstandingPrincipal)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink/60">Interest due by this date</dt>
                  <dd className="font-medium">{formatPaise(closeQuote.unpaidInterest)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-line pt-2">
                  <dt className="font-medium">Total to close</dt>
                  <dd className="font-medium">{formatPaise(closeQuote.totalOutstanding)}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-ink/60">Working out the amount for this date…</p>
            )}
            <label className="block">
              <span className="label">Mode</span>
              <select
                className="field"
                value={closing.mode}
                onChange={(event) => setClosing((current) => ({ ...current, mode: event.target.value }))}
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="BANK">Bank</option>
              </select>
            </label>
            <label className="block">
              <span className="label">Note</span>
              <input
                className="field"
                value={closing.note}
                onChange={(event) => setClosing((current) => ({ ...current, note: event.target.value }))}
              />
            </label>
            {error ? <p className="text-sm text-rose">{error}</p> : null}
            <button className="btn-primary" disabled={pay.isPending || !closeQuote} type="submit">
              {pay.isPending ? "Saving…" : "Record full payment and close"}
            </button>
          </form>
        </Modal>
      ) : null}

      {paying ? (
        <Modal title={paying.title} onClose={() => setPaying(null)}>
          <form className="space-y-4" onSubmit={submitPayment}>
            <label className="block">
              <span className="label">Date</span>
              <input className="field" type="date" name="date" required defaultValue={paying.date} />
            </label>
            <label className="block">
              <span className="label">Amount (rupees)</span>
              <input className="field" name="amount" inputMode="decimal" required placeholder="1000" defaultValue={paying.amount} />
              <span className="hint">
                {paying.amount
                  ? "This is what is still left on that due. Keep this date so this installment is the one marked paid. Interest is cleared first."
                  : "Interest due is cleared first. Anything left reduces the principal."}
              </span>
            </label>
            <label className="block">
              <span className="label">Mode</span>
              <select className="field" name="mode" defaultValue="UPI">
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="BANK">Bank</option>
              </select>
            </label>
            <label className="block">
              <span className="label">Note</span>
              <input className="field" name="note" defaultValue={paying.note} />
            </label>
            {error ? <p className="text-sm text-rose">{error}</p> : null}
            <button className="btn-primary" disabled={pay.isPending} type="submit">
              {pay.isPending ? "Saving…" : paying.amount ? "Mark paid" : "Save payment"}
            </button>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}

function rowRemainder(row) {
  return Math.max(0, row.expectedPrincipal - row.paidPrincipal) + Math.max(0, row.expectedInterest - row.paidInterest);
}

function Summary({ label, value, detail }) {
  return (
    <article className="card p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-ink/45">{label}</p>
      <p className="mt-2 font-serif text-3xl">{value}</p>
      {detail ? <p className="mt-1 text-xs text-ink/55">{detail}</p> : null}
    </article>
  );
}
