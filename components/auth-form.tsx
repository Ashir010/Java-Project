"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

type Props = { mode: "login" | "admin-login" | "register" | "admin-register" };

export function AuthForm({ mode }: Props) {
  const registering = mode === "register" || mode === "admin-register";
  const adminRegister = mode === "admin-register";
  const adminLogin = mode === "admin-login";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const values = {
        ...Object.fromEntries(new FormData(event.currentTarget).entries()),
        ...(!registering && { role: adminLogin ? "ADMIN" : "STUDENT" }),
      };
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to continue.");
      window.location.assign(adminLogin || adminRegister ? "/admin/dashboard" : "/dashboard");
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
        <p className="eyebrow">
          {adminRegister ? "ADMINISTRATOR ACCOUNT" : registering ? "STUDENT ACCOUNT" : adminLogin ? "ADMINISTRATOR ACCESS" : "STUDENT ACCESS"}
        </p>
        <h1>
          {adminRegister
            ? "Administrator registration"
            : registering
              ? "Create your account"
              : adminLogin
                ? "Administrator sign in"
                : "Student sign in"}
        </h1>
        <p className="muted">
          {adminRegister
            ? "Create an administrator account using your invitation code."
            : registering
              ? "Build your profile and start exploring internship opportunities."
              : adminLogin
                ? "Sign in to review applications and manage internship listings."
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
          {mode === "register" && (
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
          {adminRegister && (
            <label>
              Invitation code
              <input name="invite_code" type="password" autoComplete="off" required maxLength={128} />
              <span className="field-note">Ask the site owner for an administrator invitation code.</span>
            </label>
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
            {busy ? "Please wait..." : adminRegister ? "Register" : registering ? "Create account" : "Sign in"}
          </button>
        </form>

        {mode === "register" ? (
          <p className="auth-switch">Already registered? <Link href="/login">Sign in</Link></p>
        ) : adminRegister ? (
          <p className="auth-switch">Already have an admin account? <Link href="/admin/login">Administrator sign in</Link></p>
        ) : adminLogin ? (
          <p className="auth-switch">
            <span>Are you a student? <Link href="/login">Student sign in</Link></span>
            <span>Have an invitation code? <Link href="/admin/register">Register an administrator account</Link></span>
          </p>
        ) : (
          <p className="auth-switch">
            <span>New to the portal? <Link href="/register">Create a student account</Link></span>
            <span>Administrator? <Link href="/admin/login">Administrator sign in</Link></span>
          </p>
        )}
      </section>
      <p className="auth-footer">A single place to manage internship applications and progress.</p>
    </main>
  );
}
