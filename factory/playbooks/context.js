'use strict';
/**
 * Implementation Playbook: the creation context of a playbook (request.json "context"; factory/standards/playbooks/CREATION.md).
 * One pipeline for three contexts; only the amount of context differs:
 *   general    a fictional organization the AI proposes
 *   industry   an industry's context (experiences/<context>/profile/context.json when one exists)
 *   customer   customer-inspired: the customer's reusable profile (experiences/<slug>/profile/customer.json) shapes the scenario;
 *              its name, aliases and slug never appear in what the learner receives (D-P30, CUSTOMER-DEMO-88)
 *
 *   of(request)     { type, slug, profile, forms }   forms: the name forms to refuse (content/inspired.js), [] unless customer
 *   check(request)  { E, W }
 */
const fs = require('fs');
const PATHS = require('../platform/paths.js'), INSPIRED = require('../content/inspired.js');

const TYPES = ['general', 'industry', 'customer'];
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };

function of(q) {
  const c = (q && q.context) || null;
  if (!c) return { type: null, slug: null, profile: null, forms: [] };
  const profile = c.type === 'customer' && c.slug ? read(PATHS.customers(c.slug, 'customer.json')) : null;
  const forms = c.type === 'customer' ? INSPIRED.names({ name: profile && profile.name, aliases: (profile && profile.aliases) || [], slug: c.slug, extra: c.avoid || [] }) : [];
  return { type: c.type, slug: c.slug || null, profile, forms };
}

function check(q) {
  const E = [], W = [], c = q && q.context;
  if (c == null) return { E, W };
  if (!TYPES.includes(c.type)) E.push('request.json context.type: one of ' + TYPES.join(', '));
  if (c.type === 'customer') {
    if (!c.slug) E.push('request.json context.slug: the customer\'s profile (experiences/<slug>/profile/customer.json)');
    else if (!fs.existsSync(PATHS.customers(c.slug, 'customer.json'))) E.push('request.json context: no customer profile ' + c.slug + ' (experiences/' + c.slug + '/profile/customer.json): research the customer first (CUSTOMER-DEMO.md 2)');
    const x = of(q);
    if (x.forms.length && INSPIRED.find([{ where: 'id', text: q.id }], x.forms).length) E.push('request.json id "' + q.id + '" names the customer: a customer-inspired playbook\'s id never does (it is stored in the learner\'s browser)');
  }
  return { E, W };
}

module.exports = { of, check, TYPES };
