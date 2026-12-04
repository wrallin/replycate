"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import { Button } from "./ui/button";
import { Input } from "./ui/field";

export function AuthForm({ mode }: { mode: "register" | "login" }) {
  const register = mode === "register";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const actionLabel = register ? "Create account" : "Sign in";
  const busyLabel = register ? "Creating account…" : "Signing in…";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = new FormData(event.currentTarget);
    const credentials = { login: String(form.get("login")).trim(), password: String(form.get("password")) };
    if (!credentials.login || !credentials.password.trim()) {
      setError("Enter a username and password to continue.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = register ? await api.register.post(credentials) : await api.login.post(credentials);
      if (!result.error) {
        window.location.replace("/projects");
        return;
      }
      if (result.status === 401) setError("Your username or password is incorrect.");
      else if (result.status === 409) setError("That username is taken. Choose another or sign in.");
      else if (result.status === 422) setError("Check your username and password and try again.");
      else setError("We couldn’t connect to your workspace. Please try again.");
    } catch {
      setError("We couldn’t connect to your workspace. Please try again.");
    }
    setBusy(false);
  }

  return (
    <main className="auth-page">
      <form className="entity-form auth-form" method="post" onSubmit={submit}>
        <h1>{register ? "Create an account" : "Sign in"}</h1>
        <label>Username
          <Input name="login" autoComplete="username" required maxLength={128} autoCapitalize="none" spellCheck={false} />
        </label>
        <label>Password
          <Input name="password" type="password" required maxLength={1024} autoComplete={register ? "new-password" : "current-password"} />
        </label>
        {error && <p className="error-text" role="alert">{error}</p>}
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? busyLabel : actionLabel}
        </Button>
        <Link className="auth-switch" href={register ? "/login" : "/register"}>
          {register ? "Sign in" : "Create an account"}
        </Link>
      </form>
    </main>
  );
}
