import { assessDeploymentSurface } from "../../src/modules/diamond";
const origin = process.argv[2]!;
const v = await assessDeploymentSurface({
  origin,
  actors: { operatorUserId: "00000000-0000-0000-0000-000000000001", agentId: "atlas-agent/prepub", operatorRoles: ["owner"] },
});
console.log(JSON.stringify({ origin: v.origin, readiness: v.readiness, reason: v.reason,
  blockers: v.blockers, advisories: v.advisories.map(a=>({p:a.probeId,s:a.severity})),
  results: v.results.map(r=>({p:r.probeId,o:r.outcome,st:r.status,obs:r.observation})), refusals: v.refusals }, null, 1));
