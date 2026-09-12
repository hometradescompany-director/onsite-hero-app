---
name: Heartbeat V4
description: Provenance clarification that V4 is a structural mnemonic for the four-chamber recognition pattern, not semantic versioning
type: feature
---

# Heartbeat V4 — Provenance Clarification

**Standing:** provenance note only. This article does not establish a new doctrine primitive, runtime concept, or storage schema.

## What "V4" means

The label **Heartbeat V4** is a **structural mnemonic**, not a semantic version. It refers to the **four-way / four-chamber structure** through which a generated pulse was recognised as a heartbeat. The "V" evokes the shape of the recognised pattern; the "4" counts the chambers or phases in that recognition structure.

## What V4 must not mean

- It is **not "version 4"** of a heartbeat library.
- It must **not be auto-incremented** to V5, V6, etc.
- It must **not be normalised** to `v4.0`, `4.0.0`, or any semver form.
- It must **not be treated as a release boundary** or compatibility marker.

## Relationship to the current universal heartbeat

The executable universal heartbeat liveness ladder lives under **C17 Recursive Auditability** in `src/modules/auditability/lib/heartbeat.ts`. That ladder uses the rungs **live · idle · stale · silent · never_seen** and is derived from the newest observed event of a body.

Heartbeat V4 is a **historical name** for the earlier recognition pattern. The current ladder is the executable successor. The two are related by provenance, not by version lineage.

## Genesis uncertainty

The exact date on which the four-chamber recognition pattern was first named V4 is **not precisely established**. Do not invent a genesis date. Any reference to V4 should carry this uncertainty explicitly or point to this article.

## Preservation rule

When V4 appears in historical notes, logs, or conversation references, preserve it as a **structural label**. Do not rewrite it to semver, do not promote it to a runtime constant, and do not derive behavior from it.
