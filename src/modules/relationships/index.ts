// Relationship engine — universal edges, attributes and cost history.
// Every module should reach for these before adding a new bespoke join
// table, column, or price field. See ../ARCHITECTURE.md for guidance on
// which shape (edge, attribute, cost, asset) to use for new data.
export * from "./types";
export * from "./semantics";
export { linkEntities, unlinkEntities, listRelated, listDependents } from "./lib/edges.functions";
export { setAttribute, listAttributes, findByAttribute } from "./lib/attributes.functions";
export { recordCost, listCostHistory, currentCost } from "./lib/costs.functions";
