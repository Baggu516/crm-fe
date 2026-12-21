import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client.js";

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <p className="font-serif text-4xl">Hisab</p>
        <h1 className="mt-6 font-serif text-3xl">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-ink/70">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = new FormData(event.currentTarget);
    try {
      const data = await api("/api/auth/login", {
        method: "POST",
        body: { email: form.get("email"), password: form.get("password") },
      });
      queryClient.setQueryData(["me"], data);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="A private book for money you have lent and money you have borrowed.">
      <form className="space-y-4" onSubmit={onSubmit}>
        <label className="block">
          <span className="label">Email</span>
          <input className="field" name="email" type="email" required autoComplete="email" />
        </label>
        <label className="block">
          <span className="label">Password</span>
          <input className="field" name="password" type="password" required autoComplete="current-password" />
        </label>
        {error ? <p className="text-sm text-rose">{error}</p> : null}
        <button className="btn-primary w-full" disabled={pending} type="submit">
          {pending ? "Signing in…" : "Log in"}
        </button>
      </form>
      <p className="mt-4 text-sm text-ink/70">
        New here? <Link className="text-forest underline" to="/register">Create an account</Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = new FormData(event.currentTarget);
    try {
      const data = await api("/api/auth/register", {
        method: "POST",
        body: { name: form.get("name"), email: form.get("email"), password: form.get("password") },
      });
      queryClient.setQueryData(["me"], data);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell title="Start your book" subtitle="One account. Your people, your loans, your repayments.">
      <form className="space-y-4" onSubmit={onSubmit}>
        <label className="block">
          <span className="label">Name</span>
          <input className="field" name="name" required minLength={2} autoComplete="name" />
        </label>
        <label className="block">
          <span className="label">Email</span>
          <input className="field" name="email" type="email" required autoComplete="email" />
        </label>
        <label className="block">
          <span className="label">Password</span>
          <input className="field" name="password" type="password" required minLength={8} autoComplete="new-password" />
          <span className="hint">At least 8 characters.</span>
        </label>
        {error ? <p className="text-sm text-rose">{error}</p> : null}
        <button className="btn-primary w-full" disabled={pending} type="submit">
          {pending ? "Creating…" : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-sm text-ink/70">
        Already have an account? <Link className="text-forest underline" to="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
