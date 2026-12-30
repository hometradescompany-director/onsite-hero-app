import { it } from "vitest";
import assert from "node:assert/strict";
import { requireNonstaffSession } from "./require-nonstaff-session.ts";

it("accepts a verified role-less account or ordinary user", async () => {
  await requireNonstaffSession(Response.json([]));
  await requireNonstaffSession(Response.json([{ role: "user" }]));
});

it("rejects privileged, mixed and unknown roles", async () => {
  for (const roles of [["staff"], ["admin"], ["user", "staff"], ["unknown"]]) {
    await assert.rejects(
      requireNonstaffSession(Response.json(roles.map((role) => ({ role })))),
      /user-only/,
    );
  }
});

it("rejects a failed lookup even with an empty array body", async () => {
  await assert.rejects(requireNonstaffSession(Response.json([], { status: 403 })), /HTTP 403/);
});

it("rejects invalid JSON, malformed results and incomplete rows", async () => {
  await assert.rejects(requireNonstaffSession(new Response("invalid")), SyntaxError);
  for (const rows of [null, {}, [null], [{}], [{ role: "user" }, { role: null }]]) {
    await assert.rejects(requireNonstaffSession(Response.json(rows)), /user-only/);
  }
});
