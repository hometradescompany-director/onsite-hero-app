#!/usr/bin/env python3
"""Explicit, retry-safe transport for reviewed AtlasChatTurnCapture/v0 envelopes.
No ChatGPT account scraping, credentials acquisition, or automatic source feed."""
import argparse
import hashlib
import json
import os
import sqlite3
import sys
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit
from datetime import datetime, timezone

MAX_TEXT=5*1024*1024
ROLES={"user","assistant","system","tool"}
def canonical(value):
    return json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(",",":"),allow_nan=False)
def hash_text(text):return hashlib.sha256(text.encode("utf-8")).hexdigest()
def validate(envelope):
    import re
    if not isinstance(envelope,dict):raise ValueError("Envelope must be an object")
    source=envelope.get("source")
    if not isinstance(source,dict) or source.get("provider")!="chatgpt":raise ValueError("Expected ChatGPT source")
    for key in ("accountRef","conversationRef","messageRef"):
        if not isinstance(source.get(key),str) or not re.fullmatch(r"[A-Za-z0-9._:-]{1,256}",source[key]):raise ValueError("Invalid opaque source identity")
    predecessor=source.get("previousMessageRef")
    if "previousMessageRef" not in source or (predecessor is not None and (not isinstance(predecessor,str) or not re.fullmatch(r"[A-Za-z0-9._:-]{1,256}",predecessor))):raise ValueError("Invalid predecessor")
    if source.get("identityStanding") not in ("source_native","caller_minted"):raise ValueError("Invalid identity standing")
    if envelope.get("role") not in ROLES:raise ValueError("Unsupported role")
    text=envelope.get("content")
    if not isinstance(text,str) or not 0<len(text.encode("utf-8"))<=MAX_TEXT:raise ValueError("Invalid content size")
    for key in ("occurredAt","observedAt"):
        value=envelope.get(key)
        if key=="occurredAt" and key in envelope and value is None:continue
        if not isinstance(value,str) or datetime.fromisoformat(value.replace("Z","+00:00")).tzinfo is None:raise ValueError("Invalid timestamp")
    # Reject arbitrary extra fields to prevent accidentally forwarding other data.
    if set(envelope)!={"source","role","content","occurredAt","observedAt"} or set(source)!={"provider","accountRef","conversationRef","messageRef","previousMessageRef","identityStanding"}:raise ValueError("Unexpected fields")
    return hash_text(canonical([source["provider"],source["accountRef"],source["conversationRef"],source["messageRef"],hash_text(text)]))
def validate_endpoint(endpoint):
    u=urlsplit(endpoint)
    if u.scheme!="https" or not u.hostname or u.username or u.password or u.query or u.fragment or u.path!="/api/public/hooks/chatgpt-provenance":
        raise ValueError("Use the exact HTTPS Atlas provenance receiver URL")
    return endpoint
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None
def request(endpoint,secret,envelope):
    # Never allow a redirect to forward the secret or private message bytes.
    req=urllib.request.Request(validate_endpoint(endpoint),data=canonical(envelope).encode(),headers={"Content-Type":"application/json","x-provenance-secret":secret},method="POST")
    opener=urllib.request.build_opener(NoRedirect())
    with opener.open(req,timeout=15) as r:
        if r.status!=202:raise ValueError("Unexpected HTTP status")
        data=r.read(131073)
        if len(data)>131072:raise ValueError("Oversized receipt")
        return json.loads(data)
def confirmed(response,envelope):
    if not isinstance(response,dict) or response.get("ok") is not True:return False
    r=response.get("receipt")
    if not isinstance(r,dict):return False
    return (r.get("kind")=="AtlasChatTurnCapture/v0"
      and r.get("eventName")=="self_provenance.chat_turn_captured"
      and r.get("eventEmission")=="recorded_or_duplicate"
      and r.get("source")==envelope["source"] and r.get("role")==envelope["role"]
      and r.get("contentSha256")==hash_text(envelope["content"])
      and r.get("contentSizeBytes")==len(envelope["content"].encode("utf-8"))
      and bool(r.get("custodyObjectPath")))
class Queue:
    def __init__(self,path):
        self.path=Path(path);self.path.parent.mkdir(parents=True,mode=0o700,exist_ok=True)
        self.db=sqlite3.connect(self.path,timeout=20)
        self.db.execute("CREATE TABLE IF NOT EXISTS queue (id TEXT PRIMARY KEY, envelope TEXT NOT NULL, state TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, receipt TEXT, error TEXT)")
    def enqueue(self,envelope):
        key=validate(envelope)
        with self.db:self.db.execute("INSERT OR IGNORE INTO queue(id,envelope,state) VALUES (?,?,'pending')",(key,canonical(envelope)))
        return key
    def ingest(self,stream):
        count=0
        for line in stream:
            if line.strip():self.enqueue(json.loads(line));count+=1
        return count
    def counts(self):return dict(self.db.execute("SELECT state,count(*) FROM queue GROUP BY state"))
    def deliver(self,endpoint,secret,limit=1,sender=request):
        validate_endpoint(endpoint)
        if not secret:raise ValueError("Missing explicitly provisioned ATLAS_PROVENANCE_SECRET")
        if not 1<=limit<=100:raise ValueError("Delivery batch must be 1–100")
        ok=0;failed=0
        for key,raw in self.db.execute("SELECT id,envelope FROM queue WHERE state='pending' ORDER BY rowid LIMIT ?",(limit,)).fetchall():
            envelope=json.loads(raw)
            try:
                response=sender(endpoint,secret,envelope)
                if not confirmed(response,envelope):raise ValueError("Receipt unconfirmed or mismatched")
                with self.db:self.db.execute("UPDATE queue SET state='confirmed', receipt=?, attempts=attempts+1, error=NULL WHERE id=?",(canonical(response["receipt"]),key))
                ok+=1
            except Exception as exc:
                # Store only exception type / HTTP status. Never echo response bodies or tokens.
                reason=f"HTTP {exc.code}" if isinstance(exc,urllib.error.HTTPError) else type(exc).__name__
                with self.db:self.db.execute("UPDATE queue SET attempts=attempts+1,error=? WHERE id=?",(reason,key))
                failed+=1
                break  # Preserve backlog and avoid retry storms.
        return {"confirmed":ok,"failed":failed,"queue":self.counts()}
def main():
    os.umask(0o077)
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--queue",required=True,help="Private SQLite file outside Git")
    s=p.add_subparsers(dest="cmd",required=True)
    i=s.add_parser("enqueue");i.add_argument("file",help="Reviewed JSONL; '-' for an explicitly supplied stream")
    s.add_parser("status")
    i=s.add_parser("deliver");i.add_argument("--endpoint",required=True);i.add_argument("--limit",type=int,default=1)
    args=p.parse_args();q=Queue(args.queue)
    try:
        if args.cmd=="enqueue":
            if args.file=="-":n=q.ingest(sys.stdin)
            else:
                with open(args.file,encoding="utf-8") as f:n=q.ingest(f)
            print(json.dumps({"processed":n,"queue":q.counts()}))
        elif args.cmd=="status":print(json.dumps(q.counts()))
        else:
            r=q.deliver(args.endpoint,os.environ.get("ATLAS_PROVENANCE_SECRET",""),args.limit)
            print(json.dumps(r));return int(bool(r["failed"]))
    finally:q.db.close()
if __name__=="__main__":
    try:sys.exit(main())
    except (ValueError,OSError,sqlite3.Error) as e:
        print("Stopped: "+type(e).__name__,file=sys.stderr);sys.exit(1)
