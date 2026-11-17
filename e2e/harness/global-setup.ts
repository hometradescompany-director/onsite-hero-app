import { spawn, type ChildProcess } from "node:child_process";
import { BASE_URL } from "./page";

async function reachable(url: string) {
  try {
    const r = await fetch(url, { redirect: "manual" });
    return r.status > 0;
  } catch {
    return false;
  }
}

/** Reuse a running dev server (the Lovable sandbox keeps :8080 up); otherwise start one. */
export default async function setup() {
  if (await reachable(BASE_URL)) return;
  const server: ChildProcess = spawn("bun", ["run", "dev"], { stdio: "inherit", env: process.env });
  const deadline = Date.now() + 120_000;
  while (!(await reachable(BASE_URL))) {
    if (Date.now() > deadline) {
      server.kill();
      throw new Error(`Dev server did not answer at ${BASE_URL} within 120s`);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return () => {
    server.kill();
  };
}
