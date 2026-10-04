#!/usr/bin/env python3
"""Parse the synthetic 90-day fixture books (.docx) into FixturePayload JSON.

Usage: python3 scripts/fixtures/parse-fixture-books.py <book.docx>... --out fixtures/parsed

Deterministic and read-only: it reads the Word XML, writes JSON files, and
touches no database. Column names in each record payload match the target
table (see src/modules/tenancy/ingestion/contract.ts TARGET_TABLE). Anything
the book does not state is left absent rather than invented.
"""
import json, re, sys, zipfile, hashlib, os
from datetime import datetime
from lxml import etree

NS = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
MANIFEST = {
    "TBP": ("TBP-90D-2026-05-01", "260501", "testbrush-painting", "TestBrush Painting & Decorating"),
    "TFP": ("TFP-90D-2026-05-01", "260502", "testflow-plumbing", "TestFlow Plumbing & Gas"),
    "TBM": ("TBM-90D-2026-05-01", "260503", "testbuilt-maintenance", "TestBuilt Property Maintenance"),
}


def lines_of(path):
    root = etree.fromstring(zipfile.ZipFile(path).read("word/document.xml"))
    out = []
    for el in root.find("w:body", NS):
        tag = etree.QName(el).localname
        if tag == "p":
            t = "".join(el.itertext()).strip()
            if t:
                out.append(("p", [t]))
        elif tag == "tbl":
            for r in el.findall(".//w:tr", NS):
                out.append(("r", ["".join(c.itertext()).strip() for c in r.findall("w:tc", NS)]))
    return out


def date(s):
    return datetime.strptime(s.strip()[:11], "%d %b %Y").strftime("%Y-%m-%d")


def money(s):
    return round(float(s.replace("$", "").replace(",", "").strip() or 0), 2)


def tables(lines, header0):
    """Yield (header, rows) for every table whose first header cell == header0."""
    i = 0
    while i < len(lines):
        kind, cells = lines[i]
        if kind == "r" and cells[0] == header0:
            header, rows, i = cells, [], i + 1
            while i < len(lines) and lines[i][0] == "r":
                rows.append(lines[i][1]); i += 1
            yield header, rows
        else:
            i += 1


CATEGORY = [("roof", "roofing"), ("gutter", "guttering"), ("plumb", "plumbing"), ("drain", "plumbing"),
            ("tap", "plumbing"), ("water", "plumbing"), ("gas", "plumbing"), ("hot", "plumbing"),
            ("feature wall", "feature_walls"), ("deck", "carpentry"), ("carpent", "carpentry"),
            ("door", "carpentry"), ("fence", "carpentry")]


def category(service):
    s = service.lower()
    for k, v in CATEGORY:
        if k in s:
            return v
    return "maintenance"


LEAD_STAGE = {"won": "won", "lost": "lost", "contacted": "contacted", "quoted": "quoted", "new": "new"}
QUOTE_STATUS = {"won": "accepted", "lost": "declined", "quoted": "sent", "contacted": "draft", "new": "draft"}
JOB_STATUS = {"completed": "completed", "invoiced": "completed", "paid": "completed", "scheduled": "scheduled",
              "in progress": "in_progress", "on hold": "on_hold", "blocked": "on_hold", "cancelled": "cancelled"}
INVOICE_STATUS = {"paid": "paid", "overdue": "overdue", "sent": "sent", "draft": "draft", "part paid": "deposit_paid",
                  "partially paid": "deposit_paid", "deposit paid": "deposit_paid"}
CHANNEL = {"sms": "sms", "email": "email", "call": "call", "phone": "call", "portal": "portal", "voicemail": "voicemail"}


def split_contact(c):
    m = re.match(r"^([0-9 ]{8,})?(.*)$", c.strip())
    phone = (m.group(1) or "").strip() or None
    email = (m.group(2) or "").strip() or None
    return phone, email if email and "@" in email else None


def split_address(a):
    m = re.match(r"^(.*?),\s*(.*?)\s+([A-Z]{2,3})\s+(\d{4})$", a.strip())
    if not m:
        return {"address_line1": a.strip()}
    return {"address_line1": m.group(1), "suburb": m.group(2), "state": m.group(3), "postcode": m.group(4), "country": "AU"}


def parse(path):
    lines = lines_of(path)
    text = "\n".join(" | ".join(c) for _, c in lines)
    prefix = re.search(r"Fixture ID:\s*([A-Z]{3})-90D", text).group(1)
    fixture_id, seed, slug, name = MANIFEST[prefix]
    recs = []
    add = lambda t, sid, payload, rel=None, at=None: recs.append(
        {"type": t, "source_id": sid, "occurred_at": at, "relationships": rel or {}, "payload": payload})

    cust_by_name, prop_of = {}, {}
    for _, rows in tables(lines, "ID"):
        for r in rows:
            if not r[0].startswith(prefix + "-C"):
                continue
            cid, cname, contact, prop, notes = (r + [""] * 5)[:5]
            phone, email = split_contact(contact)
            add("customer", cid, {"name": cname, "phone": phone, "email": email, "address": prop or None, "notes": notes or None})
            cust_by_name.setdefault(cname, cid)
            if prop:
                pid = cid.replace("-C", "-P", 1)
                prop_of[cid] = pid
                add("property", pid, split_address(prop))
                add("customer_property", cid.replace("-C", "-CP", 1), {"role": "owner", "is_primary": True},
                    {"customer_id": cid, "property_id": pid})

    # Leads (+ one quote per lead; the book numbers them in lockstep: L### <-> Q####).
    lead_cust = {}
    appendix = {}
    for _, rows in tables(lines, "Customer"):
        for r in rows:
            if len(r) >= 5 and r[1].startswith(prefix + "-L"):
                appendix[r[1]] = {"customer": r[0], "quote": r[2], "job": r[3], "invoice": r[4]}
    for _, rows in tables(lines, "Lead"):
        for r in rows:
            if len(r) < 7 or not r[0].startswith(prefix + "-L"): continue
            lid, created, cname, work, source, stage, est = r[:7]
            cid = appendix.get(lid, {}).get("customer") or cust_by_name.get(cname)
            lead_cust[lid] = cid
            st = stage.strip().lower()
            rel = {"customer_id": cid} if cid else {}
            if cid in prop_of:
                rel["property_id"] = prop_of[cid]
            add("lead", lid, {"title": work, "category": category(work), "stage": LEAD_STAGE.get(st, "new"),
                              "source": source, "value_estimate": money(est)}, rel, date(created))
            qid = appendix.get(lid, {}).get("quote") or f"{prefix}-Q{int(lid.split('-L')[1]):04d}"
            total = money(est)
            add("quote", qid, {"number": qid, "title": work, "category": category(work),
                               "status": QUOTE_STATUS.get(st, "draft"), "subtotal": round(total / 1.1, 2),
                               "tax": round(total - total / 1.1, 2), "total": total, "gst_rate": 10},
                dict(rel), date(created))

    # Jobs from job cards.
    job_quote, job_cust = {}, {}
    i = 0
    while i < len(lines):
        kind, cells = lines[i]
        m = re.match(rf"^({prefix}-J\d+) - (.+)$", cells[0]) if kind == "p" else None
        if m:
            jid, title = m.groups(); f = {}; i += 1
            while i < len(lines) and lines[i][0] == "r":
                c = lines[i][1]
                if len(c) >= 2: f[c[0]] = c[1]
                i += 1
            cm = re.search(rf"\(({prefix}-C\d+)\)", f.get("Customer", ""))
            cid = cm.group(1) if cm else None
            qid = f.get("Quote") if f.get("Quote", "").startswith(prefix) else None
            job_quote[jid], job_cust[jid] = qid, cid
            rel = {k: v for k, v in {"customer_id": cid, "quote_id": qid, "property_id": prop_of.get(cid)}.items() if v}
            sched = f.get("Scheduled", "")
            at = None
            if sched:
                try: at = datetime.strptime(sched[:17], "%d %b %Y %H:%M").strftime("%Y-%m-%dT%H:%M:00+10:00")
                except ValueError: at = date(sched) + "T00:00:00+10:00"
            add("job", jid, {"title": title, "category": category(title),
                             "status": JOB_STATUS.get(f.get("Status", "").strip().lower(), "scheduled"),
                             "scheduled_at": at, "address": f.get("Property") or None,
                             "description": f.get("Constraint / special case") or None}, rel, at)
            continue
        i += 1

    # Invoices + payments.
    inv_job = {}
    for _, rows in tables(lines, "Invoice"):
        for r in rows:
            if not r[0].startswith(prefix + "-INV"): continue
            iid, jid, _c, issued, due, total, paid, open_, state = r[:9]
            inv_job[iid] = jid
            cid = job_cust.get(jid)
            rel = {k: v for k, v in {"customer_id": cid, "quote_id": job_quote.get(jid), "property_id": prop_of.get(cid)}.items() if v}
            t = money(total)
            add("invoice", iid, {"number": iid, "status": INVOICE_STATUS.get(state.strip().lower(), "sent"),
                                 "subtotal": round(t / 1.1, 2), "tax": round(t - t / 1.1, 2), "total": t,
                                 "balance_due": money(open_), "due_date": date(due)}, rel, date(issued))
    for _, rows in tables(lines, "Payment"):
        for r in rows:
            if len(r) < 7 or not r[0].startswith(prefix + "-PAY"): continue
            pid, d, iid, _j, amt, method, ref = r[:7]
            add("payment", pid, {"amount": money(amt), "method": method, "reference": ref,
                                 "is_deposit": ref.endswith("-DEP"), "paid_at": date(d) + "T12:00:00+10:00"},
                {"invoice_id": iid}, date(d))

    # Messages (section 9 full log; per-week channel tables are duplicates of it).
    sec9 = text.split("9. Full communication log", 1)[1].split("10. Evidence", 1)[0]
    n = 0
    for row in sec9.splitlines():
        c = [x.strip() for x in row.split(" | ")]
        if len(c) < 6 or not re.match(r"^\d{2} [A-Z][a-z]{2} 2026$", c[0]): continue
        n += 1
        d, jid, _cn, ch, direction, body = c[:6]
        sid = f"{prefix}-MSG{n:04d}"
        cid = job_cust.get(jid)
        rel = {k: v for k, v in {"job_id": jid, "customer_id": cid}.items() if v}
        add("message", sid, {"channel": CHANNEL.get(ch.lower(), "sms"), "direction": "outbound" if direction.upper() == "OUT" else "inbound",
                             "body": body, "occurred_at": date(d) + "T09:00:00+10:00", "source": f"fixture:{fixture_id}",
                             "external_id": sid, "dedup_hash": hashlib.sha256(f"{fixture_id}:{sid}".encode()).hexdigest(),
                             "attachments": []}, rel, date(d))

    # Photo evidence (metadata only; no bytes exist).
    for _, rows in tables(lines, "Job"):
        for r in rows:
            if len(r) == 5 and r[0].startswith(prefix + "-J") and r[2].lower().endswith(".jpg"):
                jid, kind, fname, cap, note = r
                add("photo_evidence", f"{prefix}-PH-{fname.rsplit('.', 1)[0]}",
                    {"entity_kind": "job", "file_name": fname, "file_type": "image/jpeg", "category": kind,
                     "caption": note, "file_url": f"fixture-absent://{fixture_id}/{fname}"}, {"entity_id": jid}, date(cap))

    # Time entries (typed absence downstream; carried so counts reconcile).
    n = 0
    for header, rows in tables(lines, "Date"):
        if header[:3] != ["Date", "Job", "Staff"]: continue
        for r in rows:
            if len(r) < 6: continue
            n += 1
            add("time_entry", f"{prefix}-TE{n:04d}", {"job": r[1], "staff": r[2], "start": r[3], "end": r[4],
                                                     "hours": float(r[5]), "note": r[6] if len(r) > 6 else None}, {}, date(r[0]))

    return {"fixture_id": fixture_id, "source_name": name, "source_file": os.path.basename(path), "source_seed": seed,
            "period_start": "2026-05-01", "period_end": "2026-07-31", "synthetic": True,
            "business": {"slug": slug, "name": name}, "records": recs}


if __name__ == "__main__":
    args = sys.argv[1:]
    out = args[args.index("--out") + 1] if "--out" in args else "fixtures/parsed"
    books = [a for a in args if a.endswith(".docx")]
    os.makedirs(out, exist_ok=True)
    for b in books:
        p = parse(b)
        dest = os.path.join(out, p["fixture_id"] + ".json")
        with open(dest, "w") as fh:
            json.dump(p, fh, indent=1, ensure_ascii=False)
        counts = {}
        for r in p["records"]:
            counts[r["type"]] = counts.get(r["type"], 0) + 1
        print(dest, json.dumps(counts))
