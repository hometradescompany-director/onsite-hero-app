import json,time,urllib.request,subprocess,datetime
from pathlib import Path
root=Path('/tmp/browser/diamond-observation')
root.mkdir(parents=True, exist_ok=True)
revision=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
start=time.monotonic(); rows=[]
for i in range(16):
    remaining=start+i*60-time.monotonic()
    if remaining>0: time.sleep(remaining)
    t=time.monotonic(); stamp=datetime.datetime.now(datetime.timezone.utc).isoformat()
    try:
        request=urllib.request.Request('http://localhost:8080/more/diamond',method='HEAD')
        # Never follow redirects to external targets or consume bodies.
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self,*args): return None
        with urllib.request.build_opener(NoRedirect).open(request,timeout=10) as response: status=response.status
        result='reachable' if status==200 else 'unexpected_status'
    except Exception: status=None; result='transport_failure'
    rows.append(dict(mode='actual_read_only_observation',revision=revision,scenario='owned_preview_reachability',sequence=i,actual_observed_at=stamp,elapsed_seconds=round(time.monotonic()-start,3),latency_ms=round((time.monotonic()-t)*1000,3),expected='reachable',actual=result,status=status,refusal_reason=None,counters={'requests':i+1},evidence_gaps=['HEAD status cannot establish authorization or quote usability'],retention={'max_events':16,'ttl_hours':24}))
    (root/'actual-receipts.json').write_text(json.dumps(rows,indent=2))
print(json.dumps({'observations':len(rows),'elapsed_seconds':round(time.monotonic()-start,3),'failures':sum(r['actual']!='reachable' for r in rows),'revision':revision}))
