import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { GoogleSignInButton } from "@/features/auth/GoogleSignInButton";


export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create your HTC Hub account" },
      { name: "description", content: "Create an HTC Hub account to manage residential jobs, quotes, invoices and customers from one connected mobile workspace." },
      { property: "og:title", content: "Create your HTC Hub account" },
      { property: "og:description", content: "Sign up to run jobs, quotes, invoices and customer updates from one connected trades workspace." },
      { property: "og:url", content: "https://endless-technologies.tech/signup" },
    ],
    links: [{ rel: "canonical", href: "https://endless-technologies.tech/signup" }],
  }),
  component: SignupPage,
});

function SignupPage() {
  const nav = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/portal`,
        data: { full_name: fullName, phone },
      },
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Account created — signing you in");
    nav({ to: "/portal" });
  };

  return (
    <div className="min-h-screen grid place-items-center bg-background px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Home Trades Co</p>
          <h1 className="text-2xl font-semibold mt-1">Create account</h1>
          <p className="text-sm text-muted-foreground mt-1">Customer portal access</p>
        </div>
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-elegant">
          <label className="block text-xs font-medium text-muted-foreground">Full name
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-md bg-background border border-border px-3 py-2 text-sm" />
          </label>
          <label className="block text-xs font-medium text-muted-foreground">Email
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md bg-background border border-border px-3 py-2 text-sm" autoComplete="email" />
          </label>
          <label className="block text-xs font-medium text-muted-foreground">Phone (optional)
            <input value={phone} onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-md bg-background border border-border px-3 py-2 text-sm" autoComplete="tel" />
          </label>
          <label className="block text-xs font-medium text-muted-foreground">Password
            <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md bg-background border border-border px-3 py-2 text-sm" autoComplete="new-password" />
          </label>
          <button disabled={busy} className="w-full rounded-md gradient-primary text-primary-foreground font-semibold py-2.5 text-sm shadow-glow disabled:opacity-60">
            {busy ? "Creating…" : "Create account"}
          </button>
        </form>
        <div className="mt-3 flex items-center gap-3 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
        </div>
        <div className="mt-3">
          <GoogleSignInButton label="Sign up with Google" />
        </div>

        <div className="mt-4 text-center text-xs text-muted-foreground">
          Already have an account? <Link to="/login" className="hover:text-foreground underline">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
