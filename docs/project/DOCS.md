# Documentation governance

Type: reference

How the Product Experience Builder's documentation is organized and kept current. The doc lint `factory/test/docs.test.js`
(part of `npm test`) checks the structure. There are no approval steps and no per-document owners. The map by audience is
[../README.md](../README.md).

## Folder structure

`docs/` is organized by audience; each subject has one authoritative document and the others link to it.

| Folder | Audience | Documents |
|---|---|---|
| `docs/README.md` | everyone | the documentation map |
| `docs/product/` | management and product | PRODUCT-VISION, PRINCIPLES, REQUIREMENTS, CAPABILITY-CATALOG |
| `docs/user/` | users | USER-GUIDE (prompt playbook), INSTALL |
| `docs/architecture/` | architects and technical readers | SOLUTION-GUIDE, WORKFLOWS, AI-INTELLIGENCE, CAPTURE-SPECIFICATION, DEMO-STUDIO |
| `docs/contracts/` | technical readers | recording, workspace, identity, addressing, demo-experience, ecosystems |
| `docs/project/` | contributors and AI context | CURRENT-STATE, ROADMAP, the active phase plan (if any), DECISIONS, LESSONS-LEARNED, DOCS |
| `docs/history/` | records, read only when asked | accepted plans, reports, validation records, earlier states of documents, `design/` |

Outside `docs/`: `README.md` and `QUICK-START.md` at the root, `CLAUDE.md` (principles, permanent rules, routing table),
`factory/standards/{shared,guides,demos,playbooks}/` (the normative standards) and `.claude/` (skills and the authoring agent).

## Four document types

Every document in `docs/` (except `docs/history/`), `docs/contracts/` and `factory/standards/` names its type in a `Type:`
line near the top. Documents moved to `docs/history/` are records.

| Type | Examples | Contains | Never contains | Read by agents |
|---|---|---|---|---|
| **standard** (normative) | `factory/standards/{shared,guides,demos,playbooks}/*.md` | Scope; numbered rules with stable ids (`**WRITING-4**`); the check that enforces a rule, where one exists; short examples | History, dates, milestone stories; a rule stated twice (cite its id instead) | Yes: the standard the task names, whole |
| **reference** (descriptive, current) | SOLUTION-GUIDE, CAPABILITY-CATALOG, PRODUCT-VISION, USER-GUIDE, INSTALL, `contracts/`, the documentation map, this file | What exists and how to use it, as of now | Plans; dated "measured on …" narratives (those are records) | Only when the task needs it |
| **state** (short, overwritten) | CURRENT-STATE (about one page), ROADMAP (active table and the next phase's scope), the active phase plan | Checkpoint, open decisions, next step, open lessons | Completed narratives | Yes, at session start |
| **record** (append-only) | DECISIONS, LESSONS-LEARNED, `docs/history/` (accepted plans, reports, earlier states) | Why and when | Active instructions | No, unless asked |

## Lifecycles

- **Rules.** A rule lives in exactly one standard, under a stable id `<STANDARD>-<n>` (the file name in capitals: `WRITING-4`,
  `SAMPLE-CONTENT-2`). Ids are never renumbered or reused. A retired rule keeps its id, marked "(retired)". Other
  documents and skills cite the id instead of restating the rule. Section numbers that commands cite (for example
  "COMPOSITION.md section 4") stay stable. Product-knowledge rules name the ecosystem registry
  (`knowledge/ecosystems.json`), not one vendor; product names appear only as labelled examples.
- **Lessons** (`LESSONS-LEARNED.md`). Each lesson is `### L-<n>: <title>` with `**Cause:**`, `**Resolution:**`, and either
  `**Absorbed in:**` (rule ids, checks or tests that now carry it) or `**Status:** open`. An absorbed lesson is closed:
  agents follow the rule or the check, not the record ("fix once, detect next time"). Open lessons are listed in
  CURRENT-STATE.
- **Decisions** (`DECISIONS.md`). Each decision is `### D-<id>: <title>` with Decision, Why, Rules out and Status
  (accepted, or superseded by another id). Ids are unique. A decision that constrains future work is also stated in the
  relevant standard or in CLAUDE.md. A new decision never rewrites an earlier entry: it is added, and the earlier entry's
  Status names what supersedes it.
- **Identity.** The official name is Product Experience Builder (PEB; repository and folder `product-experience-builder`); the engine is the Factory Engine (`factory/`). The earlier names
  (INFA Demo Factory, Demo Factory) appear only in records and in the one-line note of the vision and the solution guide. Records
  are not rewritten.
- **Plans.** A phase or milestone plan is a state document while it runs. On acceptance it moves to `docs/history/`.
- **At each acceptance (about five minutes):**
  - move the plan to `docs/history/`;
  - shrink the CURRENT-STATE narrative to about three lines;
  - confirm that open lessons are absorbed or still listed;
  - update the capability-catalog row;
  - update SOLUTION-GUIDE and USER-GUIDE where the change is visible;
  - **clean up (part of done):** move what stays of value to its existing home first (accepted outputs into the real
    workspace, evidence a later regression needs into `docs/history/`, review evidence into the item's `_internal/review/`),
    then remove the milestone's disposable artifacts: review copies and isolated workspaces, prototypes, scratch and probe
    files, temporary workspace copies, folders created outside the repository and the workspace, and leftover browser or
    server processes. Never create an archive or backup folder only to relocate clutter; ask when ownership or value is
    unclear. After the merge is verified (no commit unique to the branch, `main` equal to `origin/main`), delete the
    milestone's feature branch locally and remotely. Report what was kept where and what was removed.

## AI context

- CLAUDE.md holds the principles, the permanent rules and a routing table (task → the standards to read).
- Skills cite standard rule ids and sections; they do not restate rules.
- `docs/history/` is never read by default. Active instructions never point into it (the doc lint checks this).

## What the doc lint checks

1. Every governed document states its type; standards are `standard`, CURRENT-STATE and ROADMAP are `state`,
   DECISIONS and LESSONS-LEARNED are `record`.
2. Decision ids and lesson ids are unique. Every lesson is absorbed or open, and open lessons appear in CURRENT-STATE.
3. Standard rule ids are defined once, in their own standard, and every rule id cited anywhere exists.
4. Markdown links and named `docs/…` or `factory/standards/…` documents exist.
5. No standard, skill, agent definition, CLAUDE.md or state document points into `docs/history/`.
6. Every `factory.js <command>` named in an active document exists in the CLI.
7. Code embedded in built pages names no documentation path (moving a document never changes deliverables).
