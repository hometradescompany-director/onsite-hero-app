import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";

import { HtcCard } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getOpenAiCredentialStatus,
  setOpenAiCredential,
} from "@/modules/secrets/openai-credential.functions";

/** Write-only owner form. The key is never read back, stored in the browser or shown. */
export function OpenAiKeyCard() {
  const qc = useQueryClient();
  const fetchStatus = useServerFn(getOpenAiCredentialStatus);
  const save = useServerFn(setOpenAiCredential);
  const [value, setValue] = useState("");
  const status = useQuery({ queryKey: ["openai-credential-status"], queryFn: () => fetchStatus(), retry: false });
  const mutation = useMutation({
    mutationFn: (key: string) => save({ data: { key } }),
    onSuccess: () => {
      toast.success("OpenAI key saved to Atlas's secret store.");
      qc.invalidateQueries({ queryKey: ["openai-credential-status"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save the key."),
    onSettled: () => setValue(""),
  });
  const s = status.data;

  return (
    <HtcCard className="p-4 space-y-3">
      <div className="flex items-center gap-2 font-medium">
        <KeyRound className="h-4 w-4" /> OpenAI key for companion chat
      </div>
      {status.isError ? (
        <p className="text-sm text-muted-foreground">Only owners and admins can manage this key.</p>
      ) : s ? (
        <p className="text-sm text-muted-foreground">
          {s.present ? `Stored (${s.source.replace("_", " ")}).` : "Not stored."} Cloud identity: {s.cloudIdentity}.
          {s.remainingAction ? ` ${s.remainingAction}` : ""}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Checking…</p>
      )}
      <form
        className="flex gap-2"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          if (value) mutation.mutate(value);
        }}
      >
        <Input
          type="password"
          name="openai-key-entry"
          autoComplete="new-password"
          spellCheck={false}
          aria-label="OpenAI API key"
          placeholder="sk-…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={status.isError || mutation.isPending}
        />
        <Button type="submit" disabled={!value || status.isError || mutation.isPending}>
          {mutation.isPending ? "Saving…" : "Save key"}
        </Button>
      </form>
    </HtcCard>
  );
}
