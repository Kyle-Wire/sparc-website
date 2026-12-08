"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Route } from "next";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { SITE_URL } from "@/lib/brand";
import { safeNext } from "@/lib/safe-redirect";
import { authErrorText } from "@/lib/auth/auth-error";

export function LoginForm({ mode }: { mode: "signin" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "/account");

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [state, setState] = React.useState<"idle" | "submitting" | "confirm-sent" | "error">("idle");
  const [error, setError] = React.useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("submitting");
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`,
            data: { full_name: fullName.trim() },
          },
        });
        if (error) throw error;
        // The old "request access" notification (/api/account/request-demo) is
        // no longer sent: an account is now simply where a buyer's reports live.
        if (!data.session) {
          setState("confirm-sent");
          return;
        }
        router.push(next as Route);
        router.refresh();
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push(next as Route);
        router.refresh();
      }
    } catch (err) {
      setError(authErrorText(err, mode));
      setState("error");
    }
  }

  if (state === "confirm-sent") {
    return (
      <div className="card" style={{ padding: 28, textAlign: "center" }}>
        <div className="kicker" style={{ justifyContent: "center" }}>confirm your email</div>
        <h2 style={{ fontSize: 22, fontWeight: 700, margin: "12px 0 8px" }}>Check your inbox.</h2>
        <p style={{ color: "var(--ink-2)", fontSize: 14, lineHeight: 1.55, margin: 0 }}>
          We sent a confirmation link to <strong>{email}</strong>. Click it to activate your account, then sign in.
        </p>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 28 }}>
      <div className="kicker">{mode === "signup" ? "create your account" : "sign in"}</div>
      <h2 style={{ fontSize: 20, fontWeight: 700, margin: "10px 0 16px" }}>
        {mode === "signup" ? "Make an account for your reports" : "Welcome back"}
      </h2>
      <form onSubmit={submit}>
        {mode === "signup" && (
          <>
            <label className="label" htmlFor="lg-your-name-optional">Your name (optional)</label>
            <input id="lg-your-name-optional"
              className="input"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              maxLength={200}
            />
            <label className="label" htmlFor="lg-email" style={{ marginTop: 12 }}>Email</label>
          </>
        )}
        {mode === "signin" && <label className="label" htmlFor="lg-email">Email</label>}
        <input id="lg-email"
          className="input"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
        />
        <label className="label" htmlFor="lg-password" style={{ marginTop: 12 }}>Password</label>
        <input id="lg-password"
          className="input"
          type="password"
          required
          minLength={mode === "signup" ? 8 : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
        />
        <button
          type="submit"
          className="btn btn-accent"
          style={{ width: "100%", justifyContent: "center", marginTop: 14 }}
          disabled={state === "submitting"}
        >
          {state === "submitting"
            ? mode === "signup" ? "Creating account…" : "Signing in…"
            : mode === "signup" ? "Create account" : "Sign in"} <span className="arrow">→</span>
        </button>
      </form>

      {error && <p style={{ color: "var(--crimson)", marginTop: 12, fontSize: 13 }}>{error}</p>}
      {mode === "signin" && (
        <p style={{ marginTop: 14, fontSize: 13, textAlign: "center" }}>
          <Link href="/login/forgot" style={{ color: "var(--ink-2)" }}>Forgot your password?</Link>
        </p>
      )}
    </div>
  );
}
