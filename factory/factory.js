#!/usr/bin/env node
'use strict';

/**
 * Product Experience Builder — the Factory Engine command. Thin layer over the existing tools; the user talks to
 * Claude Code, Claude Code runs these. Nothing is ever deleted: set-aside files go to archive/.
 *
 * Workspace layout: factory/platform/paths.js (default workspace/: inbox/, library/, experiences/<context>/; layout 1 still read).
 *
 *   status [--json]                recordings, references, customer demos, inbox; edits and build state
 *   inbox                          classify inbox/demos/ and inbox/guides/: install exported Studio edits automatically
 *                                  (newest revision, previous archived, demo rebuilt); list recordings and look files waiting
 *   import <file> [--id x] [--demo|--guide] [--authorization "…"]   recording → recordings/{demos,guides}/<id>/ (captures, original flow,
 *                                  playback demo); the inbox subfolder gives the kind, a file elsewhere needs --demo or
 *                                  --guide; verified, then the original file moves to recordings/<kind>/<id>/original/
 *   reference <id> [--blind|--with-source]       prepare the Reference Demo of a demo recording: screen evidence →
 *                                  references/demos/<id>/_internal/intelligence
 *   reference <id> --check         while authoring: validate story.json and knowledge.json, nothing is written
 *   reference <id> --generate      after AI authoring: validate and build references/demos/<id>/
 *   context <id> [<folder>]        optional supporting documents for a recording (also detected automatically in a
 *                                  context/ folder next to the HARs): kept in recordings/<kind>/<id>/context/; for a demo
 *                                  recording the text is extracted for the AI author and enriches an existing reference
 *   refine <demo> [scope]          refinement brief (scope: --missing | --steps 3,4 | --chapter 2 | --targets | --request "…")
 *   refine <demo> --apply          apply the AI's refinement.json as a new edits revision and rebuild
 *   library [--brief] [--demos|--guides] ["<words>"]   the Reference Library: validated Demo and Guide References, searchable
 *   customer library | pack <dir> | build <dir> | adopt <dir>    customer demo tools (factory/standards/demos/CUSTOMER-DEMO.md)
 *   look <appearance-file> <demo>  save a look (accent, light or dark) into a demo's edits and rebuild
 *   rebuild <name|all>             demo.html from the saved edits (no AI, no regeneration)
 *   studio <demo>                  the Studio (studio.html) of one demo; only when the user asks to edit by hand
 *   demo outputs ["<words>"] [--json]   experience demos (experiences/<context>/demos/…): search, status, revision
 *   demo output show|history <dir> · rollback <dir> --to rNNN · refine <dir> --request "…" | --apply [--check] | --discard
 *                                  · archive <dir> · restore <archived dir>   (factory/demos/outputs.js)
 *   check <name|path> … [--size WxH] [--focus] [--jobs N]   technical browser check of built demos, Guide References
 *                                  and composed guides (read-only; one pass per target, targets in parallel)
 *   evidence <guide id|reference|path> [--visits a-b] [--find "words"]   selective evidence for AI authors: the visits'
 *                                  sequence, transitions and screen items only (factory/evidence/excerpt.js; demos and guides)
 *   metrics [--since YYYY-MM-DD] [--last N] | metrics note --agent <label> --tokens N --seconds S [--purpose "…"]
 *                                  run telemetry (.metrics/runs.jsonl): time per command, repeated checks, AI usage
 *   knowledge                      optional product documentation (a Knowledge Engine; knowledge/ecosystems.json):
 *                                  install or update from the workspace's inbox/knowledge/ (verified, then archived); else status
 *   tidy [--apply] [--clear-cache] list (or archive) development and review leftovers; show the .cache/ size;
 *        [--originals]           compress uncompressed original HARs in recordings/ and archive/ (lossless .har.gz,
 *                                  verified); --originals: only that
 *   guide brief <id> [--update-source]   G2 authoring brief of a Guide Reference (source.json: recording + steps):
 *                                  pins the evidence, writes _internal/authoring/brief.md + signals.json (GUIDING.md)
 *   guide build <id> [--check] [--update-source]   Guide Reference references/guides/<id>/ → guide.html with the
 *                                  Coach Guide Template; screens read from its guide recording; validates the learner
 *                                  layer (coverage, groups, content choices, targets); a changed source stops the build
 *   guide outputs ["<words>"] [--json]   guide outputs (experiences/<context>/guides/…): search, status, references, revision (GLC)
 *   guide output show [--json]|history <dir> · rollback <dir> --to rNNN · refine <dir> --request "…" [--task n]… [--steps a..b]
 *                                  | refine <dir> --apply [--check] | --discard   (factory/guides/outputs.js)
 *   guide output archive <dir> | restore <archived dir>   set a whole output aside in archive/<date>/<its workspace path>, or back
 *   init [<folder>] [--use]        a new empty workspace (layout 2: inbox, library, experiences; default workspace/) and an environment check;
 *                                  --use records it in factory.local.json (docs/contracts/workspace.md)
 *   doctor [--json]                check the workspace: layout, stored references resolve, recordings, concepts
 *   workspace migrate [--apply] [--json]   move a layout 1 workspace to layout 2 (logical ids); without --apply a dry run
 *   approve <folder> --statement "<the user's words>" [--json]   record the user's approval of a guide output plan or a
 *                                  customer demo selection, with the items and revisions the engine verified (factory/cli/approve.js)
 *   capture login                  optional Capture Assistant: log in to Navattic yourself in a normal browser window
 *   capture "<editor URL>" --id x --demo|--guide [--reference] [--authorization "…"]   authorized Navattic flow → validated HAR in
 *                                  inbox/demos/<id>.har (--demo: showcase a capability) or inbox/guides/ (--guide: teach
 *                                  a task); one of them is required; --reference (implies --demo): then import it and
 *                                  prepare the reference, as for any recording
 *
 * <name> is any unique part of a demo's folder path, e.g. "stc", "emirates-nbd/steward", "ref-poc-15step".
 */

// Thin dispatcher: the command groups live in factory/cli/ (common.js = shared helpers and the parsed command line).
const { cmd, pos, opt, die } = require('./cli/common.js');
const M = require('./platform/metrics.js');
if (cmd && cmd !== 'metrics') M.start(cmd, pos, opt);   // one telemetry record per command (W1); scripts add their phases

const GROUP = { status: 'workspace', inbox: 'workspace', tidy: 'workspace', cache: 'workspace', recording: 'workspace', library: 'workspace', check: 'workspace', evidence: 'workspace', metrics: 'workspace',
  import: 'demos', reference: 'demos', context: 'demos', refine: 'demos', customer: 'demos', look: 'demos', rebuild: 'demos', studio: 'demos', demo: 'demos',
  guide: 'guides', knowledge: 'knowledge', capture: 'capture', approve: 'approve', init: 'setup', doctor: 'setup', workspace: 'setup' };
if (!Object.hasOwn(GROUP, cmd)) die('usage: factory.js status | library [--brief] [--demos|--guides] [\"<words>\"] | guide discover|tasks|plan|decide|new|refine|brief|build|compose|outputs|output | inbox | import <file> [--id x] [--demo|--guide] | reference <id> [--blind|--check|--generate] | context <id> [<folder>] | refine <demo> [scope] [--apply] | customer library|pack|build [<folder>] [--check] | look <file> <demo> | rebuild <name|all> | studio <demo> | demo outputs|output | check <name|path> … [--size WxH] [--focus] [--jobs N] | evidence <guide|reference> [--visits a-b] [--find words] | metrics [--since d] [--last n] | metrics note --agent x --tokens n --seconds s | knowledge | tidy [--apply] [--clear-cache] [--originals] | capture login | capture "<url>" --id x --guide|--demo [--reference] [--authorization "…"] | approve <folder> --statement "<the user\'s words>" | init [<folder>] [--use] | doctor [--fix] [--json] | workspace migrate [--apply] [--json]');
if (cmd !== 'cache') { try { require('./platform/cache.js').begin(); } catch (e) { /* cache protection is best effort */ } }   // active operation: never evicted under it
require('./cli/' + GROUP[cmd] + '.js').commands[cmd]();
// shared cache manager: keep every cache type within its budget after any command (least recently used first)
if (cmd !== 'cache') process.on('exit', () => { try { require('./platform/cache.js').enforce(); } catch (e) { /* never fails a command */ } });
