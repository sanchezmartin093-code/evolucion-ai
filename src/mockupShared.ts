/**
 * Puente puro compartido entre el plugin y el mockup (demo/E2E).
 * `npm run build` lo compila a mockup/shared.js como `window.EvolucionShared`,
 * así el mockup no reimplementa la lógica clínica de recorrida/pendientes/Planes.
 */
export {
  appendEvoExtras,
  buildEvoExtrasBlock,
  processingSignature,
} from "./core";
export {
  buildDonePendingHandoffBlock,
  concisePlanesFromPlan,
  ensureConciseHandoffPlanes,
  joinHandoffPlanes,
  stripPendingBlockFromPlanes,
  syncAfiliacionWithPatient,
  syncPatientWithAfiliacion,
} from "./handoff";
export { columnsEqual, diffColumns, hasChanges, pushHistory } from "./history";
export { estimateCostUsd, formatUsd } from "./pricing";
export {
  cleanRetrospectivePlan,
  condensePlan,
  groundingViolations,
  planOrientationViolations,
} from "./guardians";
