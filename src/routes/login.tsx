import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth/AuthProvider";
import { GoogleSignInButton } from "@/features/auth/GoogleSignInButton";

import { toast } from "sonner";

function safeNext(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  // Only same-origin, single-slash absolute paths. Reject "//host", "/\host"
  // (protocol-relative in browsers), backslashes, control chars and any
  // scheme-bearing value.
  if (!/^\/[^/\\]/.test(value)) return undefined;
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return undefined;
  try {
    const url = new URL(value, "https://internal.invalid");
    if (url.origin !== "https://internal.invalid") return undefined;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return undefined;
  }
}


export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in to HTC Hub" },
      { name: "description", content: "Sign in to HTC Hub to view your jobs, quotes, invoices, properties and customer activity across the connected trades spine." },
      { property: "og:title", content: "Sign in to HTC Hub" },
      { property: "og:description", content: "Access your jobs, quotes, invoices and customer activity in HTC Hub." },
      { property: "og:url", content: "https://endless-technologies.tech/login" },
    ],
    links: [{ rel: "canonical", href: "https://endless-technologies.tech/login" }],
  }),
  validateSearch: (s: Record<string, unknown>): { next?: string } => ({ next: safeNext(s.next) }),
  component: LoginPage,
});

function LoginPage() {
  const nav = useNavigate();
  const { next } = Route.useSearch();
  const { user, isStaff, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      if (next) {
        window.location.href = next;
        return;
      }
      nav({ to: isStaff ? "/atlas" : "/portal" });
    }
  }, [user, isStaff, loading, nav, next]);


  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Welcome back");
  };

  return (
    <div className="min-h-screen grid place-items-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Home Trades Co</p>
          <h1 className="text-2xl font-semibold mt-1">Sign in</h1>
          <p className="text-sm text-muted-foreground mt-1">Tradies and customers</p>
        </div>
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-elegant">
          <label className="block text-xs font-medium text-muted-foreground">Email
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md bg-background border border-border px-3 py-2 text-sm" autoComplete="email" />
          </label>
          <label className="block text-xs font-medium text-muted-foreground">Password
            <div className="relative mt-1">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-md bg-background border border-border pl-3 pr-10 py-2 text-sm"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>
          <button disabled={busy} className="w-full rounded-md gradient-primary text-primary-foreground font-semibold py-2.5 text-sm shadow-glow disabled:opacity-60">
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div className="mt-3 flex items-center gap-3 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
        </div>
        <div className="mt-3">
          <GoogleSignInButton />
        </div>

        <div className="mt-4 flex justify-between text-xs text-muted-foreground">
          <Link to="/signup" className="hover:text-foreground">Create account</Link>
          <Link to="/forgot-password" className="hover:text-foreground">Forgot password?</Link>
        </div>
      </div>
    </div>
  );
}
