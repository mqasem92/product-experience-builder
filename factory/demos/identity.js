'use strict';
/**
 * A customer demo's identity (docs/contracts/workspace.md "Logical ids"). Its step ids, beacon ids and Studio edits derive
 * from the flow id, so the id is kept once it exists: moving or migrating the folder never changes it. A new demo derives
 * it from its stored location (logical id in layout 2, workspace path in layout 1).
 */
const sha = require('../platform/util.js').sha256;
const FLOW_ID = /^cust-[0-9a-f]{16}$/;
const flowId = (prevFlow, store) => (prevFlow && FLOW_ID.test(prevFlow.id || '') && prevFlow.id) || 'cust-' + sha(store).slice(0, 16);
const stepId = (flow, sourceStepId) => 'cs-' + sha(flow + ':' + sourceStepId).slice(0, 20);
module.exports = { FLOW_ID, flowId, stepId };
