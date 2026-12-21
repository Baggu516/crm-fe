export function Loading({ label = "Loading…" }) {
  return <p className="py-16 text-center text-sm text-ink/60">{label}</p>;
}

export function ErrorNote({ error, onRetry }) {
  return (
    <div className="card px-5 py-8 text-center">
      <p className="text-rose">{error?.message || "Something went wrong"}</p>
      {onRetry ? (
        <button className="btn-ghost mt-4" onClick={onRetry} type="button">
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function Empty({ title, body, action }) {
  return (
    <div className="card px-6 py-10 text-center">
      <h2 className="font-serif text-2xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink/70">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function StatusPill({ status, label }) {
  const tone = {
    ACTIVE: "bg-forest/10 text-forest",
    OPEN: "bg-forest/10 text-forest",
    CLOSED: "bg-ink/5 text-ink/70",
    SETTLED: "bg-ink/5 text-ink/70",
    OVERDUE: "bg-rose/10 text-rose",
    PAID: "bg-forest/10 text-forest",
    PENDING: "bg-ink/5 text-ink/70",
    PARTIAL: "bg-clay/10 text-clay",
    SENT: "bg-forest/10 text-forest",
    FAILED: "bg-rose/10 text-rose",
    SKIPPED: "bg-ink/5 text-ink/70",
    WAITING: "bg-clay/10 text-clay",
    UPCOMING: "bg-clay/10 text-clay",
    OFF: "bg-ink/5 text-ink/70",
    NOT_NEEDED: "bg-ink/5 text-ink/70",
    NO_RESULT: "bg-ink/5 text-ink/70",
  }[status] || "bg-ink/5 text-ink";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>{label || status}</span>;
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40 p-4 sm:items-center" onClick={onClose}>
      <div className="card max-h-[90vh] w-full max-w-lg overflow-auto p-5" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">{title}</h2>
          <button className="btn-ghost" type="button" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
