// Atlas Gateway — public module surface.
export * from "./types";
export {
  capabilityLabel, isCapabilityActive, matchCapability, refuseMissingCapability,
  isSealedSubject, SEALED_SUBJECT_KINDS, isProhibitedProposalKind,
  PROHIBITED_PROPOSAL_KINDS, assessProposalRisk,
} from "./lib/capability";
export {
  listGatewayClients, registerGatewayClient, setGatewayClientStatus,
  grantGatewayCapability, revokeGatewayCapability,
  issueGatewayToken, revokeGatewayToken,
  listGatewayTraffic, listGatewayProposals, listComponentReceipts, reviewGatewayProposal,
} from "./lib/admin.functions";
export { REGISTRY } from "./registry";
