> **Status (2026-12-20):** historical. Section 4 (privacy and data classification, the numbered review) is superseded by D-P32 (L-191, L-192). Sections 5 and 6 (self-service registration, guide continuity) are open items in the ROADMAP backlog, not scheduled.

# Plan: shared privacy classification, self-service product and service registration, guide continuity

Type: plan (standalone; not yet part of the project documentation)
Status: **agreed, implementation deferred** until the Implementation Playbook P4 is completed, accepted and merged.
Prepared: 2026-12-19 · Basis: `main` at `fd5df88` (read-only assessment), Playbook branch `feature/implementation-playbook` (base `572a468` + uncommitted P4 work).
Line references below are valid at `fd5df88`; re-check them after the P4 merge.

When resuming: read sections 1–3 (why and what was decided), then section 9 (resume checklist). Sections 4–8 are the design and phases.

---

## 1. Background: what triggered this
A colleague tested the Builder with an Informatica Data Profiling recording and reported four findings. The assessment of the actual
implementation (not the documentation) found:

| # | Finding | Classification | Root cause (evidence) |
|---|---|---|---|
| 1 | Technical column names (`primary_care_physician`, `insurance_plan`, `blood_type`) were replaced with synthetic user names (`mchen`, `rpatel`) | **Confirmed defect**, guide path only | `factory/content/privacy.js:22`: the "user name" shape `/^[a-z][a-z0-9._-]{4,}$/` matches every lowercase identifier (also `varchar`, `string`, `integer`, `null_count`); Title Case labels ("Blood Type") match the "person name" shape. Only the person-context gate protects them; the "picker" rule (`privacy.js:82`) makes a whole screen a person context when any table label contains "email"/"user name" plus another word (e.g. a `patient_email \| String \| 98%` row). `--private-check --fix` (`factory/guides/tasks.js:159`, `fixMap`) maps flagged values automatically from `POOL`; the check prints values masked (`tasks.js:333`), the outline refuses to print while values are uncovered (`tasks.js:346`) and TASKS-6 forbids opening the evidence, so nobody can review before mapping. `audit.native` only protects product labels, not data values. **Missing product knowledge did not cause it**: neither `privacy.js` nor `tasks.js` reads concepts or the Knowledge Base. |
| 2 | Comma-separated values in one keep entry were not recognised individually | **Confirmed inconsistency** | Privacy keep: exact text only (contract `docs/contracts/recording.md` "Privacy"; test `factory/test/tasks-world.test.js:55`). World keep: `keepTexts()` (`factory/content/world.js:186`) splits short comma lists; but `factory/guides/guide.js:665` and `:684` read the same World keep list unsplit. Guide context keep `{text, why}` splits business entries (`factory/guides/context.js:68`); customer customization keep is `{ref, reason}`. A keep entry that matches nothing is silently ignored. |
| 3 | The four-task catalog was replaced with a single-task catalog to obtain one continuous guide in addition to the four individual guides | **Workflow misuse; capability exists**, plus one real gap | Intended: four Guide References (each `guide.html` is the individual guide, COMPOSITION-9) + one composed guide (`guide compose`, interactive-guide skill); a `collection` mode also exists (`factory/guides/build-composed.js:278`). Likely reasons: the new-recording skill never hands over to composition and the interactive-guide skill says "Not for new Guide References from recordings"; composition felt heavy (plan, approval, context when tasks build on each other, COMPOSITION-34); the steps between tasks are `unassigned` (TASKS-11) and are absent from a composed guide (a genuine continuity gap). The workaround changed the catalog revision (references report an upstream change, `factory/library/library.js:76`), invalidated the Task Discovery confirmation (`factory/guides/auto.js:31`) and removed the task relations composition reads (`factory/guides/compose.js:38`). |
| 4 | Data Profiling was not recognised as a service | **Confirmed architectural gap** | Services are recognised only by an exact page-title segment match against registered service names (`factory/capture/classify.js:31`). A new service under a built-in ecosystem needs a change to `knowledge/ecosystems.json` in the repository: the workspace registry cannot add services to a built-in ecosystem (`factory/platform/ecosystems.js:42`). An unregistered service is accepted silently at confirmation, but `concepts.check` cannot attribute Knowledge Base sources to it (`factory/knowledge/concepts.js:59` via `ofProduct`). Without a confirmed service, `products.services()` (`factory/library/products.js:50`) falls back to **all** services of the ecosystem (isolation leak: CDGC, Customer 360 … concepts and native labels applied to a Data Profiling recording). Installing a Knowledge Base updates nothing in the Builder besides the index. |

### Knowledge architecture today (as implemented)
- **Built-in registry** `knowledge/ecosystems.json` (repo): ecosystems with hosts, services (`products`), names, brand, `product_name_words`, official sources.
- **Workspace registry** `library/ecosystems.json`: private applications only (new ecosystems, their hosts); written by `import --products "id=Name"`; carried by bundles (`factory/library/bundle.js:397`).
- **Classification** `<recording>/_internal/classification.json`: products and services detected from hosts and page titles, confirmed by the user; everything else derives from it (`factory/library/products.js`).
- **Product concepts** `knowledge/products/<product>/concepts.json` (installation) or `library/<id>/concepts/<service>/` (private apps): written lazily by the AI after the Task Discovery Review (PRODUCT-DOCS 5); sources must come from the product's own Knowledge Base.
- **Knowledge Bases** (`knowledge/bases/`, from PEK packages): used only through AI authoring (the "scope" line in task outlines, guide and demo briefs, compose and customer packs, refinement requests: `factory/platform/knowledge.js` `scope()`), never by intake, classification, privacy or deterministic validation (validators use concepts only).
- An **entirely new product** is already self-service (named at import, registered privately, a Knowledge Base with the same id is picked up automatically). A **new service under a known ecosystem** is not.

### Knowledge package metadata observed (installed, read-only)
- **Informatica v3**: 57 documents; collections are product families ("Cloud Common Services", "Data Governance and Catalog", "Data Marketplace", "Integration Cloud", "Master Data Management"). Services appear as **document-title prefixes** ("Cloud Data Integration – October 2026 – Mappings", "Data Ingestion and Replication – …", "Multidomain MDM SaaS – …", "Supplier 360 SaaS – …", "Reference 360 – …") and filename codes (CDI, CMI, DGC, DMP …). Standalone Data Profiling documentation was missing (only CDGC "Data Profiling for Assets"); the owner is expanding this Knowledge Base.
- **MuleSoft v2**: 4,140 pages; ~230 fine-grained collections, mostly "… Connector", "… Module", policies and industry pages; a minority are products (API Manager, Exchange, Runtime Manager, CloudHub 2.0, Anypoint Code Builder, Composer, RPA …). Documents carry URLs (`docs.mulesoft.com/<area>/…`).
- Index: `index.sqlite`, `meta.schema_version = 2`, tables `documents (title, name, url …)`, `document_locations (collection)`. `kb.json` carries manually curated `aliases`. The `kb` CLI has no document-listing command. Node 24's built-in `node:sqlite` reads the index read-only without any dependency.
- Recorded page titles name the service as a segment ("Data Governance and Catalog | …", "… | Data Marketplace", "Administrator | Users"); the registry's `product_name_words` (cloud, saas, informatica, idmc) normalise "Cloud Data Governance and Catalog" to "Data Governance and Catalog".

---

## 2. Goals and principles
- Privacy detection, technical identifier protection, private mapping and keep handling are **shared Builder capabilities**, reusable by Demos, Guides, Implementation Playbooks and future experiences; each experience applies a small **policy**.
- Preserve **both** privacy and the authenticity of captured product content. Replacement needs positive person evidence; protection is never removed on the basis of naming shape alone.
- Adding a product or service requires **no code change and no manual JSON editing**; reliable cases are automatic, ambiguity is asked once, in a step that already exists.
- Entirely within PEB: **no change to PEK or the knowledge package format**, no new publishing duties.
- Product-agnostic: no vendor names in engine code; ecosystem specifics remain data.
- Proportionate: reuse existing modules, formats and confirmation steps; no speculative features.

---

## 3. Decisions (owner, 2026-12-19)
| ID | Decision |
|---|---|
| **D1** | Shared privacy classifier with **experience-specific policies**. Demos: **automatically protect recorder identity; report and review potential person names** (never replaced without a decision). Guides: replace confirmed persons. |
| **D2** | **Technical naming patterns alone never exempt a value from privacy protection.** A technical-looking value is exempt only with corroborating evidence; otherwise it stays protected (unprinted, gated) until reviewed. |
| **D3** | Service registration: **automatic discovery with registration on use**, entirely within PEB, no PEK or package-format change. |
| **D4** | Registration on use must also work for **Implementation Playbook methodologies created without recordings**. |
| **D5** | The initial built-in registry is prepared from the **latest available knowledge packages** at implementation time (the Informatica Knowledge Base is being expanded now: re-derive, do not reuse the v3 observations as final). |
| **D6** | Bridging steps: include recorded transitions when they are **relevant and necessary for journey continuity**, by **contextual judgement**, not by gap length alone. |
| **D7** | Timing: **no implementation until P4 is completed, accepted and merged.** |
| **D8** | Keep lists: one shared semantics; review decisions recorded by number so the engine writes exact texts. |
| **D9** | Knowledge Base install derives a **candidate vocabulary**, never registrations by itself (no bulk registration of connectors/modules/families). |

---

## 4. Architecture A: shared privacy and data classification

### 4.1 One classifier
`privacy.classify(evidence, screens, opts)` (in `factory/content/privacy.js`, which is already the shared module) assigns every candidate value one class.
Precedence top-down: stronger evidence wins; **identity evidence always wins over technical evidence**.

| Class | Evidence required | Demos | Guides |
|---|---|---|---|
| **Recorder identity** | Today's `detect()` rules (login e-mail, user menu, greeting, avatar, internal hostnames, derived user name forms) | Replace automatically | Replace automatically |
| **Known person form** | A derived form (`formsOf`) of a mapped or identified person, an e-mail local part | Replace (same identity) / review (other people) | Replace |
| **Product label** | Today's evidence (tabs, headings, breadcrumbs, column headers, repeated controls, UI words) **plus concept `native` labels** of the recording's own services | Never replaced | Never replaced |
| **Technical identifier (corroborated)** | Technical shape (snake_case, camelCase, dotted, digits in identifiers, data-type vocabulary) **and at least one corroborating signal**: (a) the value's column/list holds several values of the same technical shape (peer consistency) under a non-person header; (b) a structural context that lists data structures (a column header such as "Column", "Field", "Attribute", "Data Type"); (c) a concept of the recording's services with `naming: technical` or `code` for the asset type or field shown; (d) the value is also a recorded technical asset name elsewhere in the evidence | Not replaced; reported "kept by rule" with its evidence | Not replaced; reported "kept by rule" with its evidence |
| **Person (confident)** | Person context **and** person shape **and** no product or corroborated-technical evidence | **Report and review** (D1) | Replace (synthetic, today's `POOL`/`fixMap`) |
| **Uncertain** | Everything else in a person context, **including shape-only technical values (D2)** | Review | Review; **stays masked and gates discovery until decided** (today's gate, `tasks.js:346`) |

Rule changes inside the classifier:
- The **picker** rule requires a genuine column header ("User Name", "E-mail", "Full Name" …), not any table label containing the words.
- The technical rule exempts **only with corroboration** (D2). Shape alone moves a value from "person" to "uncertain", never to "kept".
- Concepts are a secondary signal only (they may be missing); the classifier must work without them.

### 4.2 Review and decision by number (shared, all experiences)
- `privacy review` lists confident persons and uncertain values **by number, masked as today**, each with structural evidence: screen and step, region/kind, column header, peer count and shape class, corroborating signals found. The AI judges from structure without seeing the value; the user decides where the AI cannot.
- Decisions: `--keep 3,5` (not a person: the engine writes the exact recorded text into `keep`, with the class and reason), `--map 4` (a person: synthetic replacement), `--fix` (maps confident persons only; never uncertain values).
- One existing-map audit: `privacy review` also lists **current map entries** that the new classifier calls product labels or corroborated technical identifiers, for the user to remove (never automatic; this would have caught the colleague's map).
- Entry points: `guide discover <id> --private-check [--fix]` keeps working (alias). The Demo reference path (`factory/cli/demos.js` `privateMap`) keeps its automatic identity replacement and additionally reports person candidates from the full evidence after extraction (report only; no gate, D1). A unified top-level command (`factory.js privacy <recording> …`) is wired after P4 because `factory/factory.js` changes on the Playbook branch.
- Implementation Playbooks do not use recordings today; they reuse only the shared keep semantics and, where they show captured screens in future, the same classifier and policy mechanism.

### 4.3 One keep semantics (D8)
A single reader (shared module, used by privacy, World, guide context, guide build):
- Accepted forms: a string; `{ text }`; `{ texts: [..] }` (new, explicit list); `{ refs: [..] }` (World, existing); the World's documented short comma lists (read for backward compatibility).
- Warnings: an entry that matches nothing on the recording's screens; an entry that looks like a list where lists are not read (privacy keeps exact texts per item).
- Fix the unsplit World reads at `guide.js:665` and `:684` so the World keep means the same everywhere.
- New privacy keep entries are written by the engine from review decisions (exact recorded texts), so hand-typed lists are no longer needed.

### 4.4 Backward compatibility (A)
- Map format (`content-map`: `entities`, `keep`) unchanged; old keep forms still read.
- Existing private maps, references, worlds and outputs are **never rewritten automatically**; the existing-map audit reports, the user decides (approved references change only by decision).
- `factory.js check` still fails while a mapped value survives in a built page.
- The exact-keep contract stays for single texts; the test at `tasks-world.test.js:55` is kept and extended for `{ texts: [] }`.

---

## 5. Architecture B: hybrid, self-service product and service registration

### 5.1 Three layers, one resolver (`factory/platform/ecosystems.js` `list()`)
1. **Built-in registry** (`knowledge/ecosystems.json`, shipped, curated): seeded once more comprehensively (D5, section 7 B5).
2. **Knowledge vocabulary** (derived, never authoritative, D9): computed after `factory.js knowledge` install/rollback (and on demand by `doctor`) from each installed Knowledge Base's index, read-only through `node:sqlite`:
   - document-title prefixes (text before the first " – " / " - " separator), collections, the first path segment of document URLs;
   - normalised with the ecosystem's `product_name_words`; filtered generically by evidence (a candidate needs several documents or a collection of its own; names that are policies, release notes or generic words are not services);
   - stored in the cache (regenerated, never edited), keyed by Knowledge Base id and version;
   - guarded by `meta.schema_version`: an unknown index schema yields no candidates and never fails anything.
3. **Workspace overlay** (`library/ecosystems.json`, same schema v1): may **add services (with title and names) to a built-in ecosystem**, besides today's private applications. Extends, never replaces a built-in entry or service. Carried by bundles (extend the existing ecosystem import at `bundle.js:397` to services).

### 5.2 Registration on use: recordings (D3)
Resolution at intake (`factory/capture/classify.js` `detect`/`describe`/`parse`), first match wins:
1. a registered service (built-in or overlay) by title segment (today);
2. a recurring page-title segment that matches **exactly one** knowledge-vocabulary candidate after normalisation → proposed as "new service, from the Knowledge Base";
3. a recurring page-title segment that matches nothing → proposed as a new service named from the title (self-service without a Knowledge Base);
4. the ecosystem only.

The user already confirms every classification (no import without it), so the proposal is registered into the overlay **on that confirmation**, with no extra question. A question is asked only when two or more candidates fit. Manual naming: `--products "informatica:data-profiling=Data Profiling"` registers the service (the `id=Name` form already exists for new products). Ids: kebab-case; refuse an overlay service id already used by another ecosystem (`ofProduct` returns the first match).

### 5.3 Registration on use: Implementation Playbook methodologies (D4)
- `factory/knowledge/methodology.js:131-132` checks the methodology's `ecosystem` and `products` against the registry through `get()`/`ofProduct()`; overlay services are therefore accepted automatically once registered.
- A methodology naming an unregistered service: resolve it against the knowledge vocabulary of the methodology's ecosystem; exactly one match → registered into the overlay on the playbook workflow's existing confirmation (the creation plan approval); otherwise a self-service name; ask only when ambiguous.
- Distribution rule: a methodology **shipped in the repository** must name built-in services (a maintainer check, so other installations resolve it); a workspace methodology may use overlay services. **Verify after P4** where methodologies can live (today `knowledge/methodologies/<ecosystem>/` in the installation) and which confirmation step the final P4 flow offers.

### 5.4 Smaller fixes in the same phase
- **Fallback:** no confirmed service → ecosystem-level knowledge only, not all services (`products.js:50`).
- **Concepts of overlay services:** `concepts.check` resolves overlay services (via `ofProduct`), so Knowledge Base sources are accepted; files live in the workspace, `library/<ecosystem>/concepts/<service>/concepts.json` (as private applications; portable through bundles; user enrichments stay out of the installation). `PATHS.conceptProducts()` and `PATHS.knowledge()` resolve them (paths.js changes on the Playbook branch: after merge).
- **Display names:** `ECO.title()` shows overlay titles (also resolves the ROADMAP item L-129, ids reaching the chapter menu, for overlay services).
- **Drift note:** `doctor` and `knowledge` print one informational line when an installed Knowledge Base names candidates that are not registered (no action required).

### 5.5 Backward compatibility (B)
- Registry schema stays v1; the overlay uses the existing entry format (same id, `products` only). Older engines already ignore a workspace entry whose id equals a built-in one: graceful degradation.
- `classification.json` format unchanged; library folders follow the ecosystem, not the service, so no folder moves are triggered.
- Existing recordings keep their confirmed classification; `recording classify <id>` can add the newly available service when the user wants.

---

## 6. Architecture C: guide workflow and continuity
1. **Handover:** after the references of a newly imported guide recording are built, the new-recording skill offers "a combined guide of these tasks" and hands over to the interactive-guide skill (two outputs: the individual references' `guide.html` and one composed guide; one approval).
2. **Catalog guard:** `guide discover --apply` on a confirmed catalog that already has Guide References lists the references that would lose their task or change their steps, and requires the user's decision (prevents the colleague's workaround from happening silently).
3. **Recorded bridges (D6):**
   - The composition pack lists, for each pair of consecutive sequence items from the **same recording**, the recorded steps between them with their catalog `unassigned` reasons (deterministic).
   - The composing author decides by context whether a bridge is relevant and necessary for continuity (navigation the learner must perform to reach the next task's start, a state the next task depends on) or a detour (unrelated exploration, a repeated attempt, a pause), and declares it in the plan with a reason; omitted gaps are listed with their reason too (never silently omitted).
   - Shown in the single plan approval; the engine validates (same recording, contiguous, unassigned or declared, recorded interactions unchanged) and the build includes bridges as plain walk-through steps: recorded interactions intact, no new learning content, no change to the references.
   - Files: `compose.js` (pack, check), `build-composed.js` (changes on the Playbook branch: after merge), COMPOSITION.md, the interactive-guide skill.
4. **The colleague's use case** is then: four Guide References + one composed guide with recorded bridges where continuity needs them; no catalog edit.

---

## 7. Implementation phases (all after P4 is merged, D7)
Overlap = lines changed on the Playbook branch versus `main` (whitespace and line endings ignored), measured 2026-12-19; re-measure after the merge.

| Phase | Content | Main files (overlap) |
|---|---|---|
| **A1 Shared classifier** | Classes and precedence (4.1), corroborated technical rule (D2), stricter picker, concepts as a secondary signal | `content/privacy.js` (0), `guides/tasks.js` (0) |
| **A2 One keep semantics** | Shared reader, warnings, `guide.js` fixes, contract text | `content/privacy.js`, `content/world.js` (0), `guides/guide.js` (0), `guides/context.js` (5), `docs/contracts/recording.md` (0) |
| **A3 Review and decide** | Numbered review, `--keep/--map/--fix` semantics, existing-map audit, Demo report policy, unified `privacy` command | `guides/tasks.js`, `cli/demos.js` (0), `factory.js` (changed on branch), new-recording skill (0) |
| **B1 Overlay services** | Workspace services for built-in ecosystems, id-collision refusal, bundle carriage, titles | `platform/ecosystems.js` (10), `library/bundle.js` (0) |
| **B2 Knowledge vocabulary** | Derivation after install/rollback, cache, schema guard, drift line | `cli/knowledge.js` (21), `platform/knowledge.js`, `cli/setup.js` (doctor) |
| **B3 Intake and methodology resolution** | Resolution order, registration on confirmation, `id=Name` for services, methodology resolution (5.3) | `capture/classify.js` (0), `cli/workspace.js` (6), `cli/demos.js`, `knowledge/methodology.js` (new on branch) |
| **B4 Fallback and concepts** | Ecosystem-level fallback, overlay concepts location and check | `library/products.js` (0), `knowledge/concepts.js` (0), `platform/paths.js` (51) |
| **B5 Built-in seeding** | Derivation report from the **latest** packages (D5) → curated update of `knowledge/ecosystems.json` (services, titles, names) for owner approval; Informatica: e.g. Data Integration, Data Ingestion and Replication, Multidomain MDM, Supplier 360, Reference 360, Data Quality / Data Profiling, with official names verified; MuleSoft: top-level Anypoint products only, no connectors or modules | `knowledge/ecosystems.json` |
| **C Guide workflow** | Handover, catalog guard, recorded bridges | skills (0), `guides/auto.js` (0), `guides/compose.js` (0), `guides/build-composed.js` (15), `standards/guides/COMPOSITION.md`, `TASKS.md` |
| **Docs (each phase)** | SOLUTION-GUIDE, USER-GUIDE, contracts (`recording.md`, `ecosystems.md`), CURRENT-STATE, skills; LESSONS-LEARNED entry (classify the cause; reusable fix; detection extended per "fix once, detect next time") | `docs/architecture/SOLUTION-GUIDE.md` (24), `docs/user/USER-GUIDE.md` (56) |

Order: A1 → A2 → A3, then B1 → B2 → B3 → B4 → B5, then C. A and B are independent and can be accepted separately; B5 waits for the expanded Informatica package. Each phase ends with the project's usual concise report, tests and an owner acceptance before the next (CLAUDE.md "Developing the engine").

### Reused, not rebuilt
`detect()` unchanged; `facts()`, `isProduct()`, `formsOf()`, `POOL`/`fixMap`; the `content-map` format; `keepTexts`; the classification confirmation flow and `CL.parse` `id=Name`; `ECO.register` and bundle ecosystem import; `concepts.native`/`naming` (BUSINESS-CONTENT-14); `product_name_words`; the composition plan/approval/pack flow and catalog `unassigned` reasons.

---

## 8. Risks and validation

### Risks and mitigations
| Risk | Mitigation |
|---|---|
| Restoring authenticity weakens privacy (false negatives) | Identity evidence outranks technical evidence; technical exemption needs corroboration (D2); uncertain values never auto-mapped and stay masked and gated; existing maps change only by user decision; no-regression comparison (below) |
| Over-masking persists (false positives) | Corroborated technical rule, stricter picker, product labels from concepts, numbered review with structural evidence |
| Coupling to PEK's internal index schema | Read only title, collection and url; check `meta.schema_version`; unknown schema → no candidates, never a failure; no PEK or package change |
| Wrong service granularity (connectors, families) | Candidates are vocabulary only; registration needs recorded or methodology use plus confirmation (D9) |
| Service id collisions across ecosystems | Refuse an overlay id used by another ecosystem |
| Shipped methodology depends on a local overlay service | Maintainer check: repository methodologies name built-in services only |
| Merge conflicts with P4 | No work before the P4 merge (D7); re-measure overlaps; `paths.js` and `factory.js` changes kept minimal |
| Demo review fatigue | Demo policy reports only (no gate); identity replaced automatically as today |

### Validation
- **Synthetic fixtures** (tests run in temporary workspaces, L-161 guard): a profiling-style table (snake_case columns, an `email` row, data types), the same values without corroboration (must stay uncertain, D2), an owner/steward column with a real name, a user picker, derived name forms, a login and greeting.
- **No privacy regression:** all current privacy, `tasks-world`, world and demo tests pass; a read-only old-versus-new comparison over every existing guide and demo recording in the workspace: **zero values that were masked become unmasked unless product-proven or corroborated-technical**, and a list of every changed classification for owner review.
- **Keep semantics:** each accepted form read identically by privacy, World, context and guide build; warnings for dead and list-like entries.
- **Registration:** derivation tests on small synthetic SQLite indexes (both observed shapes: family collections with title prefixes; fine-grained collections with URLs); schema-guard test; classification tests with synthetic page titles (registered, one candidate, several candidates, none); overlay and bundle round-trip; methodology check with an overlay service; fallback isolation test (no service → no other service's concepts).
- **Guide continuity:** composition check with declared and omitted bridges; build with bridges keeps recorded interactions unchanged; catalog-guard test.
- **Acceptance (manual):** the colleague's Data Profiling recording re-imported in their environment (service recognised or proposed, no technical value mapped as a person, four references + one composed guide with bridges); a methodology for a newly registered service; visual acceptance by the owner (automated tests do not claim it).
- Every QA cycle ends with the measured performance report (project practice); the classifier on full demo evidence must not add a full evidence render (PERF-4).

---

## 9. Resume checklist
1. Confirm P4 is accepted and merged; note the new `main` commit.
2. Re-check the line references in section 1 and the overlap table in section 7 against the new `main`.
3. Verify the Playbook items in 5.3 (methodology locations, the confirmation step of the final P4 flow).
4. Collect the colleague's evidence (section 10) if not yet received.
5. Confirm the latest knowledge packages are installed (expanded Informatica) before B5.
6. Start with A1 after a short assessment refresh and the owner's go-ahead (workflow 3: assessment first, no implementation before approval).
7. After the first phase is accepted, move this plan into the project documentation (e.g. a phase plan under `docs/project/`, a ROADMAP entry, DECISIONS for D1–D9 as the owner wishes).

## 10. Evidence still needed from the colleague's environment
- The `--private-check` output (the "where" contexts: region/kind, steps) to confirm which rule fired.
- `catalog/private-map.json` (recorded values may be redacted; keep `to` and `match`) and the exact keep entry written.
- The original and replacement `catalog.json`, `decisions.json`, the Task Discovery confirmation, each reference's `source.json`; whether `guide compose` was tried and what stopped it.
- `classification.json`, the `recording classify` output (page titles), any `library/ecosystems.json` and any concepts created (location and sources).
- The world entries that "compensated" for the column names.
- The engine commit they ran.
