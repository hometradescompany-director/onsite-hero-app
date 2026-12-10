import { forwardRef, useRef, useState, type HTMLAttributes } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { previewAtlasGitLabSmoke, triggerAtlasGitLabSmoke } from '@/lib/gitlab-smoke.functions';

export interface GitLabSmokeCardProps extends HTMLAttributes<HTMLElement> {}
/** Internal Atlas operator control; never exported from the portable design library. */
export const GitLabSmokeCard = forwardRef<HTMLElement, GitLabSmokeCardProps>(function GitLabSmokeCard({ className, ...props }, ref) {
  const preview = useServerFn(previewAtlasGitLabSmoke);
  const trigger = useServerFn(triggerAtlasGitLabSmoke);
  const [confirmed, setConfirmed] = useState(false);
  const requestId = useRef<string | null>(null);
  const submitting = useRef(false);
  const previewMutation = useMutation({ retry: false, mutationFn: () => preview({}), onSuccess: () => { setConfirmed(false); requestId.current = null; triggerMutation.reset(); } });
  const triggerMutation = useMutation({ retry: false, mutationFn: async () => {
    if (submitting.current || !previewMutation.data?.proof || !confirmed) throw new Error('Preview and confirm the fixed target first.');
    submitting.current = true;
    requestId.current ??= crypto.randomUUID();
    try { return await trigger({ data: { requestId: requestId.current, proof: previewMutation.data.proof, confirmed: true } }); }
    finally { submitting.current = false; setConfirmed(false); }
  } });
  const busy = previewMutation.isPending || triggerMutation.isPending;
  const result = triggerMutation.data;
  return <section ref={ref} className={cn('m-4 rounded-xl border border-border bg-card p-4 space-y-3', className)} aria-label="GitLab hosted CI smoke" {...props}>
    <h2 className="font-semibold">GitLab hosted CI smoke</h2>
    <p className="text-sm text-muted-foreground">Manual owner/admin operator action only. One fixed private GitLab.com project, main ref, small Linux runner. No GitHub clone, schedules or retries.</p>
    <Button type="button" variant="outline" disabled={busy} onClick={() => previewMutation.mutate()}>Preview GitLab smoke</Button>
    {previewMutation.data && <div role="status" className="text-sm space-y-2">
      <p>{previewMutation.data.detail}</p>
      {previewMutation.data.ready && <p>Project {previewMutation.data.projectId} · ref {previewMutation.data.ref} · preview valid for five minutes.</p>}
    </div>}
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-primary focus-visible:outline focus-visible:outline-ring" checked={confirmed} disabled={busy || !previewMutation.data?.ready || !!result} onChange={e => setConfirmed(e.target.checked)} />I confirm one smoke pipeline on this fixed GitLab target.</label>
    <Button type="button" disabled={busy || !confirmed || !previewMutation.data?.ready || !!result} onClick={() => triggerMutation.mutate()}>Trigger GitLab smoke</Button>
    {result && <div role="status" className="rounded-lg border border-border p-3 text-sm space-y-2">
      <p className="font-medium">GitLab receipt: {result.state}</p>
      {'detail' in result ? <p>{result.detail}</p> : <>
        <p>Pipeline ID: {result.pipelineId ?? 'not acknowledged'} · HTTP {result.httpStatus ?? 'not acknowledged'}</p>
        {result.pipelineUrl && <a href={result.pipelineUrl} target="_blank" rel="noreferrer" className="underline text-primary break-all">Open GitLab pipeline {result.pipelineId}</a>}
        <p>Observed {result.observedAt}. Receipt history {result.auditRecorded ? 'recorded' : 'not acknowledged; do not repeat the trigger'}.</p>
        <p>{result.state === 'succeeded' ? 'GitLab reported success at this observation.' : result.state === 'unknown' ? 'Outcome unknown. GitLab may have accepted the request. Check GitLab before any new preview.' : 'Queued or accepted is not succeeded. Check the pipeline in GitLab for its final result.'}</p>
      </>}
    </div>}
    {(previewMutation.error || triggerMutation.error) && <p role="alert" className="text-sm text-destructive">{(previewMutation.error || triggerMutation.error)?.message}</p>}
    <p className="text-xs text-muted-foreground">Duplicate requests are retained in Atlas history. A global two-minute guard blocks concurrent submissions. Preview again only for an intentional new run; there is no automatic status polling.</p>
  </section>;
});
