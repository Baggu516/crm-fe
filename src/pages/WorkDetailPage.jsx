import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client.js";
import { ErrorNote, Loading, Modal, StatusPill } from "../components/States.jsx";
import { formatDay, formatDays, formatPaise, todayInput } from "../utils/format.js";

const PAY_LABEL = {
  DAILY: "Daily pay",
  END: "Settle at the end",
};

export function WorkDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [portion, setPortion] = useState("FULL");
  const [acting, setActing] = useState(null);
  const [daysOpen, setDaysOpen] = useState(true);
  const jobQuery = useQuery({
    queryKey: ["job", id],
    queryFn: () => api(`/api/jobs/${id}`),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["job", id] });
    queryClient.invalidateQueries({ queryKey: ["jobs"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const addDay = useMutation({
    mutationFn: (body) => api(`/api/jobs/${id}/days`, { method: "POST", body }),
    onSuccess: () => {
      setError("");
      refresh();
    },
    onError: (err) => setError(err.message),
  });

  const removeDay = useMutation({
    mutationFn: (dayId) => api(`/api/jobs/${id}/days/${dayId}`, { method: "DELETE" }),
    onSuccess: () => {
      setError("");
      refresh();
    },
    onError: (err) => setError(err.message),
  });

  const payDay = useMutation({
    mutationFn: (dayId) => api(`/api/jobs/${id}/days/${dayId}/pay`, { method: "POST", body: { date: todayInput() } }),
    onSuccess: () => {
      setError("");
      refresh();
    },
    onError: (err) => setError(err.message),
  });

  const unpayDay = useMutation({
    mutationFn: (dayId) => api(`/api/jobs/${id}/days/${dayId}/unpay`, { method: "POST" }),
    onSuccess: () => {
      setError("");
      refresh();
    },
    onError: (err) => setError(err.message),
  });

  const runAction = useMutation({
    mutationFn: ({ path, body }) => api(path, { method: "POST", body }),
    onSuccess: () => {
      setActing(null);
      setError("");
      refresh();
    },
    onError: (err) => setError(err.message),
  });

  const removeJob = useMutation({
    mutationFn: () => api(`/api/jobs/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      refresh();
      navigate("/work");
    },
    onError: (err) => setError(err.message),
  });

  if (jobQuery.isLoading) return <Loading />;
  if (jobQuery.isError) return <ErrorNote error={jobQuery.error} onRetry={() => jobQuery.refetch()} />;

  const { job, days } = jobQuery.data;
  const summary = job.summary;
  const open = job.status === "OPEN";
  const daily = job.payStyle === "DAILY";
  const showWage = job.dailyRate > 0;
  const canDelete = !days.some((day) => day.paidOn) && open;

  function submitDay(event) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    addDay.mutate({ date: form.get("date"), portion, note: form.get("note") });
    event.currentTarget.reset();
    setPortion("FULL");
  }

  function submitAction(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    runAction.mutate({ path: acting.path, body: { date: form.get("date") } });
  }

  return (
    <div className="space-y-5">
      <Link className="text-sm text-forest hover:underline" to="/work">Back to work</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-ink/60">You hired {job.person?.name}</p>
          <h1 className="font-serif text-4xl">{job.site}</h1>
          <p className="mt-1 text-sm text-ink/60">
            {job.trade ? `${job.trade} · ` : ""}
            {PAY_LABEL[job.payStyle]}
            {showWage ? ` · ${formatPaise(job.dailyRate)} a day` : ""}
            {job.agreedTotal ? ` · agreed ${formatPaise(job.agreedTotal)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={job.status} />
          <Link className="btn-ghost" to={`/work/${id}/edit`}>Edit details</Link>
          {open && daily && summary.outstanding > 0 ? (
            <button className="btn-primary" type="button" onClick={() => { setError(""); setActing({ title: "Pay open days", path: `/api/jobs/${id}/pay-open`, hint: "Every open day is marked paid on this date." }); }}>
              Pay open days
            </button>
          ) : null}
          {open && !daily && summary.bill > 0 ? (
            <button className="btn-primary" type="button" onClick={() => { setError(""); setActing({ title: `Settle ${formatPaise(summary.bill)}`, path: `/api/jobs/${id}/settle`, hint: "This pays the whole job and closes it." }); }}>
              Settle in full
            </button>
          ) : null}
          {open && daily && summary.outstanding === 0 && days.length > 0 ? (
            <button className="btn-primary" type="button" onClick={() => { setError(""); setActing({ title: "Finish job", path: `/api/jobs/${id}/finish`, hint: "The days are paid. This closes the job." }); }}>
              Finish job
            </button>
          ) : null}
          {!open ? (
            <button
              className="btn-ghost"
              type="button"
              onClick={() => {
                if (window.confirm(daily ? "Reopen this job? Paid days stay paid." : "Undo the settlement and reopen this job?")) {
                  setError("");
                  runAction.mutate({ path: `/api/jobs/${id}/reopen` });
                }
              }}
            >
              Reopen
            </button>
          ) : null}
        </div>
      </div>

      {error ? <p className="text-sm text-rose">{error}</p> : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Summary label="Days" value={formatDays(summary.dayUnits)} />
        <Summary label={job.agreedTotal ? "Agreed" : "Bill"} value={formatPaise(summary.bill)} detail={job.agreedTotal && summary.dayCount > 0 && summary.earned !== summary.bill ? `Days add up to ${formatPaise(summary.earned)}` : ""} />
        <Summary label="Paid" value={formatPaise(summary.paid)} detail={job.settledOn ? formatDay(job.settledOn) : ""} />
        <Summary label="Still to pay" value={formatPaise(summary.outstanding)} />
      </section>

      {open ? (
        <form className="card grid gap-3 p-4 sm:grid-cols-[160px_1fr_1fr_auto] sm:items-end" onSubmit={submitDay}>
          <label className="block">
            <span className="label">Date</span>
            <input className="field" type="date" name="date" required defaultValue={todayInput()} />
          </label>
          <div>
            <span className="label">Day</span>
            <div className="grid grid-cols-2 gap-2">
              {[
                ["FULL", "Full"],
                ["HALF", "Half"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`rounded-xl border px-3 py-2 text-sm ${portion === value ? "border-forest bg-forest text-card" : "border-line bg-card"}`}
                  onClick={() => setPortion(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="label">Note</span>
            <input className="field" name="note" placeholder="Optional" />
          </label>
          <button className="btn-primary" type="submit" disabled={addDay.isPending}>
            {addDay.isPending ? "Adding…" : "Add day"}
          </button>
        </form>
      ) : null}

      <section className="card overflow-auto p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">Days</h2>
          {days.length > 0 ? (
            <button
              className="btn-ghost"
              type="button"
              aria-expanded={daysOpen}
              onClick={() => setDaysOpen((current) => !current)}
            >
              {daysOpen ? "Collapse" : "Expand"}
            </button>
          ) : null}
        </div>
        {daysOpen && open && !daily ? (
          <p className="mt-2 text-sm text-ink/60">
            {job.agreedTotal
              ? "These days are the record of who worked. You pay the agreed amount once, at the end."
              : "Nothing is paid until you settle. The bill is the wages of these days."}
          </p>
        ) : null}
        {days.length === 0 ? <p className="mt-3 text-sm text-ink/60">No days yet.</p> : null}
        {!daysOpen && days.length > 0 ? (
          <p className="mt-3 text-sm text-ink/60">
            {formatDays(summary.dayUnits)} · {formatPaise(summary.outstanding)} still to pay
          </p>
        ) : null}
        {daysOpen ? (
        <table className="mt-3 w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.12em] text-ink/45">
            <tr>
              <th className="py-2 pr-3">Date</th>
              <th className="py-2 pr-3">Day</th>
              {showWage ? <th className="py-2 pr-3">Wage</th> : null}
              <th className="py-2 pr-3">Paid</th>
              <th className="py-2 pr-3">Note</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.id} className="border-t border-line">
                <td className="py-2 pr-3">{formatDay(day.date)}</td>
                <td className="py-2 pr-3">{day.portion === "HALF" ? "Half" : "Full"}</td>
                {showWage ? <td className="py-2 pr-3">{formatPaise(day.amount)}</td> : null}
                <td className="py-2 pr-3">{day.paidOn ? formatDay(day.paidOn) : "Open"}</td>
                <td className="py-2 pr-3 text-ink/70">{day.note}</td>
                <td className="py-2 text-right">
                  {open && daily && !day.paidOn ? (
                    <button className="btn-ghost px-3 py-1" type="button" onClick={() => payDay.mutate(day.id)}>Paid</button>
                  ) : null}
                  {open && daily && day.paidOn ? (
                    <button className="btn-ghost px-3 py-1" type="button" onClick={() => unpayDay.mutate(day.id)}>Undo</button>
                  ) : null}
                  {open && !day.paidOn ? (
                    <button
                      className="btn-danger ml-2 px-3 py-1"
                      type="button"
                      onClick={() => {
                        if (window.confirm("Remove this day?")) removeDay.mutate(day.id);
                      }}
                    >
                      Remove
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        ) : null}
      </section>

      <section className="card p-4">
        <h2 className="font-serif text-2xl">Notes</h2>
        <p className="mt-3 text-sm text-ink/70">{job.notes || "No notes."}</p>
        {canDelete ? (
          <button
            className="btn-danger mt-4"
            type="button"
            onClick={() => {
              if (window.confirm("Delete this job?")) removeJob.mutate();
            }}
          >
            Delete job
          </button>
        ) : null}
      </section>

      {acting ? (
        <Modal title={acting.title} onClose={() => setActing(null)}>
          <form className="space-y-4" onSubmit={submitAction}>
            <label className="block">
              <span className="label">Date</span>
              <input className="field" type="date" name="date" required defaultValue={todayInput()} />
              <span className="hint">{acting.hint}</span>
            </label>
            {error ? <p className="text-sm text-rose">{error}</p> : null}
            <button className="btn-primary" type="submit" disabled={runAction.isPending}>
              {runAction.isPending ? "Saving…" : "Save"}
            </button>
          </form>
        </Modal>
      ) : null}
    </div>
  );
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
