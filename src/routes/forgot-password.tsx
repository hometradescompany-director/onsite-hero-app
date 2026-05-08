import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Reset password — Home Trades Co" }] }),
  component: ForgotPage,
});

function ForgotPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    setSent(true);
  };

  return (
    <div className="min-h-screen grid place-items-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-semibold">Reset password</h1>
        </div>
        {sent ? (
          <div className="rounded-2xl border border-border bg-card p-5 text-sm text-center">
            Check your inbox for a password reset link.
            <div className="mt-4"><Link to="/login" className="underline text-xs">Back to sign in</Link></div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-elegant">
            <label className="block text-xs font-medium text-muted-foreground">Email
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-md bg-background border border-border px-3 py-2 text-sm" />
            </label>
            <button disabled={busy} className="w-full rounded-md gradient-primary text-primary-foreground font-semibold py-2.5 text-sm shadow-glow disabled:opacity-60">
              {busy ? "Sending…" : "Send reset link"}
            </button>
            <div className="text-center"><Link to="/login" className="text-xs text-muted-foreground hover:text-foreground">Back to sign in</Link></div>
          </form>
        )}
      </div>
    </div>
  );
}
