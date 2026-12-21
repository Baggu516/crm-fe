import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client.js";
import { ErrorNote, Loading } from "../components/States.jsx";
import { paiseToInput, rupeesToPaise } from "../utils/format.js";

const empty = {
  personId: "",
  site: "",
  trade: "",
  payStyle: "DAILY",
  rate: "",
  agreed: "",
  notes: "",
};

const PAY_STYLE_OPTIONS = [
  {
    value: "DAILY",
    title: "Daily pay",
    body: "You hand over the wage when the day is done. Open days are what you still owe.",
  },
  {
    value: "END",
    title: "Settle at the end",
    body: "You log the days, then pay the whole job once at the end.",
  },
];

function moneyError(form) {
  if (!form.personId) return "Choose the person you hired.";
  if (!form.site.trim()) return "Name the building or the place.";
  if (form.payStyle === "DAILY") {
    const rate = rupeesToPaise(form.rate);
    if (rate == null || rate < 1) return "Enter the daily rate in rupees, with at most two decimals.";
    return "";
  }
  const rate = form.rate.trim() === "" ? 0 : rupeesToPaise(form.rate);
  const agreed = form.agreed.trim() === "" ? null : rupeesToPaise(form.agreed);
  if (rate == null) return "Enter the daily rate in rupees, or leave it empty.";
  if (form.agreed.trim() !== "" && (agreed == null || agreed < 1)) return "Enter the agreed amount in rupees, with at most two decimals.";
  if (rate < 1 && !agreed) return "Enter a daily rate, an agreed amount for the whole job, or both.";
  return "";
}

function payloadFrom(form, { money } = { money: true }) {
  const body = {
    personId: form.personId,
    site: form.site.trim(),
    trade: form.trade.trim(),
    notes: form.notes.trim(),
  };
  if (!money) return body;
  body.payStyle = form.payStyle;
  body.dailyRate = form.payStyle === "END" && form.rate.trim() === "" ? 0 : rupeesToPaise(form.rate);
  body.agreedTotal = form.payStyle === "DAILY" || form.agreed.trim() === "" ? null : rupeesToPaise(form.agreed);
  return body;
}

export function WorkFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [hydratedFor, setHydratedFor] = useState("");
  const [pickingPayStyle, setPickingPayStyle] = useState(!editing);
  const people = useQuery({ queryKey: ["people", "all"], queryFn: () => api("/api/people?limit=100") });
  const existing = useQuery({
    queryKey: ["job", id],
    queryFn: () => api(`/api/jobs/${id}`),
    enabled: editing,
  });

  useEffect(() => {
    if (!editing || !existing.data || hydratedFor === id) return;
    const job = existing.data.job;
    setForm({
      personId: job.personId,
      site: job.site,
      trade: job.trade,
      payStyle: job.payStyle,
      rate: job.dailyRate ? paiseToInput(job.dailyRate) : "",
      agreed: job.agreedTotal ? paiseToInput(job.agreedTotal) : "",
      notes: job.notes,
    });
    setHydratedFor(id);
  }, [editing, existing.data, hydratedFor, id]);

  const save = useMutation({
    mutationFn: (body) => (editing ? api(`/api/jobs/${id}`, { method: "PATCH", body }) : api("/api/jobs", { method: "POST", body })),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      const jobId = data.job.id;
      queryClient.invalidateQueries({ queryKey: ["job", jobId] });
      navigate(`/work/${jobId}`);
    },
    onError: (err) => setError(err.message),
  });

  function set(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const settled = editing && existing.data?.job.status === "SETTLED";

  function submit(event) {
    event.preventDefault();
    const message = moneyError(form);
    if (!editing && message) {
      setError(message);
      return;
    }
    if (editing && settled) {
      if (!form.personId || !form.site.trim()) {
        setError(message || "Name the building or the place.");
        return;
      }
      setError("");
      save.mutate(payloadFrom(form, { money: false }));
      return;
    }
    if (message) {
      setError(message);
      return;
    }
    setError("");
    save.mutate(payloadFrom(form));
  }

  if (people.isLoading || (editing && hydratedFor !== id && !existing.isError)) return <Loading />;
  if (people.isError) return <ErrorNote error={people.error} onRetry={() => people.refetch()} />;
  if (editing && existing.isError) return <ErrorNote error={existing.error} onRetry={() => existing.refetch()} />;

  const paidDays = editing && existing.data?.days.some((day) => day.paidOn);
  const lockStyle = settled || paidDays;
  const payStyleLabel = form.payStyle === "DAILY" ? "Daily pay" : "Settle at the end";

  function choosePayStyle(payStyle) {
    set("payStyle", payStyle);
    setPickingPayStyle(false);
  }

  function closePayStylePicker() {
    if (editing) {
      setPickingPayStyle(false);
      return;
    }
    navigate("/work");
  }

  return (
    <div>
      {pickingPayStyle ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="job-pay-style-title">
          <button className="absolute inset-0 cursor-default" type="button" aria-label="Close" onClick={closePayStylePicker} />
          <div className="relative z-10 w-full max-w-lg rounded-t-2xl border border-line bg-card p-5 shadow-lg sm:rounded-2xl sm:p-6">
            <h2 id="job-pay-style-title" className="font-serif text-2xl sm:text-3xl">{editing ? "Change settlement" : "New job"}</h2>
            <p className="mt-1 text-sm text-ink/60">Choose how you will pay for this job.</p>
            <div className="mt-5 grid gap-3">
              {PAY_STYLE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="rounded-2xl border border-line bg-card px-4 py-4 text-left transition hover:border-forest/50 hover:bg-paper"
                  onClick={() => choosePayStyle(option.value)}
                >
                  <span className="block text-lg font-medium text-ink">{option.title}</span>
                  <span className="mt-1 block text-sm leading-6 text-ink/60">{option.body}</span>
                </button>
              ))}
            </div>
            <button className="btn-ghost mt-5 w-full sm:w-auto" type="button" onClick={closePayStylePicker}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      <Link className="text-sm text-forest hover:underline" to={editing ? `/work/${id}` : "/work"}>
        {editing ? "Back to job" : "Back to work"}
      </Link>
      <h1 className="mt-2 font-serif text-3xl sm:text-4xl">{editing ? "Edit job" : "New job"}</h1>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-ink/65">
        {settled
          ? "This job is settled. You can still change the person, the place, and the notes."
          : "One job is one person on one building. You pay them each day, or once when the work is done."}
      </p>
      {people.data.items.length === 0 ? (
        <p className="card mt-5 px-4 py-4 text-sm">
          Add the worker first. <Link className="text-forest underline" to="/people">Go to people</Link>
        </p>
      ) : null}

      <form className="mt-5 w-full min-w-0" onSubmit={submit}>
        <div className="card w-full min-w-0 space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-3">
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-ink/45">Settlement</p>
              <p className="mt-1 text-sm font-medium">{payStyleLabel}</p>
            </div>
            {lockStyle ? null : (
              <button className="btn-ghost px-3 py-1.5 text-xs" type="button" onClick={() => setPickingPayStyle(true)}>
                Change
              </button>
            )}
          </div>
          <label className="block">
            <span className="label">Person</span>
            <select className="field" value={form.personId} onChange={(event) => set("personId", event.target.value)} required>
              <option value="">Choose</option>
              {people.data.items.map((person) => (
                <option key={person.id} value={person.id}>{person.name}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Building</span>
            <input className="field" value={form.site} onChange={(event) => set("site", event.target.value)} placeholder="Sharma ji’s house" required />
          </label>
          <label className="block">
            <span className="label">Work</span>
            <input className="field" value={form.trade} onChange={(event) => set("trade", event.target.value)} placeholder="Masonry, labor, plaster" />
          </label>
          <label className="block">
            <span className="label">{form.payStyle === "DAILY" ? "Daily rate (rupees)" : "Daily rate (rupees, optional)"}</span>
            <input className="field" inputMode="decimal" value={form.rate} onChange={(event) => set("rate", event.target.value)} placeholder="700" disabled={settled} />
            {form.payStyle === "END" ? <span className="hint">Used when the bill is the days times this rate, and to show a wage on each day.</span> : null}
          </label>
          {form.payStyle === "END" ? (
            <label className="block">
              <span className="label">Agreed amount for the whole job (optional)</span>
              <input className="field" inputMode="decimal" value={form.agreed} onChange={(event) => set("agreed", event.target.value)} placeholder="15000" disabled={settled} />
              <span className="hint">Leave this empty to pay the days times the rate. Fill it in to pay one amount, whatever the days add up to.</span>
            </label>
          ) : null}
          <label className="block">
            <span className="label">Notes</span>
            <textarea className="field min-h-20" value={form.notes} onChange={(event) => set("notes", event.target.value)} />
          </label>
          {error ? <p className="text-sm text-rose">{error}</p> : null}
          <button className="btn-primary w-full sm:w-auto" type="submit" disabled={save.isPending || people.data.items.length === 0}>
            {save.isPending ? "Saving…" : editing ? "Save changes" : "Save job"}
          </button>
        </div>
      </form>
    </div>
  );
}
