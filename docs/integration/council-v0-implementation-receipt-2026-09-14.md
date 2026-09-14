# Council/v0 — implementation receipt, 2026-09-14

Decision actor: Jarrod Cobb. Continuing steward: Endless Technologies.
Receipt: `PROM-COUNCIL-2026-09-14`. Seed record: `seed.council-v0`.

Council/v0 is an advisory table inside Atlas where several seats answer the
same bounded question in one shared, provenance-preserving transcript.

## Non-equivalence

Council/v0 is **not** `seed.ethical-review-panel` and **not**
`seed.mythic-senate`. Neither is activated, reinterpreted or narrowed by this
work; both keep their existing standing. The Ethical Review Panel remains
`unresolved_but_guarded` with no independent record; the Mythic Senate remains
deferred. Council/v0 was authorised separately, on its own evidence.

## Seat standing at this head

| Seat | Standing | Basis |
|---|---|---|
| gemini | **live** | Lovable AI Gateway chat path already used elsewhere in Atlas; model `google/gemini-3-flash-preview`; requires `LOVABLE_API_KEY` (presence read by name, value never read into code, logs or transcript). Reads `unavailable` when that configuration is absent. |
| codex | declared | Identity record only (`agent.copilot`, past contributions). No OpenAI/Codex transport exists in this repository. |
| copilot | declared | Identity record and observed GitHub-side runs. No Atlas-side invocation transport exists. |
| lovable | declared | `LOVABLE_API_KEY` authenticates the model gateway only. Routing models is not convening the build agent, so this seat is not marked live. |
| astra | declared, unbound | The name was declared by the steward. Atlas does not infer which vendor or model it means. |
| luna | declared, unbound | As above. |
| terra | declared, unbound | As above. |
| victor | declared, unbound | As above. |

Nothing in this pass guessed a binding. Every unbound seat is a typed absence
carrying the question that would resolve it.

## Bounds enforced in code

- Only a seat resolved `connected` may reach a network call; every other seat
  is refused before transport and its turn is structurally forced to `refused`.
- One call per seat per round; rounds 1 and 2 only.
- Output ceiling (`MAX_OUTPUT_TOKENS`) and request timeout
  (`REQUEST_TIMEOUT_MS`); no tools, no function calling.
- A provider failure is recorded as a failed turn on that seat alone; the other
  seats' replies are preserved. Agreement is never computed — `roundOutcome`
  returns `consensus: null` by construction.
- Context fan-out is built explicitly per seat, bounded in characters and
  inspectable. There is no implicit shared memory: round 2 sees round 1 only
  because round 1 appears in the fan-out.
- Every turn records session, round, order, parent turn, timestamp, outcome and
  the binding, provider and model in force at the time it spoke.

## What a seat at this table cannot do

Repository writes, branches, commits, pushes or pull requests; deployment,
publication or infrastructure change; security actions including Diamond
probes; data mutation in any registry, table or event stream; impersonation of
any human, steward or decision actor; spending beyond existing Cloud budget
controls; promotion, activation or reinterpretation of any deferred seed.

## Held

No GitHub write in this pass — Lovable is ahead of GitHub and the histories
have diverged; this work is repo-shaped for the next reconciliation. No
publication, no deployment, no new credentials.
