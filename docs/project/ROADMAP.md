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
| **Phase 3 Presales Demo Validation & Calibration** | Fresh recordings; the demo lifecycle validated end to end and calibrated; product documentation use verified on the demo path | In progress since 2026-12-10. **Accepted:** the V5 experience and Reference Intelligence (D-P12 to D-P15), reference generation performance (L-90), Customer Demo Generation (D-P16), and the **Product Experience Capture integration** with its customer demo for stc (D-P23), now the only recording source, and **Performance Optimization** of customer demos (D-P24). The earlier validation demos were removed with their recordings |
| **Phase 4 Demo-to-Guide Experience Composition** | Customer-contextualized guides alongside demos; contextual guide shortcuts from demo screens; return to the exact demo state; one customer context shared by guides and demos | **Accepted 2026-12-11** (Explore How, D-P19); the remaining limitations are item 12 below |
| **Phase 5 Multi-product & Production Readiness** | A second product's recordings with **Salesforce and MuleSoft as explicit validation candidates**; cross-product worlds and concepts; reference bundles; **validation on a Mac** (installation, knowledge packages, offline search); clean installation and portability on a second physical machine | Not started, except the **product organization** (accepted 2026-12-11, D-P25) the **Knowledge Bases** (several products, accepted 2026-12-11, D-P26) and **Reference Bundles** with the onboarding (accepted 2026-12-11, D-P27). **Now: Feature Freeze, on a clean production workspace (D-P28); then Real-world QA;** real non-Informatica and cross-product validation is pending for the QA phase |
| **Implementation Playbook** (scoped exception to the Feature Freeze) | The third experience type: methodology-driven implementation coaching with progressive outcomes, connected deliverables, a Case File and guided practice ([PLAYBOOK-PLAN.md](PLAYBOOK-PLAN.md)) | **Authorized 2026-12-18;** P0 to P3.5 accepted; **P4 (creation, generation, refinement and lifecycle; general, industry and customer-inspired in one workflow) accepted 2026-12-19 as Implementation Playbook V1 and merged into `main`**; P6 removed (decision 24); next P5 (MDM Customer 360 healthcare) |
| **User Experience, Onboarding & Updates** (scoped usability and installation exception to the Feature Freeze) | Intent-based behaviour and one communication standard for every workflow; readiness summary and versions; then guided installation with GitHub distribution, and safe updates with notifications ([ONBOARDING-UPDATES-PLAN.md](ONBOARDING-UPDATES-PLAN.md)) | **Phases 1 and 2 accepted 2026-12-20 (D-P34)** and merged into `main`; **Milestone B (safe updates, concept merging, update notices) accepted 2026-12-20 (D-P35)** and merged into `main` (docs/contracts/update.md); guided installation and distribution: a separate milestone, not started |
| **Phase 6 Production Reference Library** | The production library across products, only after Phases 2 to 5 are stable and validated | Not started |

### Phase 3 validation and calibration items (from Phase 2B)
0. **The independent validation** on a recording of another product, authored by the standard method without hints (MDM became calibration, D-P15).
1. Fresh, properly planned recordings from the inbox to an accepted demo; the user's visual review of highlights, scrolling, narration and business value.
2. Real discovery conversations for all four contexts (customer, industry, use case, product); one reference compared for several audiences.
3. Refinement written by the AI from a real request (the pilot's change was scripted); a newly composed demo with the new authoring.
4. World reuse between a demo and a guide, and between two demos, of one context; values of single screen elements do not reach the world yet.
5. Authoring efficiency: the customer pack is split and read plan-first (2026-12-12, see item 17); evidence still repeats unchanged content; one text in two fields needs a manual workaround; the concept list in
   the brief could be narrower.
6. (done, 2026-12-11: D-P24) Performance: personalization was slow on large demos.
7. Grounding in the product documentation judged by an expert; real names in captured screens found and replaced.
8. Small gaps: a few guide messages name the earlier concepts folder, and `--check` cannot pass before `--apply`; Reference Demos have no archive command; an older `studio.html` stays beside its demo after a rebuild.
9. **Reference Intelligence, remaining limitations** (from the calibrated references):
   - highlight coverage: an overview that spans several related sections (a consolidated master record) tends to be highlighted too narrowly, above all after
     the review asks to avoid sample data that contradicts the words; a form area's label can name a later section, and a page area taller than the screen is not marked as such;
   - rows of a table with frozen columns are two elements, so the author pairs them by hand;
   - the review pictures show no cursor, and a status icon inside a highlight (not validated, error) can contradict the words unnoticed;
   - the brief leaves out existing product concepts that the screens do not name, and warns about "the same area" when its content changed;
   - privacy: the recorder's own identity and environment are replaced automatically; other people's names in the data are only reported (the user decides); a signed-in
     person without a recorded e-mail address is missed (L-89);
   - on large or dense areas the narration card can cover part of what it explains (seen on the earlier 52-step `idmc-platform-overview`);
   - some screen changes have no believable recorded click, so the presenter uses Next (three in that demo); a checkbox in an open panel is offered as the panel's opener; a source anchor that cannot lead to the
     next screen is marked only as "source anchor only", not detected as wrong;
   - the brief finds a repeated screen only next to its twin, not in a loop (A, B, A, B);
   - a generated demo cannot set a new click across a screen its reference skipped (a click kept from the reference works);
   - after the correction round only the changed steps are looked at again, not the whole demo; corrections can add new problems (three musts in one round of `idmc-platform-overview`);
   - contradictory data counts as avoided when no words mention it, even if a highlight shows it; highlights still tend to take the whole table or page when the words name one row or control;
   - a recorded entry longer than 60 characters is not typed live;
   - regenerating a reference for review beside the approved one has no command (a separate workspace folder was used), and an old content map stays in the reference's folder;
   - the Guide runtime may show a recorded multi-line entry empty (L-80); Guides were left unchanged;
   - the catalog's product concepts have no lineage or overlay concept, Data Marketplace none for terms of use or a request for new data; Data Marketplace and Product 360 have a small first set.
10. **Reference generation performance, remaining limitations** (L-90; no further optimization planned):
   - the time and tokens of a whole generation are estimated, not measured, until the next real one;
   - a recording with a signed-in person or organization is rendered twice, once for privacy detection (about 10 s, once per recording);
   - a step added or removed pictures every step again, because the step numbers show;
   - the highlight-size warning (35% of the screen) was set on one demo and only asks; the author and the reviewer judge;
   - under heavy load the player can carry out Next without showing the cursor (seen on `cdq-customer-profiling`).

**Principles:**
- Engine first.
- Presales Demos and Interactive Guides are equally important; independent intelligence for each, shared mechanisms where genuinely reusable.
- The user reviews and never edits by hand; final outputs are refined in natural language.
- No new Studio development (Guide Studio deferred indefinitely; Demo Studio only on request).
- Continuous performance improvement without compromising quality.
- Product-agnostic: no vendor in engine code; a second ecosystem is validated, not assumed.

11. **Customer Demo Generation, remaining limitations** (from the Mobily demo, approved 2026-12-10):
   - the time the customer world saves is not yet measured independently: compare a second demo of one customer with its first;
   - Full Product Journey (Standard) cannot take part of a reference, so such a demo is built in an adapted mode;
   - with the steps between left out, two captures of the same page state are not one destination, so a click that looks valid becomes Next (step 12 of the Mobily demo); the jump warning stays after
     `jump` explains it, and suggests steps outside the approved scope;
   - the search-word warning also names screens that the demo does not use.

12. **Demo-to-Guide, remaining limitations for the dedicated QA cycles** (Phase 4, accepted 2026-12-11; none is scheduled):
   - **Studio:** a demo built inside the Studio leaves its guides out; only the normal build includes them, and it needs the guide output in the workspace;
   - **Matching:** the AI maps guides to steps by meaning and no check judges the choice; a step whose asset no Guide Reference covers has no guide (in the Almarai demo the policy, domain and
     subdomain guides fit no step); a guide teaches the same task but does not show the demo's own systems and data sets;
   - **Personalization:** recorded technical names (`POLICY_ID`, `POLICIES`, `DW_CUSTOMERS`), the search word "Customer" and the text inside pictures (a customer-journey picture) stay as captured;
     some names keep an illustrative technology (Snowflake, Oracle, Tableau); the context pack does not list texts over 160 characters, so the check names them afterwards (L-97);
   - **Browsers:** tested in Chromium only; Safari and Firefox are not.

13. **Generation performance after the first PXC recording** (2026-12-11; PERF-1 to 4, 6 and 8 implemented and accepted on 2026-12-12 with the performance plan A1–A10; measured values in VALIDATION-BASELINE, history folder). Savings are
    estimates for a recording of that size (88 screens, 25.8 min without idle time); they overlap and do not add up.

    | Id | Recommendation | Cause | Estimated saving | Effort |
    |---|---|---|---|---|
    | PERF-1 (done, A1, L-115) | Detect a signed-in person without an e-mail address (greeting, order initials) before the evidence is made; includes an internal host shown as a link's text | L-89 | 3 min, only when it happens | Low to medium |
    | PERF-2 (done, 2026-12-11: customer demos; import, reference, guides and discovery render packed screens, A3/A4) | Keep pictures out of the expanded PXC screens while they are cleaned, compressed and rendered; embed each once | 22M characters per catalog screen, half of it duplicates | 1 to 2 min | Medium |
    | PERF-3 (done, A5) | Build a demo recording's playback on demand, as for guide recordings (verify first that nothing needs it) | Built at every import | about 1 min | Low |
    | PERF-4 (done, A1: six sample screens) | Detect privacy from the screens' text, without rendering them all | Every screen is rendered once just for detection | about 40 s | Medium |
    | PERF-5 (done, 2026-12-11) | Start the browser check in the same step as the final rebuild; no improvised waiting | A failed wait cost 4.9 min | up to 5 min, only when it happens | Low |
    | PERF-6 (done, A6; the marked elements in the brief: A10) | Check that a highlight and its click fit one view; flag hidden marked elements in the brief; name the `library.json` path in the skill | Found only by the review or by searching | part of a correction round (2 min, 1.8M tokens) | Low |
    | PERF-7 | Show near-identical neighbouring screens to the author once | All pictures are read, 28 of 88 visits are skipped | 10 to 20% of author tokens | Medium; quality risk, validate on an approved demo |
    | PERF-8 (done) | Record phase times inside `import` and `reference`, and a subagent's active time without idle | Not measured today | none; makes the QA reports complete | Low |

    Added by the first PXC guide recordings (2026-12-11; six guides, about 40 min without the review):

    | Id | Recommendation | Cause | Estimated saving | Effort |
    |---|---|---|---|---|
    | PERF-9 | Reuse the recording's evidence and rendered screens for its guides' briefs | 138 screens rendered again for evidence, 272 times more for signals | 3 to 5 min for six guides | Medium; the private map and slicing must give identical evidence |
    | PERF-10 | Check several guides at once, and shorten the settling waits | 85% of the check is waiting; run one by one | 2 to 4 min for six guides | Low (parallel, two or three at a time: L-98); medium (waits) |
    | PERF-11 | Privacy check: make a repeat after a map edit cheap, and propose fewer labels as people | Five repeats, 127 s | 1 to 2 min | Low to medium |
    | PERF-12 | Guide check: accept a choice in a check-box table; ignore an entered value that is already in its field | 9 of 19 author checks failed, part of them for this | part of an author's iterations | Low |
    | PERF-13 | Give guide authors a shorter reading list | 154k to 192k peak context each; 90% cache reads | 10 to 20% of author tokens | Medium; quality risk, validate on an approved guide |

    Confirmed by the first composed guide (2026-12-11, measured): the browser check is 80 to 88% waiting (PERF-10); 92% of the author's tokens for the entity plan are cache reads (PERF-13 applies to
    context authors too). An entity plan adds about 200 s and 1.74M author tokens, once per guide with dependent tasks.

    Suggested order for guides: PERF-10 (parallel), PERF-12, PERF-9.

    Also implemented with the plan: one page load per screen in `reference` (A2), a per-step browser check equivalent to the full walk (A7), the browser check beside the review in one correction round (A8), targeted correction authors (A9) and a smaller default brief (A10). Partly done: A2 (two page loads per screen instead of three to four: the evidence render stays separate, because the brief's click candidates need every screen's evidence first;
    one load needs the evidence and brief steps reordered), A5 (no playback page; direct packing at import deferred: it changes the shared pack entry point that deliverables and
    bundles use; estimated 35 to 40 s per heavy import). Deferred: A11 (screens shared across screens in the output; changes the storage format, separate approval), PERF-7, PERF-9 to 13, PERF-17 (PERF-16 superseded by the split pack, item 17).

14. **QA cycles report performance** (D-P20): every Demo and Guide QA cycle ends with the report of SOLUTION-GUIDE section 6.4.

15. **Composition Intelligence, remaining limitations** (D-P21, accepted 2026-12-11; none is scheduled):
   - a kept asset cannot be planned without at least one value, so `binds` alone is refused;
   - the leftover check passes over a baseline value that is also a context value in another task (found by reading the code; not seen in a guide);
   - the context pack does not list every shown field of an early appearance (a phone number was missing);
   - a renamed item keeps its recorded date, count, row position, memberships and blank fields;
   - dependent tasks are recognized less well for a product without asset identities or product concepts;
   - rolling a guide back to a revision from before these checks is refused when its tasks are not joined.

16. **First PXC customer demo, findings for the QA cycles** (stc, accepted 2026-12-11; recommendations only, none approved or scheduled):
   - **Hover labels:** a label open during the recording stays on the screen and can cover what is explained (L-106);
   - **Cleared pictures:** they leave a heading and an empty box, unreported; the pack does not say that a picture shows other data (L-107);
   - **Personalization checks:** the "thin description" warning judges a product name of seven words or more as a description; the search-word warning fires on values that fit; a personalized
     entry over 60 characters silently stops being typed (the pack now tells the author);
   - **Customer world:** the review's corrections disagree with the names the first build saved, until `customer adopt` (L-108);
   - **Privacy:** the old names stay in the demo's `_internal` folder by design, so only `demo.html` is shared. The build and `--check` now report a replaced name that is still on a screen.

    | Id | Recommendation | Cause | Estimated saving | Effort |
    |---|---|---|---|---|
    | PERF-14 (dropped: a build now takes 8 to 46 s) | Personalize and render only the screens a content-map change touches | A full build took 248, 242 and 210 s; the third changed one highlight and one text. Personalization and rendering are over half of each | 2 to 3 min per correction build | Medium to high |
    | PERF-15 (dropped: the pictures show the player, the build's renders do not) | Offer the review's pictures from the build's own renders | The review rendered all 68 steps again after each build, 47 to 50 s | about 45 s per review | Medium |

17. **Performance Optimization** (accepted 2026-12-11, D-P24; measurements in VALIDATION-BASELINE, in the history folder). The backlog is this table and the open items of 13; none is approved or scheduled:

    | Id | Recommendation | Cause | Estimated saving | Effort |
    |---|---|---|---|---|
    | PERF-16 (superseded by the split pack, 2026-12-12) | Show the author only what can be personalized first, and product controls in a short list | The pack is 140 to 160 KB, the larger part of the author's context | 10 to 15% of author tokens | Medium; quality risk, validate on an approved demo |
    | PERF-17 | Measure PERF-9 (guide evidence) again before doing it | The cache of screen hashes never worked on Windows before this sprint (L-109) | unknown | Low |

    **Customer Personalization Intelligence & Performance** (implemented 2026-12-12, awaiting the owner's fresh regeneration): the split pack supersedes PERF-16. Remaining limitations:
   - the author's reading is still 316 KB for a 26-screen story (target 200 KB; only `pack.md` meets 120 KB): the shared texts and product wording could shrink further;
   - `customer find` does not simulate the positions of a multi-text (`texts`) replacement;
   - `check.md` mixes two numberings: its older sections use the demo's step order, the new ones the screen numbers S<n>;
   - the memo budget (150 MB) is already exceeded in the workspace, so entries are evicted;
   - the source-world list is a review aid: with broad regulatory terms it is long (527 texts on the benchmark), and a regulatory hybrid is only as detectable as the listed terms.

18. **Knowledge Bases, remaining limitations and pending validation** (D-P26, accepted 2026-12-11; none is scheduled):
   - **pending:** validation on a Mac (setup, packages, offline search; Intel Macs have no retrieval runtime);
   - **pending:** real product validation: a MuleSoft or other non-Informatica recording, and a cross-product recording (only synthetic ones were tested);
   - **pending:** update and rollback with a real newer package (tested with a small synthetic Knowledge Base);
   - the main session can search another product's Knowledge Base when it names it explicitly; `doctor` finds only kept findings that carry a passage reference;
   - coverage is what the packages hold; there is none for Salesforce and Tableau;
   - found by the test review: nothing checks one control used as the click of two steps with different results, or a closing that claims more than the journey showed;
   - the shared `cdgc` concepts have no entry for data lineage, a data quality rule occurrence or a ticket.

19. **Recorder intent end-to-end validation, minor findings for the QA cycles** (`cdgc-ai-governance-regulation`, approved 2026-12-12; none is approved or scheduled):
   - **Id forms:** `knowledge search --for` accepts only `recording:demos/<id>`, while `evidence` accepts only the bare id; the authoring task templates should use one form both commands accept;
   - **Recording ends on an action:** import warns that the last click's result was not captured, but AUTHORING.md has no rule for it (the author ended on the last captured screen and noted it in open_questions);
   - **"Same area" warning:** it fires for different lists shown in the same place on consecutive tabs (AI agents, AI models); comparing content as well as position would avoid it;
   - **Data checks:** test-like names in long lists and contradictions in a scrolled part of a record (model properties) were found only by the review; a check for test/demo naming patterns in visible rows would find them earlier;
   - **Privacy coverage:** a creator name ("John Admin") is outside the detected private values; confirm whether such account names need detection;
   - **Review pictures:** two steps were marked as not settled although their pictures were complete and the browser check passed them;
   - **Narration precision (corrected in the reference):** four wording points (a widget count named as plans instead of templates, search results described more narrowly than shown, a followed use case left out of an association list, a generic description of a specific overdue obligation); the author's first draft could compare such claims with the visible values.


20. **Customer generation wall-clock (L-122, L-123; accepted 2026-12-13):** the simplified world-backed workflow produced three visually approved Zain KSA demos of a second recording in 10.7 to 13.8 min of generation (approval to the final build; target 15 to 20 min); the MoT acceptance run took 26.5 min (L-121: 41 min) and was accepted for overall quality with reservations about configuration personalization. Session totals and generation times in VALIDATION-BASELINE (benchmark QA cycle). What remains is in the backlog below.

21. **Industry portfolio (D-P31, L-136; accepted 2026-12-13):** the owner tested and visually approved a fresh end-to-end Aramco demo (Full Product Journey, 54 steps): about 25 of 39 use cases in the energy core business (previous run: 2), 3 cross-part review fixes (about 9), one review batch without a recheck, subagents 9.2M tokens (12.6M); generation 28.2 min after approval (previous run 23.0 min; L-122 target 15 to 20 min). Comparison of the three Aramco runs in VALIDATION-BASELINE. What remains is in the backlog below ("Industry portfolio follow-ups", "Aramco demo content limitations").

22. **Recorder-centred privacy and the e-mail fix (D-P32, L-191, L-192; accepted 2026-12-20):** privacy covers the recorder's environment and the real users the product shows as users, with a privacy level per recording; business e-mail addresses keep their distinctions; one keep-list rule. Found on a colleague's Data Profiling guide; the rebuilt guide was visually approved. Follow-ups are in the backlog.

## Backlog (approved requirements, not scheduled; each needs its own design and approval)

| Item | Origin | Note |
|---|---|---|
| Marketplace UX follow-ups | Marketplace acceptance (2026-12-20, D-P38, L-197) | (1) catalog presentation consistency: tables vary between runs (columns, a bundle as one row or its references as rows, about 15 rows exceeded in a full browse); (2) terminology: "Marketplace" and "Hub" are used side by side, choose one user-facing name; (3) discovery for very short product questions: a one-line question about a registered product without its Knowledge Base may be answered without the Hub check (accepted; no hook) |
| User Documentation Revamp | Onboarding acceptance (2026-12-20, L-196) | Apply the installation-guide approach to the rest of the user documentation (QUICK-START, USER-GUIDE, MAINTENANCE, BUNDLE-GUIDE): journeys for non-technical enterprise users with numbered steps, clear options and minimal prose instead of articles; reference detail kept apart |
| Implementation Playbook V1 follow-ups | P4 closure (2026-12-19, L-185 to L-189) | Non-critical, none blocking: (1) a repeat step's example items cannot follow a path (Najmat's SAP items on the defer path show a skip line, then the generic tab actions); (2) a plain `merge` refuses tasks whose methodology fields the last merge re-stamped (refinement uses `merge --replace`); (3) the remaining knowledge gaps (round 6: 30 partly answered, 19 unresolved, none critical; no documented in-place SAML conversion, Secure Agent sizing table for catalog work, IDMC metadata assignment to Databricks and SAP, the asset group of automatic rule occurrences); (4) Northgate T29 states that the order of workflow events is not documented; (5) the violet accent sits near the service colour |
| Guide panel scroll at learner step 14 | P4 closure regression (2026-12-20) | Pre-existing (also with the engine of `main` before P4): `admin-create-custom-role` and the guide composed from it report "learner step 14: panel 6309 jumped back to the top between screens of the same page"; the same message appears at learner step 27 of `cdp-explore-profile-results` (2026-12-20, technical check of the visually approved rebuild); investigate before the next guide work |
| Privacy follow-ups | D-P32 acceptance (2026-12-20) | None blocking: (1) potential person names in Demo recordings are still handled as before L-192 (the plan of 2026-12-19 wanted them reported for a decision); (2) a name written as one ALL-CAPS word, and person columns with non-English headers, are not recognized; (3) no organization scope is declared yet, so no level is inherited; (4) the masking of e-mail addresses in world-authoring input is unchanged |
| Self-service product and service registration | Plan of 2026-12-19 (history folder; owner decisions D3, D4, D5, D9) | A recording or methodology of an unregistered product or service registers it on use, from Knowledge Base vocabulary, with no knowledge-package change; the built-in registry seeded from the latest packages is **done** (D-P33, 2026-12-20: 27 Informatica and 33 MuleSoft services). Registration by name on a confirmed import (`--products "<ecosystem>:<service>=<Name>"`) is done (D-P34, 2026-12-20). Open: registration on use from Knowledge Base vocabulary; the candidates the owner left excluded (industry 360 applications, INFAConnect, PowerCenter naming, API Functional Monitoring, developer tooling) |
| Guide continuity: recorded bridging steps | Plan of 2026-12-19 (D6) | A composed guide includes recorded transitions between tasks when they are relevant for continuity, by contextual judgement rather than gap length |
| First-time customer generation performance | Benchmark QA cycle (L-122, L-123) | The first demo of a new customer costs the most: about 14 min of research, questions and brief before approval, then 13.8 min of generation with the whole world translated for the first time (7% render reuse). The MoT run took 26.5 min. Review and correction is now the longest stage. Later demos of a context reuse its mapping (10.7 to 11 min) |
| Configuration personalization | Owner's review of the MoT demo (2026-12-13) | Overall quality accepted with reservations about configuration personalization. The session reported: a core name ("EU AI Act → SDAIA") replaced inside longer EU-only labels, EU-only fields kept with a reason, and the gate flagging a term ("Conformity") that the new frame also uses |
| Industry portfolio follow-ups | D-P31 acceptance, Aramco (2026-12-13) | Engine and standard gaps of the accepted run, none blocking: (1) name stems do not reach identifiers joined by underscores, so 45 identifier and data set names were added by hand after authoring (about 7 min of the 28.2); (2) renamed records keep their old place in name-sorted lists (steps 17, 25 to 29) and the list-order check misses "Name ↑" tables; (3) the frame gate matches its old labels across case and hyphens, so the new label "High-Risk Area" was refused; (4) a part file's "other texts" written by `ref` are refused by the full build (recurring); (5) a person rename leaves the avatar initials (recurring); (6) `customer fix` corrections leave "differs from this context's world" warnings; (7) [rewrite] marks miss source-frame claims written as article numbers or "EU market"; (8) `customer prepare <short id>` resolves to the workspace folder, the full path works; (9) `customer find` misses some short values; (10) no owner for typed search values ("ai use case with claim") |
| Aramco demo content limitations | Accepted Aramco demo `ai-governance-energy` r003 (2026-12-13) | Non-blocking, kept as accepted: EU-only fields in the step 50 "SDAIA AI Ethics & Compliance Evidence" section (CE marking, EU representative, EU database ID, notified body, DoC, FRIA; no SDAIA equivalent); one fictional person holds every stakeholder role, as recorded; near-neighbour downstream names (Fuel Card ×3, Fuel Station ×3, Lubricants ×2); some recorded sample column names in data descriptions; "Al Rimal (fictive)" in a questionnaire text; the SDAIA tier wording from secondary legal summaries; ISO/IEC 42001 kept as an international standard |
| Chapter menu product names | L-129 | Chapter `product` values pass through as written, so ids (`cdgc`, `data-marketplace`) can reach the chapter menu; resolve them to the human-readable product or service names of the ecosystem registry and warn on unknown values |
| Technical Deep Dive intelligence refinement | L-130 | Narration quality judgments checked against overlay and chart values (not in the pack today); configuration that contradicts an adapted frame (cloud regions, data residency) named in the brief's limits; a predictable per-cue time; typed search queries settled in the brief's names; the name-restatement warning on definition fragments |
| Other benchmark QA findings | L-125 to L-128, L-131 | Task plan approval with `AskUserQuestion`; display names and initials in the private-data check; six small guide check and standard inconsistencies; guide availability in customer discovery (filtered `library` counts); settle timeouts that name no step |
| Privacy in captured references | L-89 | The test references with open questions were removed (D-P28). Detection without a recorded e-mail address (L-89) is best done before a new recording |
| Empty content handling | The user's review of 2026-12-10 | Areas left empty, for example where a picture was removed, and a highlight on an empty area. The rest of that review (screen coverage, narration planning, product switches) is done (L-96) |
| Intelligent Learning Paths | Guide enhancement backlog (2026-12-07) | Organize guides by product, role, objective, sequence and prerequisites; the concept ids of Phase 2A prepare it |
| Interactive Knowledge Assessment | Guide enhancement backlog (2026-12-07) | Optional end-of-guide questions with feedback and links back to steps |
| Browsable product guide library | Presales Deep Dive requirement | Not part of Phase 4 as accepted |
| Real non-Informatica and cross-product validation | D-P25 | For the upcoming QA phase: a real recording of another product and one of several products, from import to accepted output; only synthetic recordings were tested |
| Shared libraries | Packaging and distribution | Reference Bundles exist (D-P27); libraries shared live between workspaces stay outside the roadmap |
| MCP server for the builder | MCP platform architecture | Readiness only: `--json` results, engine-recorded approvals, documented commands |
| Web application | Future applications | Readiness only: contracts and logical ids |
| Additional capture providers | Other recorders | Readiness only: the recording contract; Product Experience Capture is the one provider (D-P23) |
| Knowledge retrieval traceability and persistence of refinement findings | W5 | Concept data is versioned; retrieval traceability is open |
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
- **Moved to Phase 5:** Salesforce and MuleSoft validation; the Knowledge Engine multi-product assessment (replaced by D-P26).
