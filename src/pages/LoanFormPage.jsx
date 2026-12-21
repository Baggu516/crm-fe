import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client.js";
import { ErrorNote, Loading } from "../components/States.jsx";
import {
  ALLOWED,
  INTEREST_HELP,
  INTEREST_LABEL,
  MODE_HELP,
  MODE_LABEL,
  bpsLabel,
  bpsToInput,
  formatDay,
  formatPaise,
  inputDay,
  loanDueInput,
  paiseToInput,
  percentToBps,
  rupeesToPaise,
  todayInput,
} from "../utils/format.js";

const STEPS = [
  { id: 1, label: "Details" },
  { id: 2, label: "Messages" },
  { id: 3, label: "Check and save" },
];

const initial = {
  personId: "",
  direction: "LENT",
  principal: "",
  startDate: todayInput(),
  dueDate: "",
  interestType: "SIMPLE",
  rate: "12",
  rateUnit: "YEAR",
  compoundingFrequency: "MONTHLY",
  repaymentMode: "BULLET",
  tenureMonths: "12",
  notes: "",
  confirmationMessage: "",
  sendConfirmation: true,
  sendWhatsApp: false,
  remindersEnabled: false,
  reminderStartDate: "",
  reminderEndDate: "",
  reminderTime: "09:00",
  reminderTimezone: "Asia/Kolkata",
  reminderEmailEnabled: true,
};

function reminderPayload(form) {
  if (!form.remindersEnabled) {
    return { remindersEnabled: false };
  }
  return {
    remindersEnabled: true,
    reminderStartDate: form.reminderStartDate,
    reminderEndDate: loanDueInput(form),
    reminderTime: form.reminderTime,
    reminderTimezone: form.reminderTimezone || "Asia/Kolkata",
    reminderEmailEnabled: true,
  };
}

function payloadFrom(form, { includePerson = true } = {}) {
  const principal = rupeesToPaise(form.principal);
  const body = {
    direction: form.direction,
    principal,
    startDate: form.startDate,
    interestType: form.interestType,
    interestRateBps: form.interestType === "NONE" ? 0 : percentToBps(form.rate),
    rateUnit: form.rateUnit,
    repaymentMode: form.repaymentMode,
  };
  if (includePerson) {
    body.personId = form.personId;
    body.notes = form.notes;
    body.confirmationMessage = form.confirmationMessage;
    body.sendConfirmation = Boolean(form.sendConfirmation);
  }
  if (form.interestType === "COMPOUND") body.compoundingFrequency = form.compoundingFrequency;
  if (form.repaymentMode === "BULLET") body.dueDate = form.dueDate;
  else body.tenureMonths = Number(form.tenureMonths);
  Object.assign(body, reminderPayload(form));
  return body;
}

function previewPayload(form) {
  const {
    personId,
    notes,
    confirmationMessage,
    sendConfirmation,
    sendWhatsApp,
    remindersEnabled,
    reminderStartDate,
    reminderEndDate,
    reminderTime,
    reminderTimezone,
    reminderEmailEnabled,
    ...rest
  } = payloadFrom(form);
  return rest;
}

function validateDetails(form) {
  if (!form.personId) return "Choose a person.";
  if (rupeesToPaise(form.principal) == null) return "Enter the principal in rupees, with at most two decimals.";
  if (form.interestType !== "NONE" && percentToBps(form.rate) == null) return "Enter a rate between 0.01 and 100, with at most two decimals.";
  if (form.repaymentMode === "BULLET" && !form.dueDate) return "A lump-sum loan needs a due date.";
  if (form.repaymentMode === "BULLET" && form.dueDate < form.startDate) {
    return "Due date cannot be before the start date.";
  }
  if (form.repaymentMode !== "BULLET" && (!Number(form.tenureMonths) || Number(form.tenureMonths) < 1)) {
    return "Enter the number of months.";
  }
  return "";
}

function validateScheduler(form, peopleItems = []) {
  const person = peopleItems.find((item) => item.id === form.personId);
  if (form.remindersEnabled) {
    if (form.direction !== "LENT") return "Reminders can be sent only when you lent the money.";
    if (!form.reminderStartDate) return "Choose the first day to send a reminder.";
    const reminderEndDate = loanDueInput(form);
    if (!reminderEndDate) return "Set the due date or number of months first, so we know the last reminder day.";
    if (reminderEndDate < form.reminderStartDate) return "The first reminder day must be on or before the loan due date.";
    if (!form.reminderTime) return "Choose what time the reminder should go out.";
    if (!person?.email) return "Add this person's email on the People page before turning reminders on.";
  }
  if (form.sendConfirmation && !person?.email) {
    return "Add this person's email on the People page before sending the note by email.";
  }
  if (form.sendWhatsApp && !person?.phone) {
    return "Add this person's phone number on the People page before using WhatsApp.";
  }
  if (form.remindersEnabled && form.reminderEmailEnabled === false) {
    return "Turn on Email to send due-date reminders. WhatsApp reminders are not ready yet.";
  }
  return "";
}

function validate(form, peopleItems = []) {
  return validateDetails(form) || validateScheduler(form, peopleItems);
}

function formFromLoan(loan) {
  return {
    personId: loan.personId,
    direction: loan.direction,
    principal: paiseToInput(loan.principal),
    startDate: inputDay(loan.startDate),
    dueDate: loan.repaymentMode === "BULLET" ? inputDay(loan.dueDate) : "",
    interestType: loan.interestType,
    rate: loan.interestType === "NONE" ? "" : bpsToInput(loan.interestRateBps),
    rateUnit: loan.rateUnit || "YEAR",
    compoundingFrequency: loan.compoundingFrequency || "MONTHLY",
    repaymentMode: loan.repaymentMode,
    tenureMonths: String(loan.tenureMonths ?? ""),
    notes: loan.notes ?? "",
    confirmationMessage: loan.confirmationMessage ?? "",
    sendConfirmation: false,
    sendWhatsApp: false,
    remindersEnabled: Boolean(loan.remindersEnabled),
    reminderStartDate: loan.reminderStartDate ? inputDay(loan.reminderStartDate) : inputDay(loan.startDate),
    reminderEndDate: inputDay(loan.dueDate),
    reminderTime: loan.reminderTime || "09:00",
    reminderTimezone: loan.reminderTimezone || "Asia/Kolkata",
    reminderEmailEnabled: loan.reminderEmailEnabled !== false,
  };
}

function buildConfirmationMessage({ ownerName, personName, form, preview }) {
  const principal = rupeesToPaise(form.principal);
  const amount = formatPaise(principal || 0);
  const start = formatDay(form.startDate);
  const due = formatDay(preview?.dueDate || loanDueInput(form));
  const payable = preview?.totalPayable != null ? formatPaise(preview.totalPayable) : amount;
  const opening =
    form.direction === "LENT"
      ? `You took ${amount} from ${ownerName} on ${start}.`
      : `${ownerName} took ${amount} from you on ${start}.`;
  const interest =
    form.interestType === "NONE"
      ? "No interest."
      : `${bpsLabel(percentToBps(form.rate) || 0, form.rateUnit)} (${INTEREST_LABEL[form.interestType].toLowerCase()}).`;
  const repayment = MODE_LABEL[form.repaymentMode] || "as agreed";
  return [
    `Hello ${personName || "there"},`,
    "",
    opening,
    interest,
    `Repayment is ${repayment.toLowerCase()}. Due ${due}. Total payable ${payable}.`,
    "",
    "This is a private record of that loan.",
  ].join("\n");
}

function ChannelOption({ checked, disabled, title, detail, onChange }) {
  return (
    <label
      className={`choice ${checked ? "border-forest bg-forest/10" : "border-line bg-card"} ${
        disabled ? "cursor-not-allowed opacity-70" : "hover:border-forest/40"
      }`}
    >
      <input
        className="mt-1"
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="mt-0.5 block text-sm leading-6 text-ink/65">{detail}</span>
      </span>
    </label>
  );
}

const DIRECTION_OPTIONS = [
  {
    value: "LENT",
    title: "Lend",
    body: "You gave money to someone. They owe you principal and any interest.",
  },
  {
    value: "BORROWED",
    title: "Borrow",
    body: "You took money from someone. You owe them principal and any interest.",
  },
];

export function LoanFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(initial);
  const [hydratedFor, setHydratedFor] = useState(editing ? null : "new");
  const [pickingDirection, setPickingDirection] = useState(!editing);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [step, setStep] = useState(1);
  const [messageTouched, setMessageTouched] = useState(false);
  const me = useQuery({ queryKey: ["me"], queryFn: () => api("/api/auth/me") });
  const people = useQuery({ queryKey: ["people", "all"], queryFn: () => api("/api/people?limit=100") });
  const existing = useQuery({
    queryKey: ["loan", id],
    queryFn: () => api(`/api/loans/${id}`),
    enabled: editing,
  });
  const locked = editing && (existing.data?.payments.length ?? 0) > 0;
  const modes = ALLOWED[form.interestType];
  const ownerName = me.data?.user?.name || "you";
  const selectedPerson = people.data?.items?.find((person) => person.id === form.personId);

  useEffect(() => {
    if (!editing || !existing.data || hydratedFor === id) return;
    setForm(formFromLoan(existing.data.loan));
    setHydratedFor(id);
    setMessageTouched(Boolean(existing.data.loan.confirmationMessage));
  }, [editing, id, existing.data, hydratedFor]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  function changeInterest(interestType) {
    const nextModes = ALLOWED[interestType];
    setForm((current) => ({
      ...current,
      interestType,
      repaymentMode: nextModes.includes(current.repaymentMode) ? current.repaymentMode : nextModes[0],
    }));
    setPreview(null);
  }

  const previewMutation = useMutation({
    mutationFn: (body) => api("/api/loans/preview", { method: "POST", body }),
    onSuccess: (data) => {
      setError("");
      setPreview(data);
      setForm((current) => {
        if (messageTouched && current.confirmationMessage) return current;
        return {
          ...current,
          confirmationMessage: buildConfirmationMessage({
            ownerName,
            personName: selectedPerson?.name,
            form: current,
            preview: data,
          }),
        };
      });
      setStep(3);
    },
    onError: (err) => setError(err.message),
  });

  const saveLoan = useMutation({
    mutationFn: (body) =>
      editing ? api(`/api/loans/${id}`, { method: "PATCH", body }) : api("/api/loans", { method: "POST", body }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      if (editing) queryClient.invalidateQueries({ queryKey: ["loan", id] });
      navigate(`/loans/${data.loan.id}`, {
        state: { askWhatsApp: Boolean(!editing && form.sendWhatsApp) },
      });
    },
    onError: (err) => setError(err.message),
  });

  const previewRows = useMemo(() => preview?.schedule?.slice(0, 18) ?? [], [preview]);

  function goToScheduler() {
    const message = validateDetails(form);
    if (message) {
      setError(message);
      return;
    }
    setError("");
    setForm((current) => ({
      ...current,
      reminderStartDate: current.reminderStartDate || current.startDate,
      confirmationMessage:
        messageTouched && current.confirmationMessage
          ? current.confirmationMessage
          : buildConfirmationMessage({
              ownerName,
              personName: selectedPerson?.name,
              form: current,
              preview,
            }),
    }));
    setStep(2);
  }

  function goToPreview() {
    const message = validate(form, people.data?.items || []);
    if (message) {
      setError(message);
      return;
    }
    setError("");
    if (locked) {
      setStep(3);
      return;
    }
    previewMutation.mutate(previewPayload(form));
  }

  function save(event) {
    event.preventDefault();
    if (step !== 3) return;
    const message = validate(form, people.data?.items || []);
    if (message) {
      setError(message);
      return;
    }
    setError("");
    if (locked) {
      saveLoan.mutate({
        personId: form.personId,
        direction: form.direction,
        notes: form.notes,
        confirmationMessage: form.confirmationMessage,
        ...reminderPayload(form),
      });
      return;
    }
    saveLoan.mutate(payloadFrom(form));
  }

  function chooseDirection(direction) {
    setForm((current) => ({
      ...current,
      direction,
      remindersEnabled: direction === "LENT" ? current.remindersEnabled : false,
    }));
    setPickingDirection(false);
    setPreview(null);
    setMessageTouched(false);
  }

  if (people.isLoading || me.isLoading || (editing && hydratedFor !== id && !existing.isError)) return <Loading />;
  if (people.isError) return <ErrorNote error={people.error} onRetry={() => people.refetch()} />;
  if (me.isError) return <ErrorNote error={me.error} onRetry={() => me.refetch()} />;
  if (editing && existing.isError) return <ErrorNote error={existing.error} onRetry={() => existing.refetch()} />;

  const directionLabel = form.direction === "LENT" ? "Lending" : "Borrowing";

  function closeDirectionPicker() {
    if (editing) {
      setPickingDirection(false);
      return;
    }
    navigate("/loans");
  }

  return (
    <div>
      {pickingDirection ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="loan-direction-title">
          <button
            className="absolute inset-0 cursor-default"
            type="button"
            aria-label="Close"
            onClick={closeDirectionPicker}
          />
          <div className="relative z-10 w-full max-w-lg rounded-t-2xl border border-line bg-card p-5 shadow-lg sm:rounded-2xl sm:p-6">
            <h2 id="loan-direction-title" className="font-serif text-2xl sm:text-3xl">{editing ? "Change direction" : "New loan"}</h2>
            <p className="mt-1 text-sm text-ink/60">Choose what kind of record this is.</p>
            <div className="mt-5 grid gap-3">
              {DIRECTION_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="rounded-2xl border border-line bg-card px-4 py-4 text-left transition hover:border-forest/50 hover:bg-paper"
                  onClick={() => chooseDirection(option.value)}
                >
                  <span className="block text-lg font-medium text-ink">{option.title}</span>
                  <span className="mt-1 block text-sm leading-6 text-ink/60">{option.body}</span>
                </button>
              ))}
            </div>
            <button className="btn-ghost mt-5 w-full sm:w-auto" type="button" onClick={closeDirectionPicker}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      <Link className="text-sm text-forest hover:underline" to={editing ? `/loans/${id}` : "/loans"}>
        {editing ? "Back to loan" : "Back to loans"}
      </Link>
      <h1 className="mt-2 font-serif text-3xl sm:text-4xl">{editing ? "Edit loan" : "New loan"}</h1>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-ink/65">
        {locked
          ? "A payment is already recorded, so the amount, rate, and dates stay as they are. You can still change the person, whether you lent or borrowed, and the notes."
          : "This is your private record. It is not a stamped agreement."}
      </p>
      {people.data.items.length === 0 ? (
        <p className="card mt-5 px-4 py-4 text-sm">
          Add a person first. <Link className="text-forest underline" to="/people">Go to people</Link>
        </p>
      ) : null}

      <ol className="mt-5 flex flex-wrap gap-2">
        {STEPS.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className={`rounded-full px-3 py-1.5 text-sm ${
                step === item.id ? "bg-forest text-card" : "border border-line bg-card text-ink/70"
              }`}
              onClick={() => {
                if (item.id === 1) {
                  setError("");
                  setStep(1);
                } else if (item.id === 2) goToScheduler();
                else goToPreview();
              }}
            >
              {item.id}. {item.label}
            </button>
          </li>
        ))}
      </ol>

      <form className="mt-5 grid w-full min-w-0 gap-6" onSubmit={save}>
        {step === 1 ? (
          <div className="card w-full min-w-0 space-y-4 p-4">
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-ink/45">Step 1 of 3</p>
              <h2 className="mt-1 font-serif text-2xl">Details</h2>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-3">
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-ink/45">Direction</p>
                <p className="mt-1 text-sm font-medium">{directionLabel}</p>
              </div>
              <button className="btn-ghost px-3 py-1.5 text-xs" type="button" onClick={() => setPickingDirection(true)}>
                Change
              </button>
            </div>
            <label className="block">
              <span className="label">Person</span>
              <select
                className="field"
                value={form.personId}
                onChange={(event) => {
                  set("personId", event.target.value);
                  setPreview(null);
                  setMessageTouched(false);
                }}
                required
              >
                <option value="">Choose</option>
                {people.data.items.map((person) => (
                  <option key={person.id} value={person.id}>{person.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Principal (rupees)</span>
              <input className="field" inputMode="decimal" value={form.principal} onChange={(event) => { set("principal", event.target.value); setPreview(null); }} placeholder="10000" disabled={locked} />
            </label>
            <label className="block">
              <span className="label">Start date</span>
              <input className="field" type="date" value={form.startDate} onChange={(event) => { set("startDate", event.target.value); setPreview(null); }} required disabled={locked} />
            </label>
            <label className="block">
              <span className="label">Interest</span>
              <select className="field" value={form.interestType} onChange={(event) => changeInterest(event.target.value)} disabled={locked}>
                {Object.entries(INTEREST_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <span className="hint">{INTEREST_HELP[form.interestType]}</span>
            </label>
            {form.interestType !== "NONE" ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_140px]">
                <label className="block min-w-0">
                  <span className="label">Rate (%)</span>
                  <input className="field" inputMode="decimal" value={form.rate} onChange={(event) => { set("rate", event.target.value); setPreview(null); }} disabled={locked} />
                </label>
                <label className="block min-w-0">
                  <span className="label">Per</span>
                  <select
                    className="field"
                    disabled={locked}
                    value={form.rateUnit}
                    onChange={(event) => {
                      const rateUnit = event.target.value;
                      setForm((current) => ({
                        ...current,
                        rateUnit,
                        compoundingFrequency: rateUnit === "MONTH" ? "MONTHLY" : current.compoundingFrequency,
                      }));
                      setPreview(null);
                    }}
                  >
                    <option value="YEAR">Year</option>
                    <option value="MONTH">Month</option>
                  </select>
                </label>
              </div>
            ) : null}
            {form.interestType === "COMPOUND" ? (
              <label className="block">
                <span className="label">Compounds</span>
                <select className="field" value={form.compoundingFrequency} onChange={(event) => { set("compoundingFrequency", event.target.value); setPreview(null); }} disabled={locked}>
                  <option value="MONTHLY">Monthly</option>
                  {form.rateUnit === "YEAR" ? (
                    <>
                      <option value="QUARTERLY">Quarterly</option>
                      <option value="HALF_YEARLY">Half-yearly</option>
                      <option value="YEARLY">Yearly</option>
                    </>
                  ) : null}
                </select>
              </label>
            ) : null}
            <label className="block">
              <span className="label">How it is repaid</span>
              <select className="field" value={form.repaymentMode} onChange={(event) => { set("repaymentMode", event.target.value); setPreview(null); }} disabled={locked}>
                {modes.map((mode) => (
                  <option key={mode} value={mode}>{MODE_LABEL[mode]}</option>
                ))}
              </select>
              <span className="hint">{MODE_HELP[form.repaymentMode]}</span>
            </label>
            {form.repaymentMode === "BULLET" ? (
              <label className="block">
                <span className="label">Due date</span>
                <input className="field" type="date" value={form.dueDate} onChange={(event) => { set("dueDate", event.target.value); setPreview(null); }} disabled={locked} />
                <span className="hint">You can pick the start date itself. That due date lasts until the end of the day. Other dates do not have to be a whole number of months.</span>
              </label>
            ) : (
              <label className="block">
                <span className="label">Months</span>
                <input className="field" inputMode="numeric" value={form.tenureMonths} onChange={(event) => { set("tenureMonths", event.target.value); setPreview(null); }} disabled={locked} />
              </label>
            )}
            <label className="block">
              <span className="label">Notes</span>
              <textarea className="field min-h-20" value={form.notes} onChange={(event) => set("notes", event.target.value)} />
            </label>
            {error ? <p className="text-sm text-rose">{error}</p> : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button className="btn-primary w-full sm:w-auto" type="button" onClick={goToScheduler} disabled={people.data.items.length === 0}>
                Next: Messages
              </button>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="card w-full min-w-0 space-y-5 p-4 sm:p-5">
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-ink/45">Step 2 of 3</p>
              <h2 className="mt-1 font-serif text-2xl">Messages</h2>
              <p className="mt-1 text-sm leading-6 text-ink/65">
                Choose how to tell {selectedPerson?.name || "this person"} about this loan. You can change the words before you save.
              </p>
            </div>

            <section className="space-y-3 rounded-2xl border border-line bg-paper px-4 py-4">
              <div>
                <h3 className="font-medium">1. Tell them now</h3>
                <p className="mt-1 text-sm leading-6 text-ink/65">
                  {form.direction === "LENT"
                    ? `When you save, ${selectedPerson?.name || "they"} can get a short note that they took this money from you.`
                    : `When you save, ${selectedPerson?.name || "they"} can get a short note that you took this money from them.`}
                </p>
              </div>
              {editing ? (
                <p className="text-sm leading-6 text-ink/65">
                  Saving changes keeps this note with the loan. A new email is sent only when the loan is first created. You can still open WhatsApp from the loan page.
                </p>
              ) : (
                <div className="grid gap-2">
                  <ChannelOption
                    checked={form.sendConfirmation}
                    title="Email"
                    detail={
                      selectedPerson?.email
                        ? `Hisab will email this note to ${selectedPerson.email} after you save.`
                        : "Add an email on the People page first."
                    }
                    onChange={(checked) => set("sendConfirmation", checked)}
                  />
                  <ChannelOption
                    checked={form.sendWhatsApp}
                    title="WhatsApp"
                    detail={
                      selectedPerson?.phone
                        ? `After you save, open WhatsApp and send this note to ${selectedPerson.phone}. You tap Send.`
                        : "Add a phone number on the People page first."
                    }
                    onChange={(checked) => set("sendWhatsApp", checked)}
                  />
                </div>
              )}
              {!selectedPerson?.email || !selectedPerson?.phone ? (
                <p className="text-sm text-ink/65">
                  Need a missing email or phone? <Link className="text-forest underline" to="/people">Update this person</Link>
                </p>
              ) : null}
              <label className="block">
                <span className="label">The note they will read</span>
                <textarea
                  className="field min-h-36"
                  value={form.confirmationMessage}
                  onChange={(event) => {
                    setMessageTouched(true);
                    set("confirmationMessage", event.target.value);
                  }}
                  placeholder="Write the note here…"
                />
              </label>
            </section>

            {form.direction === "LENT" ? (
              <section className="space-y-3 rounded-2xl border border-line bg-paper px-4 py-4">
                <div>
                  <h3 className="font-medium">2. Remind them on the due date</h3>
                  <p className="mt-1 text-sm leading-6 text-ink/65">
                    If a payment is still unpaid on its due date, Hisab can remind {(selectedPerson?.name || "them").trim()}. You will not get this reminder.
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    className={`rounded-xl border px-3 py-3 text-left text-sm ${form.remindersEnabled ? "border-forest bg-forest/10 text-forest" : "border-line bg-card text-ink"}`}
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        remindersEnabled: true,
                        reminderEmailEnabled: true,
                        reminderStartDate: current.reminderStartDate || current.startDate,
                      }))
                    }
                  >
                    <span className="block font-medium">Yes, remind them</span>
                    <span className="mt-1 block text-ink/65">Send a reminder on each unpaid due date.</span>
                  </button>
                  <button
                    type="button"
                    className={`rounded-xl border px-3 py-3 text-left text-sm ${!form.remindersEnabled ? "border-forest bg-forest/10 text-forest" : "border-line bg-card text-ink"}`}
                    onClick={() => set("remindersEnabled", false)}
                  >
                    <span className="block font-medium">No reminders</span>
                    <span className="mt-1 block text-ink/65">Keep this loan in the book only.</span>
                  </button>
                </div>
                {form.remindersEnabled ? (
                  <div className="space-y-3">
                    <div className="grid gap-2">
                      <ChannelOption
                        checked={form.reminderEmailEnabled}
                        title="Email reminder"
                        detail={
                          selectedPerson?.email
                            ? `On the due date, Hisab emails ${selectedPerson.email} if that payment is still unpaid.`
                            : "Add an email on the People page first."
                        }
                        onChange={(checked) => set("reminderEmailEnabled", checked)}
                      />
                      <ChannelOption
                        checked={false}
                        disabled
                        title="WhatsApp reminder"
                        detail="Coming later. Due-date reminders go by email for now."
                        onChange={() => {}}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="label">First reminder day</span>
                        <input className="field" type="date" value={form.reminderStartDate} onChange={(event) => set("reminderStartDate", event.target.value)} />
                        <span className="hint">Usually the loan start date, or the first due date.</span>
                      </label>
                      <label className="block">
                        <span className="label">Last reminder day</span>
                        <input className="field" type="date" value={loanDueInput(form)} disabled readOnly />
                        <span className="hint">This is the loan due date. It lasts until the end of that day.</span>
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="label">What time should the reminder go out?</span>
                        <input className="field" type="time" value={form.reminderTime} onChange={(event) => set("reminderTime", event.target.value)} />
                        <span className="hint">India time. One reminder at this time on each unpaid due date.</span>
                      </label>
                    </div>
                  </div>
                ) : null}
              </section>
            ) : (
              <p className="rounded-2xl border border-line bg-paper px-4 py-4 text-sm leading-6 text-ink/65">
                Due-date reminders are for money you lent. You borrowed this amount, so there is nothing to remind the other person about.
              </p>
            )}

            {error ? <p className="text-sm text-rose">{error}</p> : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button className="btn-ghost w-full sm:w-auto" type="button" onClick={() => { setError(""); setStep(1); }}>
                Back
              </button>
              <button className="btn-primary w-full sm:w-auto" type="button" onClick={goToPreview} disabled={previewMutation.isPending}>
                {previewMutation.isPending ? "Please wait…" : "Next: Check and save"}
              </button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="card w-full min-w-0 space-y-4 p-4">
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-ink/45">Step 3 of 3</p>
                <h2 className="mt-1 font-serif text-2xl">Check and save</h2>
                <p className="mt-1 text-sm text-ink/65">Read this once. If it looks right, save the loan.</p>
              </div>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Person</dt>
                  <dd className="mt-1 font-medium">{selectedPerson?.name || "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Direction</dt>
                  <dd className="mt-1 font-medium">{directionLabel}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Principal</dt>
                  <dd className="mt-1 font-medium">{formatPaise(rupeesToPaise(form.principal) || 0)}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Start</dt>
                  <dd className="mt-1 font-medium">{formatDay(form.startDate)}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Interest</dt>
                  <dd className="mt-1 font-medium">
                    {INTEREST_LABEL[form.interestType]}
                    {form.interestType === "NONE" ? "" : ` · ${form.rate}% per ${form.rateUnit === "MONTH" ? "month" : "year"}`}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Repayment</dt>
                  <dd className="mt-1 font-medium">{MODE_LABEL[form.repaymentMode]}</dd>
                </div>
              </dl>

              <div className="rounded-xl border border-line bg-paper px-3 py-3">
                <p className="font-medium">The note</p>
                <p className="mt-1 text-sm leading-6 text-ink/65">
                  {editing
                    ? "This note stays with the loan."
                    : [
                        form.sendConfirmation ? `Email to ${selectedPerson?.email || "this person"} after you save.` : null,
                        form.sendWhatsApp ? `WhatsApp to ${selectedPerson?.phone || "this person"} after you save. You tap Send.` : null,
                        !form.sendConfirmation && !form.sendWhatsApp ? "Saved with the loan. No message will go out now." : null,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                </p>
                <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-6 text-ink">{form.confirmationMessage}</pre>
              </div>

              {form.direction === "LENT" ? (
                <p className="text-sm leading-6 text-ink/65">
                  {form.remindersEnabled
                    ? `Due-date reminders: email at ${form.reminderTime}, India time, from ${formatDay(form.reminderStartDate)} to ${formatDay(loanDueInput(form))}.`
                    : "Due-date reminders: off."}
                </p>
              ) : null}

              {error ? <p className="text-sm text-rose">{error}</p> : null}
              <div className="flex flex-col gap-2 sm:flex-row">
                <button className="btn-ghost w-full sm:w-auto" type="button" onClick={() => { setError(""); setStep(2); }}>
                  Back
                </button>
                <button className="btn-primary w-full sm:w-auto" type="submit" disabled={saveLoan.isPending || people.data.items.length === 0}>
                  {saveLoan.isPending ? "Saving…" : editing ? "Save changes" : "Save loan"}
                </button>
              </div>
            </div>

            <aside className="card p-4">
              <h2 className="font-serif text-2xl">Payment plan</h2>
              {preview ? (
                <>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Interest</dt>
                      <dd className="mt-1 font-medium">{formatPaise(preview.totalInterest)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Total payable</dt>
                      <dd className="mt-1 font-medium">{formatPaise(preview.totalPayable)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Due</dt>
                      <dd className="mt-1 font-medium">{formatDay(preview.dueDate)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Regular EMI</dt>
                      <dd className="mt-1 font-medium">{preview.regularEmi ? formatPaise(preview.regularEmi) : "—"}</dd>
                    </div>
                  </dl>
                  <div className="mt-4 overflow-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="text-xs uppercase tracking-[0.12em] text-ink/45">
                        <tr>
                          <th className="py-2 pr-3">Due</th>
                          <th className="py-2 pr-3">Principal</th>
                          <th className="py-2">Interest</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewRows.map((row) => (
                          <tr key={row.sequence} className="border-t border-line">
                            <td className="py-2 pr-3">{formatDay(row.dueDate)}</td>
                            <td className="py-2 pr-3">{formatPaise(row.expectedPrincipal)}</td>
                            <td className="py-2">{formatPaise(row.expectedInterest)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {preview.schedule.length > previewRows.length ? (
                      <p className="mt-2 text-xs text-ink/50">Showing the first {previewRows.length} of {preview.schedule.length} rows.</p>
                    ) : null}
                  </div>
                </>
              ) : (
                <p className="mt-3 text-sm text-ink/60">
                  {locked
                    ? "This loan already has payments, so the original schedule stays as it is."
                    : "The schedule will appear here after it is calculated."}
                </p>
              )}
            </aside>
          </div>
        ) : null}
      </form>
    </div>
  );
}
