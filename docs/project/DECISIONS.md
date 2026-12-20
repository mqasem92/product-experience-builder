# Agreed decisions log

Type: record

Records explicit product and technical decisions made during development. Each entry is `### D-<id>: <title>` with
**Decision**, **Why**, **Rules out** and **Status** (accepted, or superseded by another id). Ids are unique. A decision
that constrains future work is also stated in the relevant standard or in CLAUDE.md. Verified facts, schemas and design
notes that are not decisions are in docs/history/DECISIONS-notes-2026-12-09.md.

---

## Phase 2 — 2026-12-09

### D-P2: Phase 2 approved
**Decision:** the user approved Phase 2 on 2026-12-09. Scope (docs/history/PHASE2-PLAN.md): 2A consolidation and 2B demo
capability adoption, with three user checkpoints. Nothing is committed or pushed without the user's approval, and Phase 3
does not start without it.
**Why:** the roadmap (D-R1) places Engine Consolidation after the Guide Lifecycle Completion; the user reviewed and
approved the plan before work began.
**Rules out:** committing or pushing without approval; starting Phase 3 before the user approves it; work outside the 2A
and 2B scope of the plan.
**Status:** accepted.

### D-P3: Product Experience Builder identity and vision (2026-12-09)
**Decision:** the official name is **Product Experience Builder**: an AI-powered product experience and enablement platform for
Presales Demos, Interactive Product Guides, customer-specific product experiences, product knowledge and intelligent content
generation, and (future) combined Demo-to-Guide experiences, Learning Paths and Knowledge Assessments. Presales Demos and
Interactive Guides are equally important. It is product-agnostic: Informatica is the first supported ecosystem, not the boundary;
Salesforce, MuleSoft and other enterprise products are intended future ecosystems (not implemented, not validated). "INFA Demo
Factory" and "Demo Factory" were the proof-of-concept names. The engine keeps its internal name, **Factory Engine**: the `factory/`
folder, `factory.js`, commands, schemas, the package name `infa-demo-factory` and every persisted identifier are not renamed. Built
pages carry `<meta name="generator" content="Product Experience Builder">` from their next build. No logo, visual rebranding or template
redesign.
**Why:** the user's direction at the Phase 2A closure: the product outgrew the demo-only POC identity, and naming one vendor in the
identity contradicted the product-agnostic goal.
**Rules out:** renaming internal modules, commands or identifiers for branding; rewriting historical records (docs/history, earlier
decisions and lessons) to the new name; presenting Salesforce or MuleSoft support as available; treating either deliverable as secondary.
**Status:** accepted; D-P18 replaces the package name.

### D-P4: Tenant isolation: a shared host is no evidence (2026-12-09)
**Decision:** a shared or regional application host is never evidence of one organization (captures record no organization id).
Business identities, private-data replacements (person placeholders) and template worlds are shared across recordings only within an
organization scope the user declared (`factory.js recording organization <scope> --recordings a,b --statement "<the user's words>"`,
stored in `organizations.json` with the statement and date). Without a declared scope every recording world is isolated; none is declared
today. Existing private maps and customer-world translations are preserved. The tenant host is kept for information only.
**Why:** two organizations on one regional host would otherwise share names, placeholders and worlds; isolation must follow the user's
evidence, not an inference.
**Rules out:** inferring an organization from the captured host; sharing replacements or template worlds across recordings without a
declared scope. **Supersedes** the earlier rule that identities and private-data replacements were shared between recordings captured
from the same tenant host (Phase 2A-5; lesson L-59).
**Status:** accepted. Contract: docs/contracts/identity.md.

### D-P5: Customer-centric layout is the default; the live workspace migrated (2026-12-09)
**Decision:** layout 2 (`library/{recordings,references,worlds}`, `customers/<customer>/{profile,demos,guides}`, `general/guides`) is
the default for new workspaces, and the live workspace was migrated to it on 2026-12-09 after a fresh, sha256-verified backup, with
every stored reference rewritten exactly as journaled and all 50 deliverables byte-identical afterwards. The original (layout 1) content
and the migration journal are kept outside the workspace until the user accepts the closure. Layout 1 stays readable and is moved only by
`factory.js workspace migrate --apply`; a folder that holds layout 1 content is never silently treated as layout 2.
**Why:** the customer is the unit presales work is organized around, and portability needs a layout without lifecycle folders at the root.
**Rules out:** deleting the originals before acceptance; rebuilding deliverables for the migration; guessing the layout of a folder.
**Status:** accepted. **Supersedes** the folder layout of D-G3 (the lifecycle folders `inbox/`, `recordings/`, `references/` and
`outputs/` at the workspace root). The folder layout is superseded by D-P8. Contract: docs/contracts/workspace.md.

### D-P6: Ecosystems as data; the engine names no vendor (2026-12-09)
**Decision:** which products belong to which ecosystem, the words in recorded product names that do not identify a product, the official
sources and the optional Knowledge Engine (folder and MCP server) are data in `knowledge/ecosystems.json`, read through
`factory/platform/ecosystems.js`. Engine code names no vendor; a test enforces it. Standards refer to the ecosystem's official sources and
Knowledge Engine; Informatica names remain only as labelled examples. A new ecosystem or product is a registry entry plus product knowledge,
not an engine change.
**Why:** the product-agnostic direction of D-P3; the Knowledge Engine folder and vendor words had been hardcoded in several files.
**Rules out:** vendor names in engine code; one hardcoded Knowledge Engine; implying that another ecosystem is supported before it is validated.
**Status:** accepted. Contract: docs/contracts/ecosystems.md.

### D-P7: Twin Pines sample descriptions left unchanged (2026-12-09)
**Decision:** the two typed descriptions of the Twin Pines recording world that name the general world's organization are left unchanged. An
accepted guide revision is not invalidated for a correction of sample text; such a correction waits for an unrelated change of that reference.
**Why:** applying it would change one reference revision and force the re-approval of the guide outputs for a cosmetic sample-text issue.
**Rules out:** invalidating accepted guide revisions to correct sample descriptions.
**Status:** accepted.

---

### D-P8: Lifecycle-oriented workspace and knowledge organization (2026-12-09)
**Decision:** all user content lives in `workspace/` (the default workspace, configurable) in the stages `inbox/` (incoming: `demos/`, `guides/`,
`knowledge/`), `library/` (reusable recordings, references, worlds) and `experiences/<context>/` (generated deliverables: `profile/` for a
customer context, `demos/`, `guides/`), with `archive/` and derived `.cache/` and `.metrics/`. A context is a customer, a use case, a product
overview or a learning objective; no customer is required, and the separate customer and general folders are gone. A guide with a customer lives
in the customer's context, a guide without one names its own context. `knowledge/` holds the registry, the product concepts and the installed
knowledge bases (`knowledge/bases/informatica-kb/`); knowledge packages arrive in `workspace/inbox/knowledge/`. The live workspace was relocated
once, journaled, after a verified backup.
**Why:** the user's final Phase 2A organization request: clear lifecycle stages, no required customer, user content separated from the engine,
documentation and infrastructure, and an uncluttered installation root.
**Rules out:** treating the customer as the only organizing unit; user content at the installation root; a hand-copied knowledge index.
**Status:** accepted. **Supersedes** the folder layout part of D-P5 (D-P5 stays as a record). Contract: docs/contracts/workspace.md.

### D-P9: Phase 2A accepted (2026-12-09)
**Decision:** the user fully approved Phase 2A: the visual review passed and the Knowledge Engine MCP server works after the restart.
The approved changes are committed and pushed. The verified backups (`C:\dev\df-backup-phase2-2026-12-09`,
`C:\dev\df-backup-migration-2026-12-09`, `C:\dev\df-backup-organize-2026-12-09`) are kept until Phase 2 is fully accepted.
**Why:** the consolidation, the closure cycle and the final workspace organization are complete and reviewed by the user.
**Rules out:** starting Phase 2B without the user's go-ahead; deleting the backups before the final Phase 2 acceptance.
**Status:** accepted.

### D-P10: Phase 2B scope: flexible experience contexts, Studio only on request (2026-12-09)
**Decision:** Phase 2B is implemented as one cycle with a technical pilot on an existing Demo Reference. Presales Demos never require a named
customer: they are made for a customer, an industry, a business use case or a product, in `workspace/experiences/<context>/`. The Studio is
built only on explicit request.
**Why:** the user is a reviewer, not a manual editor; generation intelligence is improved instead of relying on manual corrections.
**Rules out:** invented customers and irrelevant discovery questions; automatic Studio builds; teaching behavior in Presales Demos.
**Status:** accepted with D-P11.

### D-P11: Phase 2B and Phase 2 accepted as an implementation milestone (2026-12-10)
**Decision:** the user approved Phase 2B and accepted Phase 2 as an implementation milestone. The visual review of the technical pilot found
clear improvements in target selection, highlights and explanations. Final Presales Demo quality acceptance is part of Phase 3, with fresh recordings
and complete lifecycle validation. Detailed implementation reports are given in the conversation, not kept as separate report files.
**Why:** the old test recording is not representative of a properly planned demo, so it cannot carry the quality acceptance.
**Evidence (technical pilot, one 12-screen recording):** 23-step reference authored in one pass; median highlighted area 16,954 to 146,652 px²; a
customer-free industry demo with no reference names left; rollback and archive-restore byte-identical; recording archived (62 to 16 MB) with its
reference rebuilding identically; an existing 78-step composed demo, an older demo and a composed guide rebuilt and browser-checked without issues.
**Rules out:** treating the pilot as quality acceptance; starting Phase 3 or deleting the old Demo content without the user's go-ahead.
**Status:** accepted.

### D-P12: Reference Demo intelligence: plan-led, seen, reviewed once (2026-12-10)
**Decision:** Reference Demos keep the interactions their journey needs; incidental or redundant ones may be left out with a declared reason. Silent navigation
is allowed and chapter-opening messages are removed. Authoring combines pictures, DOM evidence and Knowledge Engine knowledge, the last before the story
is planned. Contradictory sample data is reported with proposed corrections, never changed silently. One focused independent review.
**Why:** the first reference was structurally valid but weak: secondary targets, repetition and contradictions no check could see.
**Rules out:** one step per recorded screen; a fixed step count; using the recorder's editorial content by default.
**Status:** accepted 2026-12-10 (the user approved the regenerated demo); its sample-data sentence is superseded by D-P13 for Reference Demos.

### D-P13: Reference Demos keep the original captured data (2026-12-10)
**Decision:** a Reference Demo shows the business data as captured, without correcting or personalizing it. The 57-step `idmc-platform-overview` demo and
the V5 experience are fully approved; the proposed data corrections of that demo are not applied.
**Why:** the reference is the reusable master. Corrections and personalization belong to the demos generated from it.
**Rules out:** content cleanup or enrichment in a Reference Demo; asking the user to approve sample-data corrections for it. Contradictions are still found
and kept in `data_findings` for later generation.
**Note:** masking the names of real people stays, as privacy protection. The approved demo was made before this decision: besides that masking, it contains
a few small text corrections and stays as approved. (Replaced later the same day by the approved 52-step version, which has none.)
**Status:** accepted.

### D-P14: Reference Intelligence is separate from Demo Generation Intelligence (2026-12-10)
**Decision:** Reference Intelligence builds one complete, audience-neutral, validated master demo. Demo Generation Intelligence, a later milestone, derives
Standard, Executive, Business and Technical demos from it; Standard is always available (AI-INTELLIGENCE.md section 4a).
**Why:** build once, validate once, personalize many times.
**Rules out:** audience, customer or duration logic in reference authoring; generation that invents screens, breaks navigation or modifies its reference.
**Status:** accepted; the modes are defined by D-P16.

### D-P15: The Reference Intelligence calibration milestone (2026-12-10)
**Decision:** `mdm-c360-basic-readiness` V3 is accepted as the current calibration milestone, with the rebalanced standards, the strengthened V5 outline (an even line, same colour and
weight) and several highlighted elements per step. Comparing versions (REVIEW-10) is a calibration tool, not part of normal generation.
**Why:** essential capabilities are judged from the recording, the storyline and the business value; better judgement, not more rules.
**Rules out:** product-specific checklists of capabilities; a mandatory comparison on every regeneration; more MDM calibration now; overwriting the approved
`idmc-platform-overview` without the user's go-ahead.
**Status:** accepted.

### D-P16: Customer demo modes, coverage and review (2026-12-10)
**Decision:** Standard is the complete approved reference journey, personalized; with several references, each in full, the closing and next opening messages replaced by one bridge.
Executive, Business and Technical adapt points, highlights, words and coverage. Composition is recommended on customer relevance, complementary capabilities and
storyline coherence. The interview asks only missing, meaningful information, without a fixed number; the meeting objective is asked, the storytelling style is recommended. Continuity is
judged, with no limit on silent clicks. The review looks only at what differs from the approved reference.
**Why:** reuse the validated reference; adapt by meaning; spend review time where something changed.
**Rules out:** Standard as "mixed or unknown audience"; filtering by capability tags; a composition only for missing capabilities; a fixed questionnaire; a full review of unchanged steps.
**Status:** accepted, with its implementation (2026-12-10).

### D-P17: Narration style, Standard flexibility and demo discovery (2026-12-10)
**Decision:** the narration sample is approved as the writing style of Reference and Customer Demos (short paragraphs, meaningful bold, a story that moves; NARRATION-32, NARRATION-33), without
mechanical formatting rules and without a change to V5. Standard keeps every step and click and may adapt words and highlights. Discovery offers four choices (content selection, demo
context, experience type, storytelling style) in one message and ends in one brief; the audience and the mode are not asked. Existing demos and references are not regenerated for it.
**Why:** the user's visual approval of the sample; discovery should follow the presenter's thinking, not the question tool.
**Rules out:** audience and generation-mode questions by default; options cut to fit a tool; a jump where the recorded path could be kept, without a reason. It replaces, from D-P16, the asked
meeting objective and Standard's fixed words and highlights.
**Changed 2026-12-10 (user):** discovery asks with interactive, selectable questions and follow-ups, not one plain-text message; the four choices and all their options stay (CUSTOMER-DEMO-71).
**Final design 2026-12-10 (user):** a fixed order (context, content, experience type, storytelling style, then the brief); references appear only after "Select from the Reference Library"; "AI
recommended" is not an option; duration and website are not asked (CUSTOMER-DEMO-1, 71, 75). It replaces the message and the order above.
**Status:** accepted, with its discovery (2026-12-10).

### D-P18: One naming convention for the three projects (2026-12-10)
**Decision:** Product Experience Builder (PEB, `product-experience-builder`), Product Experience Capture (`product-experience-capture`) and Product Experience Knowledge
(`product-experience-knowledge`). The GitHub repository, the local folder and the package name of this project follow it (before: `infa-demo-factory`, `demo-factory-next`).
**Why:** the user's decision: three related projects, named alike.
**Rules out:** renaming internal modules, commands, schema ids or persisted identifiers; rewriting historical records.
**Status:** accepted.

### D-P19: Interactive guides inside a Presales Demo (2026-12-11)
**Decision:** the demo stays one self-contained `demo.html` with its guides inside; the label is "Explore How" (it replaces "Related interactive guides"); one Yes or No question before the
brief and no other; guides are matched to steps by meaning and keep the asset's context across its tabs; stylesheet pictures nothing shows are left out of deliverables.
**Why:** the user's approval of the assessment: reuse and speed, guides that stay independent, an exact return to the demo.
**Rules out:** a second file or an online dependency; asking which guides; matching by title, URL or keyword; re-authoring a guide for each demo.
**Status:** implemented; visually accepted by the user on 2026-12-11.

### D-P20: Performance reporting in the QA cycles (2026-12-11)
**Decision:** every Demo and Guide QA cycle includes a performance report (SOLUTION-GUIDE section 6.4), recorded in the performance baseline, with its recommendations in the ROADMAP.
**Why:** the user's request after the first generation from a PXC recording, the new recording source.
**Rules out:** invented or unlabelled figures; optimizing as part of the analysis.
**Status:** accepted.

### D-P21: Coherent entities in every composed guide (2026-12-11)
**Decision:** tasks that build on each other share one entity plan, in the order of time, in generic and customer guides alike, for any product, from one recording or several, whatever the recording order. Discovery asks generic or customer-specific when the
request does not say it. A custom role or group may take a planned entity's name when the guide teaches creating that type; what the product supplies never changes.
**Why:** the user's review of the first composed Administrator guide, whose three tasks showed unrelated roles and groups.
**Rules out:** a guide of dependent tasks without an entity plan; product or field names in the detection; treating a generic guide as an assumption.
**Status:** accepted; r002 of the Administrator guide visually accepted by the user on 2026-12-11. Replaces decision (1) of D-G5 where tasks build on each other. Four earlier guides that the new checks
would stop are not repaired: the user will remove all Navattic and HAR based assets in the legacy cleanup.

### D-P22: Product branding from the ecosystem registry (2026-12-11)
**Decision:** every new demo and guide build carries its ecosystem's official logo (opening and completion pages) and starts with its accent. The ecosystem is found from the recorded web addresses. Guides show
progress without green and check marks.
**Why:** the user approved eight previews (Informatica, MuleSoft, Salesforce, Tableau; demo and guide) and asked for them by default.
**Rules out:** a separate branding engine; vendor names in engine code; recoloring logos; loading them from the web; rebuilding existing outputs only for the brand.
**Status:** accepted (design); V5 and Coach otherwise unchanged.

### D-P23: Product Experience Capture is the only recording source (2026-12-11)
**Decision:** the PXC integration is accepted, after visual approval of the stc customer demo. Recordings come only from `.pxcap` packages. The Navattic importer, the HAR support, the Capture Assistant and
every recording, reference, guide, demo and customer mapping made from them are permanently removed. The customers' researched profiles stay.
**Why:** PXC records what earlier sources could only guess (actions, scroll positions, the author's marks), and one source keeps the engine simple. All removed content was test content (D-S1).
**Rules out:** importing HAR, ZIP or Navattic recordings; repairing or restoring the removed content; capturing a live application from the Factory.
**Status:** accepted. Supersedes D-M4.

### D-P24: Performance Optimization of customer demos accepted (2026-12-11)
**Decision:** the optimized generation is accepted after visual approval of the regenerated stc demo, which replaces the earlier one as r004 (r001 to r003 stay in its history). Demos and guides share one way of
personalizing packed screens; a reference's screens are prepared once, when it is generated; authors rely on the pack and the check instead of engine code.
**Why:** customer demo generation time and tokens were the priority: about 13 min and 2.6M subagent tokens instead of 34 min and 7.2M (one run), with identical output for the same story.
**Rules out:** weaker checks or a dropped independent review for speed; separate mechanisms for demos and guides; treating the remaining PERF items as approved.
**Status:** accepted.

### D-P25: Organized by product; products confirmed on import (2026-12-11)
**Decision:** the library, and each context of the experiences, has one folder per product or platform; services and modules are metadata only; the inbox is unchanged. The products
and services of a recording are detected, confirmed by the user on import and kept once, with the recording; everything else derives from that. An item of several products exists
once, in `cross-product`. An unknown application needs no Knowledge Base, concepts file or branding, and is registered privately in the workspace. The live workspace was migrated
(14 folder moves, approved after the dry run).
**Why:** the platform will hold recordings of many products; the flat layout mixed them, and concepts of one product could reach another's recordings.
**Rules out:** folders per service; products stated in several places; copies of cross-product items; product names in ids; building Knowledge Engine integration or reference
bundles as part of this.
**Status:** accepted; both migrated outputs visually approved by the user on 2026-12-11. Refines D-P8 (layout 2). End-to-end validation with a real recording of another product, and
with a real cross-product recording, is left to the upcoming QA phase.

### D-P26: Knowledge Bases: an embedded runtime, separate packages, one scope per item (2026-12-11)
**Decision:** three independent parts: the application, with a pinned copy of the retrieval runtime in the repository; knowledge packages, one per product, prepared by the independent
Product Experience Knowledge project and delivered as files through `workspace/inbox/knowledge/`; reference bundles later. A Knowledge Base belongs to the product whose id it has. Authors
and reviewers search through the command that takes the item and opens only its products' Knowledge Bases.
**Why:** a colleague clones one repository and drops files into one folder; the vendor documentation never enters Git; with several products installed, letting the server choose by
words, or an author choose by name, mixes products ("Customer 360" belongs to two vendors).
**Rules out:** an external engine folder, knowledge downloaded or published through GitHub, a lock file for packages, knowledge search tools in the authoring agent, editing packages here.
**Status:** accepted on 2026-12-11, after the user's own test in a fresh session (both Knowledge Bases, product-specific sources); the first engine is removed. Validated on Windows; a
Mac and real recordings of other products are pending (ROADMAP item 18).

### D-P27: Reference Bundles and the Product Experience Hub (2026-12-11)
**Decision:** references travel as Reference Bundles: one masked, checked, versioned file per bundle, made and installed locally. New and identical references need no approval; creating,
updating, approving, publishing, retiring, deleting and replacing always do. Existing experiences keep a retained copy of a replaced reference. Bundles of one product are kept by product, others
in `cross-product`. The Product Experience Hub, a private GitHub repository, distributes bundles and Knowledge Packages and nothing else; the owner approved distributing packages through it.
After this milestone: feature freeze and real-world QA (quality, reliability, performance, installation, usability).
**Why:** colleagues need content on the first day, without recordings, and nobody's work may break when a reference improves.
**Rules out:** recordings or customer content in bundles; installing an incomplete reference; an engine that depends on GitHub; automatic publishing; a database or an interface for bundles.
**Status:** accepted and completed on 2026-12-11; the user visually approved a customer demo and a composed guide made from imported bundles only. Amends D-P26 (knowledge packages may be published on the Hub).

### D-P28: Clean production workspace (2026-12-11)
**Decision:** all development test content is permanently removed: recordings, references, worlds, demos, guides, customer profiles, bundles and their history, and the test bundle on the Hub. Production
content starts from an empty library, under the feature freeze. No backup was made; the owner keeps the original recordings elsewhere.
**Why:** the test content (D-S1) has served its purpose and must not mix with the production library.
**Rules out:** regenerating or restoring the old content; treating names of removed items in earlier records as existing.
**Status:** accepted and done on 2026-12-11.

### D-P29: The bundle owns the content lifecycle (2026-12-13)
**Decision:** a Reference Bundle's id is the stable identity users follow, independent of the recordings and references inside; a new recording, a refinement or an added or removed
reference is the bundle's next version, made offline and numbered after the Hub's latest version when a release is prepared. Installing a version makes the library follow it:
unchanged references are updated, references no longer in it archived, both without a question; only content of the user's own (made or changed here) and a version another installed
bundle delivers wait for one decision. Shared references stay while any installed bundle delivers them. Installed bundles and references can be removed (archived, or deleted for good
on explicit request) and restored in plain words. Existing customer experiences keep their own copy in every case. The privacy review of a bundle file is an approved action in
`bundles/HISTORY.md`. A focused usability exception to the feature freeze, approved by the owner.
**Why:** users think in bundles ("Customer 360 Foundation"), not in reference ids; the reference-keyed lifecycle produced duplicates, obsolete references and needless questions.
**Rules out:** lineage between references or reusing reference ids for a new recording; merging local edits with an incoming version; changing existing experiences automatically;
a new file format (the published v1 bundles stay valid); an engine that uses the network.
**Status:** implemented and tested on 2026-12-13; acceptance by the owner's consumer lifecycle test with the published bundles. Amends D-P27 (approvals for updates).

### D-P30: Customer-Inspired Personalization (2026-12-13)
**Decision:** customer demos and customer guides are customer-inspired, never customer-represented. Research of the customer (industry, operations, priorities, use cases) makes the scenario deeply relevant and stays internal with its sources. What the audience sees never shows the customer's name, brand, researched facts, statistics or corporate claims, nor anything that implies its real systems, employees, policies, practices, data, regulatory obligations or compliance status. The organization is described by its kind, records are named by what they are in that industry, and a persona is fictional, with a first name only, introduced as hypothetical. Product explanations and regulatory knowledge stay accurate and grounded. The Presales Demo template (V5, amended) owns a fixed illustrative statement on the wider opening and completion card; the story does not write one. Citations, footnotes and source lists are not part of the design.
**Why:** a demo that names the customer or quotes its facts can be read as a claim about the customer's real organization; inspiration gives the same relevance without that risk, and a template-owned statement is the same in every demo.
**Rules out:** the customer's name in any visible text or identifier; researched facts in narration; persona full names; AI-written disclaimers; inline citations or source popovers; migrating earlier customer demos (they were test artifacts and were removed).
**Status:** implemented on 2026-12-13 (CUSTOMER-DEMO-88, NARRATION-23, PERSONALIZATION-15, BUSINESS-CONTENT-13, COMPOSITION-50; `factory/content/inspired.js`; demo-experience.md). Template visually accepted by the owner on 2026-12-13.

### D-P31: One mind makes the shared decisions, parallel authors execute them (2026-12-13)
**Decision:** customer generation keeps parallel part authors for volume, and gives every decision that more than one text depends on to the main session: the industry portfolio (the inventory's record names in the context's core business, keeping each record's kind and profile), identifier stems, people, frame labels and cross-record consistency, all in request `names` before the authors start. Part authors write only their records' texts, for that plan; a record the brief renames is written whole. A small world stays one part, so one author. Independent review, native product fidelity and D-P30 are unchanged.
**Why:** the owner compared a single author, the planned portfolio with parallel authors, and fewer parts (2026-12-13). Measured: a single author spent 41 min and reached a 354k context (L-121) and wrote retail and banking leftovers too; parallel authors wrote about 190k output tokens in 6.3 min at Aramco, but each decided shared names alone, which caused about half of the review's fixes and nearest-neighbour translation (2 of 39 use cases in the core business). The topology was not the cause; the unplanned shared decisions were.
**Rules out:** a separate planning agent, an industry knowledge base or schema, a new pipeline stage, an industry-share quota in the gate, and authors choosing record or shared names.
**Status:** implemented on 2026-12-13 (CUSTOMER-DEMO-11, 70, 86, 87; PERSONALIZATION-15; the customer-demo skill; L-136). **Accepted on 2026-12-13:** the owner tested and visually approved a fresh end-to-end Aramco demo (`ai-governance-energy`, r003): about 25 of 39 use cases in the energy core business (previous run: 2), 3 cross-part review fixes (about 9), subagents 9.2M tokens (12.6M), generation 28.2 min after approval (23.0 min); comparison in VALIDATION-BASELINE, remaining limitations in the ROADMAP backlog.

### D-P32: Recorder-centred privacy with a level per recording (2026-12-20)
**Decision:** privacy protects who recorded and where (the signed-in person, the login e-mail address and every address at the recorder's own e-mail domain, the organization, internal hostnames) and the real users the product shows as users (person columns, the user menu, person labels, the name and e-mail columns of a list of users). Business content (records, sample names, addresses, profiling results, column names, data types) is never inspected. Each recording's private map has a privacy level: `cautious` by default for a new map (business e-mail addresses become consistent synthetic addresses of the same pattern), `trusted` by the user's decision (business addresses stay), `extended` by the user's decision or on credible exposure (several addresses at the recorder's domain in business content). An explicit level outweighs one inherited from a declared organization scope (D-P4). Keep lists are read by one rule everywhere. Maps written earlier have no level and behave as before.
**Why:** a colleague's Data Profiling guide had its column names replaced as people, its comma-separated keep lists ignored, and 174 of 234 e-mail occurrences collapsed into one placeholder (L-191, L-192). Presales recordings come from authorized demo environments whose business content is synthetic; products such as MDM, Customer 360 and CRM show people as business data, so detecting people across business content cannot be made reliable or simple.
**Rules out:** a general personal-data detector over business content; structural (metadata versus person) classification; a numbered privacy review; a mandatory synthetic-versus-real question on import; generic business vocabulary (customer, patient, employee, contact) as evidence. Supersedes the privacy part of the plan of 2026-12-19 (its D1 for guides, D2 and the review half of D8; the plan is in the history folder).
**Status:** implemented and accepted by the owner on 2026-12-20 (TASKS-6, SAMPLE-CONTENT.md, CUSTOMER-DEMO.md, recording contract; L-191, L-192).

### D-P33: A built-in service registry discovered from the Knowledge Bases (2026-12-20)
**Decision:** `knowledge/ecosystems.json` registers the products and services of each ecosystem that has a Knowledge Base, discovered from its catalog (doc sets, document titles, targeted searches only for unclear names): 27 Informatica and 33 MuleSoft services, each with its product family and verified former names and abbreviations. Ids are never changed or reused and are unique across ecosystems; concepts stay on demand. Connectors, features, editions, templates and accelerators, deployment models and developer kits are not services. Doubtful candidates are the owner's decision: the industry 360 applications, INFAConnect (preview), PowerCenter as a name of Cloud Data Integration for PowerCenter, API Functional Monitoring and the developer tooling stay excluded for now. A page that names several services takes the one at the place its web address uses for a service's name (learned from pages that name one service), never by frequency or registry order. Each entry records the Knowledge Base version its services were reviewed against; `doctor` asks for a review when a newer one is installed (contract, Maintenance).
**Why:** users should not have to register every service through recordings; with generic service names registered, page titles that carry asset names must not suppress or invent a service in multi-service recordings.
**Rules out:** a new registry framework, a workspace overlay or synchronization service, extra import questions, concepts generated for every service, changes to the Knowledge Base packages.
**Status:** implemented and accepted by the owner on 2026-12-20 (contract docs/contracts/ecosystems.md; validation baseline).

### D-P34: Behaviour by purpose, one conversation standard, readiness by summary (2026-12-20)
**Decision:** no operating modes, settings, mode hooks or file guards. The purpose of each request is read in context (INTENT-24): product use, development of the Builder (INTENT-26: an approved plan authorizes its scope) or neither (INTENT-27: redirected politely, never carried out). During product use, a change to the Builder itself is explained, with its effect on future GitHub updates, and chosen by the user first, usually as a problem report for the maintainer (INTENT-25); concepts written by workflows and services registered on a confirmed import are supported writes. One communication standard covers every product workflow (COMMUNICATION.md): concise, structured and understated for professional users, answer first with detail on request, three typographic symbols (✓ ⚠ →) and no emoji, content and limitations checked before anything is recommended, no telemetry or engineering diagnostics unless asked. It is the **single source of truth for conversational UX** across all current and future workflows (tone, formatting, symbols, tables, questions and the interactive question tool, progress, confirmations, problems, delivery; development progress included): skills and content standards define what to accomplish, ask or report and cite its rules, never presentation of their own; CLAUDE.md points to it; a test enforces it. Readiness is `doctor --summary`; the Builder's version is the newest entry of `CHANGES.md`. Product concepts and services stay where they are (Option A); a workspace overlay is not adopted.
**Why:** colleagues who use the product and the maintainer who develops it share one installation and one assistant; a mode would be one more thing to set and forget, while the purpose is evident from the request. Testing in a fresh session showed long replies, playful markers, unverified recommendations, usage figures in reports and an unrelated application being built.
**Rules out:** operating modes, Output Styles for the product voice, a concept overlay or bundle-carried concepts, emoji markers, performance and token reports in ordinary deliveries.
**Status:** implemented and accepted by the owner on 2026-12-20 (Phases 1 and 2 of User Experience, Onboarding & Updates). Guided installation and GitHub distribution, and safe updates with the concept merge and notifications, are separate milestones (docs/project/ONBOARDING-UPDATES-PLAN.md).
### D-P38: An on-demand Marketplace over the published releases; discovery first (2026-12-20)
**Decision:** published Reference Bundles and Knowledge Bases are discovered and installed in the conversation (skill `marketplace` over `get`), only on demand: when the user asks what is available (live list from GitHub), or when a request needs a reference or a product's Knowledge Base that is not installed (then checked and offered once). A request that asks what is available shows the content first, installed and downloadable, before any creation question (INTENT-29); an accepted installation is a step of the request, which continues with every answer kept, and work that rests on a Knowledge Base waits for it (INTENT-28). Catalogs and choices are presented as COMMUNICATION-4 says (compact tables, the interactive question with multiple selection up to 16 choices, narrowing above). A missing Knowledge Base is no longer passed over silently (PRODUCT-DOCS-15).
**Why:** users met only installed content in creation workflows and never learned what the Hub offers; a scheduled refresh or notices were not wanted.
**Ruled out:** a cached Hub list refreshed in the background, a discovery section in the library search, notices of new content (A3, deferred), a prompt hook for short product questions.
**Status:** accepted by the owner on 2026-12-20 after interactive tests; merged into `main` (Builder 2026-12-20.5). UX follow-ups in the ROADMAP backlog.

### D-P37: Install by one command per operating system, then configure with Claude in the same session (2026-12-20)
**Decision:** installation is one pasted command (`install.ps1` in PowerShell, `install.sh` in Terminal) that requires Claude Code (installed and signed in; the target users have it through their company's account, so the script only checks it and says what to do when it is missing) and installs the other missing prerequisites (Git, Node.js 24+, uv) after one question, which also offers another folder (default: the home folder, not synchronized by OneDrive or iCloud Drive); clones the Builder or completes an existing one; runs `setup` completely; and only then starts Claude Code in the Builder's folder with "Get started". Configuration (products, Knowledge Bases, Reference Bundles, Capture, readiness, the first deliverable) stays with Claude and the skill `getting-started`. Manual commands remain in the README (collapsed) and INSTALL.md.
**Why:** a Claude session opened outside the Builder does not have the Builder's settings, search server or subagents; moving it (`/cd`) or restarting depends on the user and on Claude Code's version. A session started in the finished folder has everything, and the knowledge server, which reads its folder on every call, finds Knowledge Bases installed during the session (tested 2026-12-20).
**Rules out:** Claude installing the Builder from another folder (its setup page is retired), `/cd` or a restart during onboarding, Documents as the default folder.
**Status:** accepted by the owner on 2026-12-20 after testing the installation from the feature branch and reviewing README and INSTALL.md (Option 1 one command, Option 2 manual, separate Windows and macOS steps); merged into `main` (Builder 2026-12-20.4). The macOS script is syntax-checked only; A5 covers clean machines on both systems.

### D-P36: Guided installation from published releases; one prompt, the opened folder, a checklist recognized from what is installed (2026-12-20)
**Decision:** Knowledge Bases, Reference Bundles and Product Experience Capture are offered and installed from the public releases of the Hub and the Capture repository (`knowledge/distribution.json`, `get`): products, versions, sizes, contents and counts are read from the releases, never written into the Builder; every download is checked against its published size and SHA-256 and installed the usual way. Capture goes into one fixed folder per browser family, replaced in place. Installation was first one prompt in Claude Code from the folder it was opened in (superseded by D-P37); then the skill `getting-started` follows `start`, a Setup → Configure → Create checklist recognized from what is installed, so an interrupted setup continues. Release lists are requested without sign-in, a list checked in the last 10 minutes is reused and older ones are asked for conditionally, because conditional requests may still count against GitHub's limit for unauthenticated requests.
**Why:** colleagues should not need to understand repositories, inboxes or file types to start, and the catalog changes more often than the Builder.
**Rules out:** a hand-kept catalog or counts in the Builder; credentials or tokens; installing into a nested folder or a duplicate; a Capture folder that changes with each version.
**Status:** A1 and A2 accepted by the owner and published 2026-12-20 (Milestone A). Onboarding accepted by the owner after an end-to-end test in a separate installation (2026-12-20: both Knowledge Bases, both bundles and Capture downloaded from the GitHub releases, verified by fingerprint; local search worked), with refinements: quiet checks, clearer browser choice, Capture states, a non-synchronized Capture folder for new installations, and, superseding the prompt-based installation, D-P37. A3 (release notices) and A5 (clean-environment acceptance with GitHub Actions) pending; A5 also covers installing Git, Node.js, uv, Python and the browser engine from nothing, which the test reused from the computer.

### D-P35: Safe updates run by the new version, concepts merged by id, one daily notice (2026-12-20)
**Decision:** `update` makes a plan, takes one approval (a plan code) and applies exactly that plan at exactly the approved commit (`--to`), only from the repository the installed version declares. The new version's own updater does the work (`factory/update/`, self-contained), so older installations update the same way with one command. Code moves by fast-forward, or by a merge of own commits only when Git finds no conflict; local changes stay, product concepts merge by concept id and field, registered services are re-inserted, other files use Git's three-way merge; only overlaps need a decision. Every changed file is archived first (the newest five archives stay); undo stops rather than replace work done since the update (`--force` keeps that work in the archive). A SessionStart hook reads a cached state and starts at most one detached, prompt-free, time-limited check a day; a new version is mentioned once (COMMUNICATION-22).
**Why:** colleagues keep local knowledge additions and occasional edits; a plain pull refuses or discards them, and an updater older than the update cannot know how to apply it.
**Rules out:** stash, reset, branches or forced checkouts during an update; blocking or repeated checks; Knowledge Base, bundle and Capture release notices here (deferred to guided installation and distribution, accepted by the owner).
**Status:** implemented and accepted by the owner on 2026-12-20 (Milestone B of User Experience, Onboarding & Updates; docs/contracts/update.md).

## Roadmap reconciliation — 2026-12-09

### D-R1: Revised overall roadmap and the guide lifecycle cycle
**Decision:** after F1 (quality accepted 2026-12-09) the roadmap is consolidated into: F1 (closure), Phase 1 Interactive
Guide Lifecycle Completion (GLC: Shared Intent & Discovery + Guide Output Refinement & Management in one cycle, then a
separate user-led end-to-end acceptance test), Phase 2 Architecture & Capability Catalog and Engine Consolidation, Phase 3
Presales Demo Lifecycle Reassessment, Phase 4 Multi-product & Production Readiness, Phase 5 Production Reference Library
(docs/project/ROADMAP.md "Active roadmap"). G3.1c is recorded as implemented and accepted within F1.
**Why:** W1, C3 and F1 delivered much of the older workstreams; the historical structure duplicated scope.
**Rules out:** packaging, distribution, MCP platform architecture, browser-extension integration and web applications in
the active roadmap; redesigning ingestion, task discovery, reference generation, worlds or concepts inside GLC; marking
GLC accepted before the user-led test and visual review.
**Status:** accepted.

### D-R3: GLC accepted; scenario continuity across separately recorded tasks
**Decision:** F1 and Phase 1 GLC, including its closure cycle, are accepted (user, 2026-12-09, after the end-to-end test
and the visual review of the final Saudi Ministry of Sport guide r003). A composed guide establishes one business
scenario across tasks that naturally build on each other, even when they were recorded separately, through the existing
bindings: an entity plan (`parent`, `relates`) and task-scoped values (`task_values`) where a global value would
duplicate a name on a task's screens; tasks are joined only when it is safe and otherwise stay independent.
**Why:** recording independence should not by itself cause business isolation; the user reconsidered the earlier limit.
**Rules out:** fabricated product behavior or rebuilt UI to force a link; changing recorded dates or counts; writing
task-scoped values into shared customer worlds. Customer-world keying by asset and world identity, cross-world isolation
and relations in recording worlds stay in Phase 2.
**Status:** accepted.

### D-R2: Guide outputs own their refinements
**Decision:** a guide output is refined through its own artifacts (composition, context, task edits tied to the pinned
reference revision), validated in full before it replaces the last validated guide, and recorded as revisions with
rollback; task selection and order are plan changes approved by the user (docs/history/GLC-PLAN.md).
**Why:** refinement must not change source references or shared customer worlds, and no Studio is developed.
**Rules out:** editing Guide References or customer worlds from an output; silent re-pinning.
**Status:** accepted.

---

## M00 decisions — 2026-12-04

### D-M1: Asset storage format
**Decision:** Binary asset files in `_internal/assets/<sha256>.<ext>` (not base64 in JSON).
**Why:** Inspectable, diff-able, avoids inflating JSON files; assets can be opened directly for debugging.
**Rules out:** Embedding raw asset bytes in the captures manifest or capture JSON files.
**Status:** accepted.

### D-M2: Target browser for renderer
**Decision:** Modern Chrome/Edge (≥ 90) as primary target. Declarative Shadow DOM (`shadowrootmode="open"`) may be used without a programmatic fallback for M01/M02.
**Why:** Demo presentation is on modern enterprise laptops; confirmed Chrome/Edge are standard; declarative shadow DOM is the cleanest approach and V4 proved it works.
**Rules out:** Mandatory Firefox ≤ 122 or Safari ≤ 16.3 compatibility in the renderer for M01/M02. If broader support becomes a requirement, revisit with programmatic `attachShadow()` fallback.
**Status:** accepted.

### D-M3: Schema approval process
**Decision:** Draft a minimal concrete JSON Schema before writing importer code; get explicit approval before implementation. Schemas reside in `factory/schema/`. Any schema change that affects the canonical format requires approval before the importer is updated.
**Why:** Prevents schema churn across milestones; ensures importer/renderer/editor share one validated contract.
**Rules out:** Implicitly evolving the schema through implementation without review.
**Status:** accepted.

### D-M4: HAR sanitization boundary
**Decision:** Retain from HAR: snapshot JSON (`c.navattic.com/api/nk_*`), captures inventory, `projectFlowsWithDocuments` flow/steps, `themeOrDefault` — with user/account fields removed from JSON responses. Retain static assets (`nv_static/*`, `image-resize`). Discard entirely: `auth/session`, all `app.navattic.com/api/auth/*`, app JS bundles, ingest/analytics, workspace/CRM properties, scheduler fields in steps (Calendly, HubSpot, Marketo, Pardot, `enhancedForm*`, `videoAvatar`, `voiceover`, `transcript`).
**Why:** These discarded fields carry no capture or flow data. Scheduler/CRM fields are vendor-specific live-service integrations irrelevant to our offline demo. Retaining them would be noise and a potential data hygiene risk.
**Rules out:** Mapping scheduler/CRM step fields to our canonical model; re-using vendor auth responses in any form.
**Status:** superseded by D-P23.

---

## Interactive Guide presentation design — 2026-12-07

### D-S1: Strategic direction: Engine first (2026-12-08)
**Decision:** all existing recordings, references, demos and guides are development test assets. The priority is a
reliable, intelligent, efficient and portable Factory Engine that supports a clean installation without recordings,
references or outputs; the production reference library is built later across several Informatica products. Improve
reusable intelligence over correcting individual outputs; prefer natural-language refinement to Studio editing. Guide
Studio (G4) is deferred indefinitely; the Demo Studio is kept but not prioritized. Workstreams: docs/project/ROADMAP.md
"Strategic direction and workstreams"; proposed next priority W1 Development & Validation Efficiency.
**Why:** the user's direction at the close of C2.3, after observing the cost of output-by-output correction and of
repeated validation cycles.
**Rules out:** treating existing recordings, references and outputs as production assets; correcting one output at a
time instead of the reusable cause; developing Guide Studio (G4).
**Status:** accepted.

### D-G5: Guide business context (C3, approved 2026-12-08)
**Decision:** every guide tells one business story through a guide-owned context (`<output>/_internal/context/context.json`,
COMPOSITION.md 7): assets with stable ids map the references' baseline values to context values; the Factory derives an
overlay map for the learner screens and a derived story and learner layer, and re-validates every task on its
personalized screens. References and evidence are never changed. The user's decisions: (1) reuse a coherent existing
world without AI work (one recording world: no context; several: `base` keeps one); (2) consistent identities across
tasks, without claiming unrecorded links; (3) concise scenario framing (task leads and the introduction may name the
organization; summaries stay capability-oriented, never overstated); (4) customer profiles `customers/<slug>/customer.json`
are reused across guides (and shared with demos), refreshed after about 90 days or on request; (5) the legacy Business
Term reference is not repaired: the customer test uses Sign-in, Domain and Policy.
**Why:** coherent, realistic guides without regenerating references, with validation reused from the reference checks.
**Rules out:** editing references or their maps for a customer; calling the customer demo workflow; sharing one world
with demos (deferred: Demo-to-Guide).
**Status:** accepted (C3 accepted 2026-12-09).

### D-G4: Educational intelligence (C2.3, accepted 2026-12-08)
**Decision:** guides teach a product capability, not the recorded scenario. Instructions separate the mandatory action
from the scenario's `example` (GUIDING.md 4a); the build classifies instruction labels from the evidence (`step.ui`)
and the Coach renders data, not wording. Only evidenced learner input counts as entered (field present before, value
changed, visibly rendered after); an example must be the action's own input or choice; incidental screen content is
display content. Summaries (goal, outcome, 2–4 achievements, prerequisites, next steps, opening, transitions,
completion) are concise, capability-oriented and free of sample content (WRITING.md "Summaries"); composed-guide titles
name the collective learning objective. References get warnings, composed text errors.
**Why:** the user's review of three regeneration rounds (C2.3 report and round 2).
**Rules out:** teaching the recorded scenario instead of the capability; guessing emphasis from verbs; treating incidental
screen content as learner input; sample content in summaries.
**Status:** accepted.

### D-G2: Coach template redesign (C2.2, accepted 2026-12-08)
**Decision:** one unified Coach for single-task and composed guides, from the approved design playground (review only,
removed after acceptance; the production template `factory/runtime/themes/coach/` is now the reference): full-page opening, task transitions and completion; a narrow learning panel on the left
and the live screen on the right; a header with the current task, the active task's chapters and one compact progress;
a Contents drawer for the whole hierarchy; a "Before you start" dialog; the learning panel of the user's reference
screenshots (title, segmented action progress, one "Do this now" / "Check on the screen" card, "Also in this step", one
Learning Insights flow with tips as a quiet callout); one highlight per instruction (the control), neutral chips for typed
values; accents with computed contrast, Light/Dark/System; focus zoom, hide/show panel, fullscreen, keyboard, restart.
**Supersedes in D-G1:** the layout (panel side and chapter tabs), the viewport controls (no resizable panel, compact panel
or focus mode; hide/show panel instead), the learning panel and the copy-value buttons. The cursor and guidance of D-G1 stay.
**Why:** the user reviewed the playground over several rounds and approved the final design; the learning panel follows
the user's reference screenshots.
**Rules out:** the D-G1 layout, viewport controls, learning panel and copy-value buttons listed above.
**Status:** accepted.

### D-G1: Approved guide presentation (design exploration closed)
**Decision:**
- **Layout:** Coach is the guide layout. The captured screen sits beside a dedicated learning panel, with horizontal chapter tabs that adapt automatically: full names, then compact, then horizontal scroll.
- **Guidance:** a continuous Comet-arrow cursor. It holds its position during screen transitions, waits for a resolved and visible target, then glides with a fading trail, presses once, and pulses gently while waiting. Micro tooltips are off by default.
- **Appearance:** Light, Dark or System, with preset or custom accent colours and automatic contrast. This styles the presentation shell only.
- **Viewport:** the panel is resizable, with an optional compact panel, focus mode and focus zoom. The captured aspect ratio is always preserved.
- **Learning panel:** only the instruction title, the instruction with its example values, the learning content, and Back and Next.

The full specification and the reusable findings are in `docs/history/design/COACH-DESIGN-PLAYGROUND.md` (the playground itself was removed in the F1 closure, 2026-12-09); that specification is the design reference.
**Why:** The user reviewed three layout concepts, seven guidance styles and six cursor designs in the playground, and approved this combination.
**Rules out:**
- Storyline or Keynote as the guide layout.
- Floating tooltip boxes as the primary guidance.
- A chapter switcher menu.
- Progress checklists or summary cards in the learning panel.
- Restyling the captured product UI.
This decision sets the design only. The production Guide architecture, step grouping and player integration still need their own assessment and approval.
**Status:** accepted; the layout, viewport controls and learning panel are superseded by D-G2 (the cursor, guidance and appearance stay).

### D-G0: Guide architecture approved (2026-12-07)
Formerly a second "D-G2"; renamed D-G0 on 2026-12-09 because the Coach redesign above is the D-G2 that other documents cite.

**Decision:**
- Guides are a third deliverable type, built on the shared player. The architecture is in docs/history/GUIDE-ARCHITECTURE-PROPOSAL.md, with the refinements in its section 0a.
- **Two content layers:**
  - a faithful `story.json`, validated by the unchanged reference generator;
  - a learner layer `guide.json`, validated on its own.
- **Coach** is a dedicated Guide Template (template family "guide"). Guide behaviour runs only through opt-in player extension points, and the runtime improvements are not applied to demo templates without separate approval.
- **Transitional and loading screens** are skipped by default.
- **Recordings:** ~~one shared `recordings/` directory with purpose labels~~ (superseded by D-G3: separate demo and guide recordings). Guides read screens from their recording; nothing is copied.
- **Delivery:** phases G1–G5, each accepted before the next.

**Why:** The user reviewed the proposal and approved it with these refinements.
**Rules out:**
- a separate guide engine;
- screen copies per guide;
- silent rebuilds against a changed source;
- grouping by identical screens alone.
**Status:** accepted; the shared recordings directory is superseded by D-G3.

### D-G3: Guide References and lifecycle folders (G1.5, 2026-12-07)
**Decision:**
- **Guide References:** build once, validate once, reuse many times. A Guide Reference (`references/guides/<id>/`) holds the approved workflow, learning steps, educational content, anchors and sample configuration. Its `guide.html` plays directly, so general product guides have no duplicate output. Personalized guides, Presales Deep Dive and Learning Paths will reuse Guide References without repeating evidence analysis or AI authoring.
- **Task catalogs** are discovery material, kept within their source guide recording (`_internal/catalog/`), and are distinct from validated Guide References.
- **Folders by lifecycle:** `inbox/`, `recordings/`, `references/` and `outputs/`, each with `demos/` and `guides/`. Demo and guide recordings differ in purpose and content: there is no shared recordings folder. Customer demos stay organized by customer (`outputs/demos/<customer>/<demo>/`); customer-personalized guides will use `outputs/guides/<customer>/<guide>/`.
- **One layout definition:** `factory/platform/paths.js`. No compatibility layer for the old paths; the one-time migration rewrote the stored paths.
- **Kind on import:** from the inbox subfolder; a recording outside the inbox needs an explicit `--demo` or `--guide`, and the user is asked when it is unclear. Ids are unique across both kinds.
- **Existing deliverables are not rebuilt** for the migration. Informational old paths inside their HTML stay until their next rebuild; nothing reads them.
- `outputs/demo-with-guides/` and `outputs/learning-paths/` are future considerations only.

**Why:** The user approved the assessment (docs/history/GUIDE-REFERENCES-AND-LAYOUT-PLAN.md) and its decisions.
**Rules out:** a shared recordings folder; copies of general guides in `outputs/`; task catalogs as playable or selectable guides; reading the old layout.
**Status:** accepted; the folder layout (lifecycle folders at the workspace root) is superseded by D-P5 (customer-centric layout 2). Guide References, task catalogs and the other rules stand.
