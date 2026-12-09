'use strict';
/**
 * Product Experience Builder: the experience context of a Presales Demo (Phase 2B; factory/standards/demos/CUSTOMER-DEMO.md 1).
 * A demo is made for a customer, an industry, a business use case or a product's general capabilities; only the first
 * needs a customer. request.json:
 *   "experience": { "type": "customer" | "industry" | "use-case" | "product", "name": "Retail banking" }
 * Requests without it are customer requests (before Phase 2B). The context folder is experiences/<context>/; what is
 * known about it is in its profile/: customer.json (a customer) or context.json (any other context), and world.json.
 *
 *   of(request, out)     { type, name, slug, customer: bool, profile, file, world }; throws on an invalid request
 *   ensureProfile(x)     a non-customer context gets profile/context.json (kept when it exists)
 */
const fs = require('fs'), path = require('path');
const PATHS = require('../platform/paths.js'), { readJSON } = require('../platform/util.js');
const TYPES = ['customer', 'industry', 'use-case', 'product'];

function of(request, out) {
  const x = request.experience, k = PATHS.kindOf(out), slug = (k && k.stage === 'outputs' && k.owner) || null;
  if (x !== undefined && (!x || typeof x !== 'object')) throw new Error('request.json: "experience" is { "type", "name" }');
  const type = x ? x.type : request.customer || request.customer_name ? 'customer' : null;
  if (!type) throw new Error('request.json: say what the demo is for: "customer", or "experience": { "type": "industry | use-case | product", "name": "…" } (no customer is needed)');
  if (!TYPES.includes(type)) throw new Error('request.json: experience.type must be one of ' + TYPES.join(', '));
  if (type !== 'customer' && request.customer) throw new Error('request.json: a demo for a ' + type + ' names no customer (remove "customer" or use experience.type "customer")');
  if (type === 'customer' && x && !request.customer && !request.customer_name) throw new Error('request.json: a customer demo needs "customer": "customer:<slug>"');
  const name = (x && x.name) || request.customer_name || (request.customer ? PATHS.keyOf(request.customer).replace(/^.*[:/]/, '') : null);
  if (!name) throw new Error('request.json: experience.name missing');
  let profile = null;
  if (type === 'customer') profile = request.customer ? PATHS.resolveStored(request.customer) : null;
  else if (slug) profile = PATHS.customers(slug);
  if (type !== 'customer' && profile) {
    if (fs.existsSync(path.join(profile, 'customer.json'))) throw new Error('experiences/' + slug + '/ is the context of a customer: a demo for a ' + type + ' needs its own context folder');
    const c = readJSON(path.join(profile, 'context.json'));
    if (c && c.type !== type) throw new Error('experiences/' + slug + '/ is the context of a ' + c.type + ' ("' + c.name + '"): use another context folder');
  }
  const file = profile ? path.join(profile, type === 'customer' ? 'customer.json' : 'context.json') : null;
  const world = type === 'customer' ? (profile ? (PATHS.idOf(profile) || '').replace(/^customer:/, '') || null : null) : slug;
  return { type, name, slug, customer: type === 'customer', profile, file, world };
}
function ensureProfile(x) {
  if (x.customer || !x.file || fs.existsSync(x.file)) return;
  fs.mkdirSync(path.dirname(x.file), { recursive: true });
  fs.writeFileSync(x.file, JSON.stringify({ schema_name: 'experience-context', schema_version: '1', type: x.type, name: x.name, slug: x.slug, facts: [], assumptions: [], notes: '' }, null, 2) + '\n');
}
module.exports = { TYPES, of, ensureProfile };
