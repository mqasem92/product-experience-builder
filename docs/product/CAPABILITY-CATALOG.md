# Capability catalog

Type: reference

Every capability of the Product Experience Builder in one table per area. Details:
[../architecture/SOLUTION-GUIDE.md](../architecture/SOLUTION-GUIDE.md); usage: [../user/USER-GUIDE.md](../user/USER-GUIDE.md).
Update the row of a capability at each acceptance ([../project/DOCS.md](../project/DOCS.md)).

**Scope:** *shared* = used by guides and demos; *guide* = Interactive Product Guides only; *demo* = Presales Demos only.
**Maturity:** *accepted* = the user reviewed it; *accepted (implementation)* = the user accepted the implementation, quality acceptance follows in Phase 3; *built, awaiting acceptance* = implemented and tested, not yet reviewed;
*planned* = not built. Commands are `node factory/factory.js <command>`. Presales Demos and Interactive Guides are equally
important capabilities.

## Capture and import

| Capability | What it does | Scope | Maturity | Main command |
|---|---|---|---|---|
| Recording import | Turns a Product Experience Capture package (`.pxcap`), the only recording format, into a self-contained, offline recording; removes live links and scripts | shared | accepted | `import`, `inbox` |
| Recorded facts and author intent | Recorded actions, scroll positions, Focus Markers and notes feed Demos, Guides and Customer Demos | shared | accepted | `import`, `inbox` |
| Recording contract and validator | One normalized recording format; every import is validated before it reports success | shared | accepted | (inside `import`, `doctor`) |
| Provider-independent preview writer | Writes screen previews for any capture provider | shared | accepted | (inside `import`) |
| Authorization note | Records who permitted using a recording, in its provenance | shared | accepted | `import --authorization "…"` |
| Original storage and archive | Originals kept unchanged; packed, verified recording archive and restore | shared | accepted | `recording archive` |

## Evidence

| Capability | What it does | Scope | Maturity | Main command |
|---|---|---|---|---|
| Screen evidence | Deterministic, fingerprinted account of what is visible on each screen, with stable ids and transitions | shared | accepted | `reference <id>`, `guide build` |
| Selective evidence | Prints only some visits or matching lines for the AI | shared | accepted | `evidence` |
| Shared reach model | One visibility and scroll model for player, Studio and evidence | shared | accepted | (inside `check`) |

## Content, worlds and identity

| Capability | What it does | Scope | Maturity | Main command |
|---|---|---|---|---|
| Text engine and personalization | Whole-word, scoped replacement of captured text and images, with checks | shared | accepted | `customer build`, `guide compose build` |
| Business worlds (recording) | Maps every business value of a recording to one general world; consistency checks | guide | accepted | `world.js --recording <id> --check` |
| Customer worlds and business context | A customer's translations of general values, reused across guides | guide | accepted | `guide compose context` |
| Business identity and customer world v2 | Values keyed by product, world, asset and field (and organization scope); no reuse across identities | guide | accepted | `workspace migrate` (upgrade), `doctor` |
| Tenant isolation and organization scopes | A shared host is no evidence of one organization; identities, person placeholders and template worlds are shared only within a declared scope | shared | accepted | `recording organization` |
| Recorder-centred privacy | The recorder's identity, e-mail domain, organization and hosts, and real users shown as users, are replaced before the AI or a deliverable sees them; business content is never inspected; a privacy level per recording (cautious, trusted, extended) decides business e-mail addresses; one keep-list rule | shared | accepted (D-P32) | `guide discover --private-check --fix`, `recording privacy` |
| Business content quality | Lints generated names and descriptions against the asset, field and purpose | guide | accepted | (inside `guide build --check`) |
| Native-label rule | One rule for product-native labels, strict for guide validation, broad for classification | shared | accepted | (inside checks) |
| Customer demo id stability | A customer demo keeps its flow and step ids across rebuilds, moves and migration | demo | accepted | `customer build` |

## Knowledge and ecosystems

| Capability | What it does | Scope | Maturity | Main command |
|---|---|---|---|---|
| Knowledge Bases (optional) | Offline search of a product's official documentation, limited to an item's own products; installed, updated and rolled back from packages (Informatica and MuleSoft installed) | shared | accepted | `setup`, `knowledge` |
| Product classification | Products and services detected on import, confirmed by the user, kept once; library filter `--product`; cross-product items stored once; unknown and private applications need no preparation | shared | accepted (2026-12-11); real non-Informatica and cross-product validation pending | `import --products`, `recording classify` |
| Ecosystem registry | Ecosystems, products, official sources and Knowledge Bases as data; the engine names no vendor; built-in services of Informatica (27) and MuleSoft (33) discovered from their Knowledge Bases, with families and names, reviewed per Knowledge Base version (D-P33) | shared | accepted (2026-12-20) | `doctor`, `npm test` |
| Service registration by name | A service the registry lacks is registered when the user confirms a recording's products with its name; refused without one | shared | accepted (2026-12-20) | `import --products`, `recording classify` |
| Product concepts | Product understanding kept as versioned data in the installation, cited and stamped | guide | accepted | `doctor` |
| Product knowledge standard | How the AI combines the Knowledge Bases, web research and reasoning | shared | accepted | (skills) |

## Library

| Capability | What it does | Scope | Maturity | Main command |
|---|---|---|---|---|
| Reference Library | Searchable list of validated Demo and Guide References, with state and revision | shared | accepted | `library` |
| Library metadata and uses | AI-written metadata; what depends on a recording or reference | shared | accepted | `library meta`, `library uses` |
| Concept metadata | Optional concepts, creates, requires, roles per reference (fields exist; not yet filled) | guide | accepted | `library meta --check` |
| Item manifests | `manifest.json` per reference and output: what it needs in a workspace | shared | accepted | `doctor --fix` |
| Packed screen store and reference independence | Small lossless storage; a Guide Reference holds its own source | guide | accepted | `guide new`, `guide build` |

## Runtime and player

| Capability | What it does | Scope | Maturity | Main command |
|---|---|---|---|---|
| Demo experience | Offline presentation in the captured product: directional beacon, assisted cursor, anchored narration, chapter transitions, one template | demo | built, awaiting acceptance | `rebuild` |
| Guide runtime (Coach) | Interactive learner runtime: click the highlighted control to continue | guide | accepted | `guide build` |
| Studio (on request only) | Visual editor, built only when the user explicitly asks; edits saved as a separate layer with history | demo | accepted (implementation) | `studio <demo>` |
| Deep link | `<page>.html#step=<step id>` opens a demo or guide at a step; data-driven guide page types | shared | accepted | (in built pages) |
| Settle signals and incremental checks | Browser checks wait on the deliverable's own signals; stamps reuse passing results | shared | accepted | `check` |

## Interactive Product Guides

| Capability | What it does | Scope | Maturity | Main command |
|---|---|---|---|---|
| Task discovery and catalog | Finds the tasks and shared subtasks in a guide recording | guide | accepted | `guide discover`, `guide tasks` |
| Guide References | Validated, playable guide for one task, built once | guide | accepted | `guide new`, `guide build` |
| Guide intelligence | AI authoring of learning steps, content and anchors, with data-level checks | guide | accepted | `guide brief` |
| Composition | One guide from several references, with the user's approval of the plan; asks generic or customer-specific only when the request does not say it | guide | accepted | `guide compose …` |
| Business context and scenario continuity | One business story across a guide's tasks, generic or for a customer, whatever the product or recording order: tasks that build on each other share their entities in the order of time, or the build stops | guide | accepted | `guide compose context` |
| Guide lifecycle | Outputs list, refinement by plain words, history, rollback, archive (archive mirrors the workspace path) | guide | accepted | `guide outputs`, `guide output …` |
| Engine-recorded approvals | The engine records the user's approval with the verified items and revisions | shared | accepted | `approve` |

## Presales Demos

| Capability | What it does | Scope | Maturity | Main command |
|---|---|---|---|---|
| Reference Demos | Full faithful editable journey from a recording; AI story and narration | demo | accepted | `reference <id>` |
| AI refinement | Targeted narration and step improvements as a new edits revision | demo | accepted | `refine` |
| Customer demos | Independent personalized derivative with its own story and content map | demo | accepted | `customer pack`, `customer build` |
| Fast customer generation | A reference's screens are prepared once; builds reuse unchanged screens; `--check` shows what the screens will say (`check.md`) without a build | demo | accepted | `reference <id> --generate`, `customer build --check` |
| Flexible experience contexts | Demos for a customer, an industry, a business use case or a product; no customer required, no irrelevant questions | demo | accepted (implementation) | `customer pack` |
| Reference Intelligence | The author sees every screen, learns the capabilities, plans, writes and looks again; meaningful screens and product switches are explained, mechanical clicks stay silent; captured data stays as recorded; one independent review | demo | accepted | `reference <id>`, `reference <id> --check`, `reference <id> --review` |
| Presales Demo experience (V5) | One approved demo template: beacon, assisted cursor, narration cards, chapters, opening and completion | demo | accepted | `reference <id> --generate` |
| Product branding | The ecosystem's logo and accent, chosen automatically from the recorded web addresses, on the opening and completion pages of demos and guides; light, dark, offline | shared | accepted | every build |
| Demo generation modes | Standard (the complete reference, personalized) or Executive, Business, Technical (adapted points, highlights, words, coverage); needs and coverage in one demo brief; review of changes only | demo | accepted (implementation) | `customer pack`, `customer build`, `demo output review` |
| Adaptive demo discovery | Context, content, experience type and storytelling style as selectable questions, in that order; one brief to approve | demo | accepted | `customer library`, `approve` |
| Demo business content and worlds | Business-content checks, asset identities, one shared world per context, the first demo's mapping reused by the next, continuity in composed demos | demo | accepted (implementation); mapping reuse accepted, its time saving not yet measured | `customer build --check`, `customer adopt` |
| Demo output lifecycle | Find, show, history, natural-language refinement, rollback, archive, restore | demo | accepted (implementation) | `demo outputs`, `demo output` |
| Demo reference independence | References and demos keep their own packed screens; their recording can be archived | demo | accepted (implementation) | `reference --generate`, `recording archive` |
| Chapter identity and concepts | Permanent demo chapter ids and product concepts, the basis for Demo-to-Guide | demo | accepted (implementation) | `reference --generate` |
| Demo-to-Guide experiences (Explore How) | Related guides inside a demo, matched to its steps, in the customer's world; return to the exact demo state; one offline file | shared | accepted | `guide compose build`, `customer build` |
| Cross-reference composition | One demo from several references, with the user's approval | demo | accepted | `customer pack` |

## Workspace and platform

| Capability | What it does | Scope | Maturity | Main command |
|---|---|---|---|---|
| Two roots (installation and workspace) | Content is separate from the engine; updating the engine never touches it | shared | accepted | `init`, `FACTORY_WORKSPACE` |
| Lifecycle workspace organized by product (layout 3) | `workspace/` with `inbox/`, `library/<product>/`, `experiences/<context>/<product>/` (a context needs no customer), `archive/`; reversible migration from layout 2; the live workspace migrated on 2026-12-11 with a verified backup | shared | accepted (2026-12-11); real non-Informatica and cross-product validation pending | `init`, `workspace migrate` |
| Reference Bundles | Validated references as one masked, checked file; installed, updated and replaced without breaking existing demos and guides | shared | accepted | `sync`, `bundle` |
| Product Experience Hub | A private catalog of bundles and Knowledge Packages; distribution only | shared | accepted | (skill `bundle-management`) |
| One inbox sync | Everything that installs by itself, then what needs the user, then readiness | shared | accepted | `sync` |
| Logical ids | Items named independently of folder and machine | shared | accepted | `doctor` |
| Doctor | Checks layout, stored references, recordings, manifests, concepts | shared | accepted | `doctor` |
| Readiness summary | What is installed, what the library holds, what is waiting, the latest deliverables, the Capture version of the newest recording, what can be made and the next step; read-only, about a second | shared | accepted (2026-12-20) | `doctor --summary` |
| Safe updates of the Builder | Plan, one approval, apply and undo; local changes kept, product concepts merged by id and field, registered services kept, other files merged by Git; overlaps decided by the user; everything changed is archived first; older installations update with one command | shared | accepted | `update`, `update --undo` |
| Content from where it is published | The catalog of Knowledge Bases, Reference Bundles and Capture read from their public releases (versions, sizes, contents, counts); verified download and the usual installation; Capture in a fixed folder per browser | shared | accepted (implementation) 2026-12-20 | `get`, `get knowledge`, `get bundle`, `get capture` |
| Marketplace | On demand: the live Hub list with installed and downloadable content, multi-selection by number, product, type or "all", install and continue; missing references and Knowledge Bases checked on the Hub only when a request needs them | shared | accepted 2026-12-20 (D-P38) | skill `marketplace`, `get` |
| Installation and guided setup | With Claude Code installed, one pasted command per OS installs what else is missing and the Builder (home folder by default, never a second copy) and runs setup; Claude then guides Setup → Configure → Create in the same session: products, Knowledge Bases (searchable at once), Reference Bundles, Capture, the first deliverable; resumable | shared | accepted 2026-12-20 (D-P37) | `install.ps1`, `install.sh`, skill `getting-started`, `start` |
| Update notices | A quiet check at most once a day at session start (cached, non-blocking, silent offline); a newer announced version mentioned once | shared | accepted | `update --check` |
| Builder version and changelog | `CHANGES.md`: what's new for users and whether action is needed; its newest dated entry is the version | shared | accepted (2026-12-20) | `doctor --summary` |
| Layer rules and shared platform | Downward-only dependencies, one place for paths, caches, fingerprints | shared | accepted | `npm test` |
| Cache manager and telemetry | Budgeted derived cache; per-command run and AI usage records | shared | accepted | `cache`, `metrics` |
| Windows and macOS support | OS differences in one module | shared | accepted (2026-12-08) | `doctor` |

## CLI, orchestration and documentation

| Capability | What it does | Scope | Maturity | Main command |
|---|---|---|---|---|
| Single command line | `factory.js` is a thin dispatcher over command modules; `--json` on integration-facing commands | shared | accepted | `status --json` |
| Portable workflow orchestration | Gates in engine commands and client-neutral standards; Claude Code skills are a thin adapter | shared | accepted | (all commands) |
| Natural-language skills | new-recording, customer-demo, refine-demo, demo-library, interactive-guide, bundle-management, implementation-playbook | shared | accepted | (Claude Code) |
| Conversation standard and purpose of a request | One communication standard for every product workflow (COMMUNICATION.md); product use, development or an unrelated request decided from the request's purpose, a Builder change during product use chosen by the user first (INTENT-24 to INTENT-27; D-P34) | shared | accepted (2026-12-20) | (Claude Code) |
| Documentation governance | Four document types, doc lint, documentation map by audience, lessons absorbed into rules | shared | accepted | `npm test` |

## Planned (not built)

| Capability | What it would do | Scope | Maturity | Phase |
|---|---|---|---|---|
| Presales Demo validation and calibration | Fresh recordings; the demo lifecycle validated end to end | demo | planned | 3 |
| Multi-product validation | A second product (Salesforce and MuleSoft as candidates); a second machine, a Mac | shared | planned | 5 |
| Production Reference Library | The production library across products | shared | planned | 6 |
| Learning Paths | Guides organized by product, role, objective, sequence and prerequisites | guide | planned | backlog |
| Knowledge Assessment | Optional end-of-guide questions with feedback and links back to steps | guide | planned | backlog |
| Shared libraries | Libraries shared live across workspaces (today: Reference Bundles) | shared | planned | readiness only |
| MCP server for the builder, web application, additional capture providers | Other clients and other recorders over the existing contracts | shared | planned | readiness only |
