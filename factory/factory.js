#!/usr/bin/env node
'use strict';

/**
 * Product Experience Builder — the Factory Engine command. Thin layer over the existing tools; the user talks to
 * Claude Code, Claude Code runs these. Nothing is ever deleted: set-aside files go to archive/.
 *
 * Workspace layout: factory/platform/paths.js (default workspace/: inbox/, library/<product>/, experiences/<context>/<product>/; older layouts still read).
 *
 *   status [--json]                recordings, references, customer demos, inbox; edits and build state
 *   inbox                          classify inbox/demos/ and inbox/guides/: install exported Studio edits automatically
 *                                  (newest revision, previous archived, demo rebuilt); list recordings and look files waiting
 *   import <file> --products "<product>:<service>,…" [--id x] [--demo|--guide] [--authorization "…"]   recording →
 *                                  library/<product>/recordings/{demos,guides}/<id>/ (captures, original flow, playback demo); without
 *                                  --products: the detected products and services, for the user to confirm (nothing imported);
 *                                  several products: "a:x; b" → cross-product; an unknown application: "<new id>=<Name>"; the inbox subfolder gives the kind, a file elsewhere needs --demo or
 *                                  --guide; verified, then the original file moves to recordings/<kind>/<id>/original/
 *   reference <id> [--blind|--with-source]       prepare the Reference Demo of a demo recording: screen evidence →
 *                                  references/demos/<id>/_internal/intelligence
 *   reference <id> --check         while authoring: validate story.json and knowledge.json, nothing is written
 *   reference <id> --generate      after AI authoring: validate and build references/demos/<id>/
 *   context <id> [<folder>]        optional supporting documents for a recording (also detected automatically in a
 *                                  context/ folder next to the .pxcap): kept in recordings/<kind>/<id>/context/; for a demo
 *                                  recording the text is extracted for the AI author and enriches an existing reference
 *   refine <demo> [scope]          refinement brief (scope: --missing | --steps 3,4 | --chapter 2 | --targets | --request "…")
 *   refine <demo> --apply          apply the AI's refinement.json as a new edits revision and rebuild
 *   recording list | classify <id> [--products "…"] | archive|restore|verify <id> | organization …   recordings; classify shows or
 *                                  corrects the products and services of a recording, and moves what was made from it;
 *                                  privacy <id> trusted|cautious|extended --statement "…" records the user's decision on its privacy level
 *   library [--brief] [--demos|--guides] [--product <id>] ["<words>"]   the Reference Library: validated Demo and Guide References, searchable
 *   customer library | prepare <reference> | pack <dir> | build <dir> [--check [--part k]] | adopt <dir> | find <dir> ["<words>"] [--shown] [--screen S<n>] | fix <dir> <corrections.json>    customer demo tools (factory/standards/demos/CUSTOMER-DEMO.md)
 *   look <appearance-file> <demo>  save a look (accent, light or dark) into a demo's edits and rebuild
 *   rebuild <name|all>             demo.html from the saved edits (no AI, no regeneration)
 *   studio <demo>                  the Studio (studio.html) of one demo; only when the user asks to edit by hand
 *   demo outputs ["<words>"] [--json]   experience demos (experiences/<context>/<product>/demos/…): search, status, revision
 *   demo output show|history <dir> · rollback <dir> --to rNNN · refine <dir> --request "…" | --apply [--check] | --discard
 *                                  · archive <dir> · restore <archived dir>   (factory/demos/outputs.js)
 *   check <name|path> … [--size WxH] [--focus] [--jobs N]   technical browser check of built demos, Guide References
 *                                  and composed guides (read-only; one pass per target, targets in parallel)
 *   evidence <guide id|reference|path> [--visits a-b] [--find "words"]   selective evidence for AI authors: the visits'
 *                                  sequence, transitions and screen items only (factory/evidence/excerpt.js; demos and guides)
 *   metrics [--since YYYY-MM-DD] [--last N] | metrics note --agent <label> --tokens N --seconds S [--purpose "…"]
 *                                  run telemetry (.metrics/runs.jsonl): time per command, repeated checks, AI usage
 *   knowledge                      Knowledge Bases (official product documentation, optional): installs the packages in the workspace's
 *                                  inbox/knowledge/ (verified, then archived) and shows what is installed
 *   knowledge rollback <id> [--to N] | search "<words>" --for <item> | read <reference> --for <item>   (factory/cli/knowledge.js)
 *   sync                           everything waiting in the inbox: installs Knowledge Packages and Reference Bundles, lists recordings, says what is ready
 *   bundle list | inspect <bundle> [--preview] | create <id> [--items a,b] [--add a] [--remove b] [--title "…"] [--after N] [--reviewed]
 *          | import [<bundle>] [--replace all|a,b | --keep] | approve <bundle> | reviewed <bundle> | retire <bundle> | delete <bundle>
 *          | remove <installed bundle> [--keep] [--delete] | restore <bundle>     Reference Bundles (factory/cli/bundles.js; docs/user/BUNDLE-GUIDE.md);
 *                                  what changes something shows its plan first and needs --approve <code> --statement "<the user's words>"
 *   library remove <reference> [--delete] | library restore <reference>   take a reference out of the library (archived) or back (D-P29)
 *   tidy [--apply] [--clear-cache] list (or archive) development and review leftovers; show the .cache/ size;
 *   guide brief <id> [--update-source]   G2 authoring brief of a Guide Reference (source.json: recording + steps):
 *                                  pins the evidence, writes _internal/authoring/brief.md + signals.json (GUIDING.md)
 *   guide build <id> [--check] [--update-source]   Guide Reference references/guides/<id>/ → guide.html with the
 *                                  Coach Guide Template; screens read from its guide recording; validates the learner
 *                                  layer (coverage, groups, content choices, targets); a changed source stops the build
 *   guide outputs ["<words>"] [--json]   guide outputs (experiences/<context>/<product>/guides/…): search, status, references, revision (GLC)
 *   guide output show [--json]|history <dir> · rollback <dir> --to rNNN · refine <dir> --request "…" [--task n]… [--steps a..b]
 *                                  | refine <dir> --apply [--check] | --discard   (factory/guides/outputs.js)
 *   guide output archive <dir> | restore <archived dir>   set a whole output aside in archive/<date>/<its workspace path>, or back
 *   setup                          after cloning or updating: installs what this installation needs, then waiting knowledge packages
 *   init [<folder>] [--use]        a new empty workspace (layout 3: inbox, library/<product>, experiences; default workspace/) and an environment check;
 *                                  --use records it in factory.local.json (docs/contracts/workspace.md)
 *   doctor [--json]                check the workspace: layout, stored references resolve, recordings, concepts
 *   update [--check|--apply …|--undo]   the Builder's own updates: plan, apply the approved plan, undo; --check: is a newer version available
 *   get [knowledge|bundle <id> | capture <browser>]   what can be installed (from the published releases) and its verified download and installation
 *   workspace migrate [--apply | --undo] [--json]   move an older workspace to the current layout; without --apply a dry run
 *   approve <folder> --statement "<the user's words>" [--json]   record the user's approval of a guide output plan or a
 *                                  customer demo selection, with the items and revisions the engine verified (factory/cli/approve.js)
 *
 * <name> is any unique part of a demo's folder path, e.g. "stc", "emirates-nbd/steward", "ref-poc-15step".
 */

// Thin dispatcher: the command groups live in factory/cli/ (common.js = shared helpers and the parsed command line).
const { cmd, pos, opt, die } = require('./cli/common.js');
const M = require('./platform/metrics.js');
if (cmd && cmd !== 'metrics') M.start(cmd, pos, opt);   // one telemetry record per command (W1); scripts add their phases

const GROUP = { status: 'workspace', inbox: 'workspace', tidy: 'workspace', cache: 'workspace', recording: 'workspace', library: 'workspace', check: 'workspace', evidence: 'workspace', metrics: 'workspace',
  import: 'demos', reference: 'demos', context: 'demos', refine: 'demos', customer: 'demos', look: 'demos', rebuild: 'demos', studio: 'demos', demo: 'demos',
  guide: 'guides', knowledge: 'knowledge', methodology: 'methodology', playbook: 'playbooks', bundle: 'bundles', sync: 'bundles', approve: 'approve', setup: 'setup', init: 'setup', doctor: 'setup', workspace: 'setup', update: 'update', get: 'get', start: 'start' };
if (!Object.hasOwn(GROUP, cmd)) die('usage: factory.js status | library [--brief] [--demos|--guides] [--product <id>] [\"<words>\"] | library remove|restore <reference> [--delete] | guide discover|tasks|plan|decide|new|refine|brief|build|compose|outputs|output | inbox | import <file> --products \"<product>:<service>,…\" [--id x] [--demo|--guide] | recording list|classify|archive|restore|verify|organization | reference <id> [--blind|--check|--generate] | context <id> [<folder>] | refine <demo> [scope] [--apply] | customer library|prepare|pack|build|adopt|find [<folder>] [--check] ["<words>" --shown] | look <file> <demo> | rebuild <name|all> | studio <demo> | demo outputs|output | check <name|path> … [--size WxH] [--focus] [--jobs N] | evidence <guide|reference> [--visits a-b] [--find words] | metrics [--since d] [--last n] | metrics note --agent x --tokens n --seconds s | methodology [list] | methodology show|check [<id>] | playbook new|plan|prepare|pack|check|merge|build|uses|outputs|output … | knowledge [rollback <id> | search "<words>" --for <item> | read <ref> --for <item>] | tidy [--apply] [--clear-cache] | approve <folder> --statement "<the user\'s words>" | setup | init [<folder>] [--use] | doctor [--fix] [--json] | workspace migrate [--apply|--undo] [--json] | update [--check] [--apply --to <commit> --approve <code> --statement "…" [--prefer new|mine]] [--undo [--force]] | get [--json] | get knowledge|bundle <id> | get capture <browser> [--folder <path>]');
// reference bundles (library/bundle.js): an interrupted installation is taken back; an experience whose reference was replaced keeps using the
// version it was made from (--latest: the current one from now on; --pinned: its own again)
{ const fs = require('fs'), path = require('path'), PATHS = require('./platform/paths.js'), lib = path.join(PATHS.ROOT, 'library');
  if (fs.existsSync(path.join(lib, '.installing.json')) && require('./library/bundle.js').recover()) console.log('An interrupted bundle import was taken back; import it again.');
  if (PATHS.LAYOUT === 3 && !process.env.FACTORY_EXPERIENCE && fs.existsSync(lib) && fs.readdirSync(lib).some(p => fs.existsSync(path.join(lib, p, PATHS.RETAINED)))) {
    const B = require('./library/bundle.js'), dir = B.experienceOf(process.argv.slice(3));
    if (dir) { if (opt.latest || opt.pinned) { const no = B.follow(dir, !!opt.latest); if (no) die(no); } if (PATHS.retainedOf(dir)) { process.env.FACTORY_EXPERIENCE = dir; PATHS.keepTo(dir); } }
  } }
if (cmd !== 'cache') { try { require('./platform/cache.js').begin(); } catch (e) { /* cache protection is best effort */ } }   // active operation: never evicted under it
require('./cli/' + GROUP[cmd] + '.js').commands[cmd]();
// shared cache manager: keep every cache type within its budget after any command (least recently used first)
if (cmd !== 'cache') process.on('exit', () => { try { require('./platform/cache.js').enforce(); } catch (e) { /* never fails a command */ } });
