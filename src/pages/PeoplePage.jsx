import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client.js";
import { Empty, ErrorNote, Loading, Modal } from "../components/States.jsx";

const emptyForm = { name: "", phone: "", email: "", notes: "" };

export function PeoplePage() {
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const people = useQuery({
    queryKey: ["people", q],
    queryFn: () => api(`/api/people?limit=100${q ? `&q=${encodeURIComponent(q)}` : ""}`),
  });

  const save = useMutation({
    mutationFn: (body) =>
      editing.id
        ? api(`/api/people/${editing.id}`, { method: "PATCH", body })
        : api("/api/people", { method: "POST", body }),
    onSuccess: () => {
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["people"] });
    },
    onError: (err) => setError(err.message),
  });

  const remove = useMutation({
    mutationFn: (id) => api(`/api/people/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["people"] }),
    onError: (err) => setError(err.message),
  });

  function submit(event) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    save.mutate({
      name: form.get("name"),
      phone: form.get("phone"),
      email: form.get("email"),
      notes: form.get("notes"),
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl">People</h1>
          <p className="mt-1 text-sm text-ink/60">Everyone you lend to or borrow from.</p>
        </div>
        <button className="btn-primary" type="button" onClick={() => { setError(""); setEditing({ ...emptyForm }); }}>
          Add person
        </button>
      </div>
      <input
        className="field mt-5 max-w-sm"
        placeholder="Search by name"
        value={q}
        onChange={(event) => setQ(event.target.value)}
      />
      {error && !editing ? <p className="mt-4 text-sm text-rose">{error}</p> : null}
      <div className="mt-5">
        {people.isLoading ? <Loading /> : null}
        {people.isError ? <ErrorNote error={people.error} onRetry={() => people.refetch()} /> : null}
        {people.data?.items.length === 0 ? (
          <Empty title="No people yet" body="Add the friend, relative, or colleague before you record a loan." />
        ) : null}
        <div className="grid gap-3">
          {people.data?.items.map((person) => (
            <article key={person.id} className="card flex flex-wrap items-start justify-between gap-3 px-4 py-4">
              <div>
                <h2 className="text-lg font-medium">{person.name}</h2>
                <p className="text-sm text-ink/60">{person.phone || "No phone"}</p>
                <p className="text-sm text-ink/60">{person.email || "No email"}</p>
                {person.notes ? <p className="mt-1 max-w-xl text-sm text-ink/70">{person.notes}</p> : null}
              </div>
              <div className="flex gap-2">
                <button className="btn-ghost" type="button" onClick={() => { setError(""); setEditing(person); }}>
                  Edit
                </button>
                <button
                  className="btn-danger"
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Remove ${person.name}?`)) remove.mutate(person.id);
                  }}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
      {editing ? (
        <Modal title={editing.id ? "Edit person" : "Add person"} onClose={() => setEditing(null)}>
          <form className="space-y-4" onSubmit={submit}>
            <label className="block">
              <span className="label">Name</span>
              <input className="field" name="name" required defaultValue={editing.name} />
            </label>
            <label className="block">
              <span className="label">Phone</span>
              <input className="field" name="phone" defaultValue={editing.phone} placeholder="Needed for WhatsApp" />
            </label>
            <label className="block">
              <span className="label">Email</span>
              <input className="field" name="email" type="email" defaultValue={editing.email || ""} placeholder="Needed for email notes and reminders" />
            </label>
            <label className="block">
              <span className="label">Notes</span>
              <textarea className="field min-h-24" name="notes" defaultValue={editing.notes} />
            </label>
            {error ? <p className="text-sm text-rose">{error}</p> : null}
            <button className="btn-primary" disabled={save.isPending} type="submit">
              {save.isPending ? "Saving…" : "Save"}
            </button>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
