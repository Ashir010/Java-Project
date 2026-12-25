"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

type Props = { mode: "login" | "register" };

export function AuthForm({ mode }: Props) {
  const registering = mode === "register";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const values = Object.fromEntries(new FormData(event.currentTarget).entries());
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to continue.");
      window.location.assign("/dashboard");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to continue.");
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <Link className="wordmark auth-wordmark" href="/">
        <span className="brand-mark">IP</span>
        <span>Internship Portal</span>
      </Link>
      <section className="auth-panel">
        <p className="eyebrow">{registering ? "STUDENT ACCOUNT" : "WELCOME BACK"}</p>
        <h1>{registering ? "Create your account" : "Sign in to your portal"}</h1>
        <p className="muted">
          {registering
            ? "Build your profile and start exploring internship opportunities."
            : "Continue to your internships, applications, and profile."}
        </p>

        <form className="form-stack" onSubmit={submit}>
          {registering && (
            <label>
              Full name
              <input name="full_name" autoComplete="name" required maxLength={100} />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required maxLength={100} />
          </label>
          {registering && (
            <>
              <label>
                Phone
                <input name="phone" type="tel" autoComplete="tel" required maxLength={15} />
                <span className="field-note">Use a 10-digit Indian mobile number.</span>
              </label>
              <label>
                Course
                <select name="course" defaultValue="B.Tech CSE" required>
                  <option>B.Tech CSE</option>
                  <option>B.Tech IT</option>
                  <option>B.Tech ECE</option>
                  <option>B.Tech (Other)</option>
                  <option>BCA</option>
                  <option>MCA</option>
                  <option>B.Sc (CS/IT)</option>
                  <option>M.Tech</option>
                  <option>Other</option>
                </select>
              </label>
            </>
          )}
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={registering ? "new-password" : "current-password"}
              required
              maxLength={72}
            />
            {registering && <span className="field-note">At least 8 characters, including a letter and a number.</span>}
          </label>
          {registering && (
            <label>
              Confirm password
              <input name="confirm_password" type="password" autoComplete="new-password" required maxLength={72} />
            </label>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary button-wide" type="submit" disabled={busy}>
            {busy ? "Please wait..." : registering ? "Create account" : "Sign in"}
          </button>
        </form>

        <p className="auth-switch">
          {registering ? "Already registered?" : "New to the portal?"}{" "}
          <Link href={registering ? "/login" : "/register"}>
            {registering ? "Sign in" : "Create a student account"}
          </Link>
        </p>
      </section>
      <p className="auth-footer">A single place to manage internship applications and progress.</p>
    </main>
  );
}
