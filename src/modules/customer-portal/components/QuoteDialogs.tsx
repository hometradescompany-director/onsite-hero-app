// Accept / Request-changes / Decline dialogs for the quote portal.
// Extracted from portal.quote.$publicToken.tsx.
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  requestPortalChanges, issuePortalOtp, acceptPortalQuote, declinePortalQuote,
} from "@/modules/customer-portal/lib/quote-portal.functions";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { CheckCircle2 } from "lucide-react";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

export function RequestChangesDialog({ open, onClose, token, onDone }: {
  open: boolean; onClose: () => void; token: string; onDone: () => void;
}) {
  const [name, setName] = useState(""); const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const fn = useServerFn(requestPortalChanges);
  const mut = useMutation({
    mutationFn: () => fn({ data: { token, name, email, message } }),
    onSuccess: onDone,
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Request changes</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></Field>
          <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} /></Field>
          <Field label="What would you like changed?">
            <Textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} />
          </Field>
          {mut.error && <p className="text-xs text-destructive">{(mut.error as Error).message}</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={mut.isPending || !name || !email || !message} onClick={() => mut.mutate()}>Send request</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AcceptDialog({ open, onClose, token, onDone }: {
  open: boolean; onClose: () => void; token: string; onDone: () => void;
}) {
  const [stage, setStage] = useState<"identity" | "code">("identity");
  const [name, setName] = useState(""); const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const issueFn = useServerFn(issuePortalOtp);
  const acceptFn = useServerFn(acceptPortalQuote);
  const issueMut = useMutation({
    mutationFn: () => issueFn({ data: { token, email } }),
    onSuccess: () => { setStage("code"); },
  });
  const acceptMut = useMutation({
    mutationFn: () => acceptFn({ data: {
      token, name, email, otp,
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : null,
    }}),
    onSuccess: onDone,
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{stage === "identity" ? "Confirm your identity" : "Enter your code"}</DialogTitle>
        </DialogHeader>
        {stage === "identity" ? (
          <>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                We'll issue a 6-digit code to confirm this acceptance. Our team can read it to you
                over the phone if it doesn't reach your inbox.
              </p>

              <Field label="Full name"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></Field>
              <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} /></Field>
              {issueMut.error && <p className="text-xs text-destructive">{(issueMut.error as Error).message}</p>}
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button disabled={issueMut.isPending || !name || !email} onClick={() => issueMut.mutate()}>
                Send code
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                We've notified the team that {email} requested a code. If you haven't received it,
                call us and we'll read it to you — it expires in 15 minutes.
              </p>

              <Field label="Code">
                <Input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric" maxLength={6} className="tracking-[0.4em] text-center text-lg" />
              </Field>
              {acceptMut.error && <p className="text-xs text-destructive">{(acceptMut.error as Error).message}</p>}
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setStage("identity")}>Back</Button>
              <Button
                className="gradient-primary text-primary-foreground"
                disabled={acceptMut.isPending || otp.length !== 6}
                onClick={() => acceptMut.mutate()}
              >
                <CheckCircle2 className="h-4 w-4 mr-2" /> Accept quote
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function DeclineDialog({ open, onClose, token, onDone }: {
  open: boolean; onClose: () => void; token: string; onDone: () => void;
}) {
  const [stage, setStage] = useState<"identity" | "code">("identity");
  const [name, setName] = useState(""); const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [otp, setOtp] = useState("");
  const issueFn = useServerFn(issuePortalOtp);
  const fn = useServerFn(declinePortalQuote);
  const issueMut = useMutation({
    mutationFn: () => issueFn({ data: { token, email } }),
    onSuccess: () => { setStage("code"); },
  });
  const mut = useMutation({
    mutationFn: () => fn({ data: {
      token, reason, name, email, otp,
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : null,
    }}),
    onSuccess: onDone,
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{stage === "identity" ? "Decline quote" : "Enter your code"}</DialogTitle>
        </DialogHeader>
        {stage === "identity" ? (
          <>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                This will lock the quote. A new revision can be issued if you change your mind.
                We'll issue a 6-digit code to confirm it's you.
              </p>
              <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></Field>
              <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} /></Field>
              <Field label="Reason">
                <Textarea rows={4} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} />
              </Field>
              {issueMut.error && <p className="text-xs text-destructive">{(issueMut.error as Error).message}</p>}
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button
                disabled={issueMut.isPending || !name || !email || !reason.trim()}
                onClick={() => issueMut.mutate()}
              >
                Send code
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                We've notified the team that {email} requested a code. If you haven't received it,
                call us and we'll read it to you — it expires in 15 minutes.
              </p>
              <Field label="Code">
                <Input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric" maxLength={6} className="tracking-[0.4em] text-center text-lg" />
              </Field>
              {mut.error && <p className="text-xs text-destructive">{(mut.error as Error).message}</p>}
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setStage("identity")}>Back</Button>
              <Button
                variant="destructive"
                disabled={mut.isPending || otp.length !== 6}
                onClick={() => mut.mutate()}
              >
                Decline quote
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
