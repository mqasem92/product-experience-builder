# Roadmap

Type: state

The active roadmap of the **Product Experience Builder** (the user's decisions of 2026-12-09) and the backlog. Completed milestone
records, the earlier workstreams W1 to W6 and earlier acceptance tests are kept as a record in the history folder
(ROADMAP-records-2026-12-09). English only; Arabic and RTL are permanently out of scope. No phase starts without the user's go-ahead.

## Active roadmap

| Phase | Scope | Status |
|---|---|---|
| **F1 Factory Foundation** | Packed screen store, Guide References independent of recordings, business worlds, product concepts, customer worlds, shared cache manager, recording archive and restore, performance, library metadata | **Accepted 2026-12-09** |
| **Phase 1 Interactive Guide Lifecycle Completion (GLC)** | Shared intent and discovery; guide output refinement and management; scenario continuity (closure cycle) | **Accepted 2026-12-09** |
| **Phase 2A Architecture & Foundation Consolidation** | Layered engine, thin CLI, client-neutral standards, recorded approvals, recording contract with provenance, workspace (two roots, lifecycle layout 2 (`workspace/`: inbox, library, experiences) as default, logical ids, manifests, init, doctor, migrate), business identity and customer world v2, tenant isolation and organization scopes, ecosystem registry, concepts as versioned data, deep link, customer demo id stability, documentation consolidated by audience; the live workspace migrated to layout 2 | **Accepted 2026-12-09** |
| **Phase 2B Presales Demo capability adoption** | Authoring brief and fast loop, signals, anchors and comfortable scrolling, concepts, business-content lint, customer worlds and asset ids, composed-demo continuity, demo chapter ids and concepts, output lifecycle, Studio on request only, store and recording archive, stamps, telemetry, tests, pilot regeneration. No teaching-oriented behavior in Presales Demos | **Accepted 2026-12-10 as an implementation milestone (D-P11);** final demo quality acceptance is in Phase 3 |
| **Phase 3 Presales Demo Validation & Calibration** | Fresh recordings; the demo lifecycle validated end to end and calibrated; Knowledge Engine use verified on the demo path; the clean Demo reset (removal of the old demo test assets) first, after the user's cleanup approval | Not started (needs the cleanup approval, the user's go-ahead and fresh recordings) |
| **Phase 4 Demo-to-Guide Experience Composition** | Customer-contextualized guides alongside demos; contextual guide shortcuts from demo screens; return to the exact demo state; one customer context shared by guides and demos | Not started |
| **Phase 5 Multi-product & Production Readiness** | A second product's recordings with **Salesforce and MuleSoft as explicit validation candidates**; cross-product worlds and concepts; the **Knowledge Engine multi-product assessment** (product-scoped indexes, product and version metadata, concepts export, cross-product grounding with provenance, package manifests declaring their ecosystem: SOLUTION-GUIDE section 5.4); **independently managed knowledge bases** under `knowledge/bases/` (for example informatica-kb, mulesoft-kb, salesforce-data360-kb, salesforce-sales-cloud-kb), ideally one reusable Knowledge Engine with separate indexes and update lifecycles, assessed later with the independent Knowledge Engine project (decision D-P8); clean installation and portability on a second physical machine | Not started |
| **Phase 6 Production Reference Library** | The production library across products, only after Phases 2 to 5 are stable and validated | Not started |

### Phase 3 validation and calibration items (from Phase 2B)
1. Fresh, properly planned recordings from the inbox to an accepted demo; the user's visual review of highlights, scrolling, narration and business value.
2. Real discovery conversations for all four contexts (customer, industry, use case, product); one reference compared for several audiences.
3. Refinement written by the AI from a real request (the pilot's change was scripted); a newly composed demo with the new authoring.
4. World reuse between a demo and a guide, and between two demos, of one context; values of single screen elements do not reach the world yet.
5. Authoring efficiency: evidence and pack repeat unchanged content; `--check` cannot say whether a name is found; one text in two fields needs a
   manual workaround; the concept list in the brief could be narrower.
6. Performance: personalization is not cached (about 11 s on a large composed demo).
7. Knowledge Engine grounding judged by an expert; real names in captured screens found and replaced.
8. Small gaps: Reference Demos have no archive command; an older `studio.html` stays beside its demo after a rebuild.

**Principles:**
- Engine first.
- Presales Demos and Interactive Guides are equally important; independent intelligence for each, shared mechanisms where genuinely reusable.
- The user reviews and never edits by hand; final outputs are refined in natural language.
- No new Studio development (Guide Studio deferred indefinitely; Demo Studio only on request).
- Continuous performance improvement without compromising quality.
- Product-agnostic: no vendor in engine code; a second ecosystem is validated, not assumed.

## Backlog (approved requirements, not scheduled; each needs its own design and approval)

| Item | Origin | Note |
|---|---|---|
| Intelligent Learning Paths | Guide enhancement backlog (2026-12-07) | Organize guides by product, role, objective, sequence and prerequisites; the concept ids of Phase 2A prepare it |
| Interactive Knowledge Assessment | Guide enhancement backlog (2026-12-07) | Optional end-of-guide questions with feedback and links back to steps |
| Browsable product guide library | Presales Deep Dive requirement | Related to Phase 4 |
| Reference packages (distributable bundles) and shared libraries | Packaging and distribution | Outside the active roadmap; Phase 2A keeps it possible through manifests, logical ids and contracts |
| MCP server for the builder | MCP platform architecture | Readiness only: `--json` results, engine-recorded approvals, documented commands |
| Web application | Future applications | Readiness only: contracts and logical ids |
| Additional capture providers | Browser-extension integration and other recorders | Readiness only: the recording contract; Navattic is the one provider |
| Knowledge Engine retrieval traceability and persistence of refinement findings | W5 | Concept data is versioned; retrieval traceability is open |
| Compact standalone outputs (about 20 MB where practical) | W6 | Guides are 12 to 17 MB today |
| Branding | M08 backlog | No branding work is planned; multi-product testing moved to Phase 5 |
| Real-world workflow testing (M07.2) | Milestone backlog | Absorbed by Phases 3 and 5 where it overlaps |

**Reconciled on 2026-12-09:**
- **Moved into Phase 2B:** anchor intelligence and comfortable scrolling for demos; the business content standard for customer demos;
  demo reference independence and demo recording archiving.
- **Moved into Phase 2A (done):** stable asset identity and cross-world isolation (tenant isolation, organization scopes); product-concept
  placement and versioning; per-component engine fingerprint; the ecosystem registry; clean installation simulated (a second machine stays Phase 5).
- **Resolved in earlier phases:** the G5 carry-overs (browser walk in `factory.js check`; step ranges from task discovery); shared customer
  context (customer worlds, keyed by identity since Phase 2A).
- **Moved to Phase 5:** Salesforce and MuleSoft validation; the Knowledge Engine multi-product assessment.
