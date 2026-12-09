# Solution guide: history record (as of 2026-12-09)

Type: record

The complete text of docs/architecture/SOLUTION-GUIDE.md as it stood before the Phase 2A-6 documentation governance rewrite, kept verbatim so that no dated milestone history or "measured on" narrative is lost. It is not an instruction. The current guide is [../SOLUTION-GUIDE.md](../architecture/SOLUTION-GUIDE.md). Links below that name documents now in this folder resolve here.

---

# Solution Architecture & Capabilities Guide

A living document. It describes the Demo Factory **as implemented today** (checkpoint: Presales Demos M01–M08, Interactive Guides G1–G3 and C1–C3, W1, F1 and Phase 1 GLC accepted;
see [CURRENT-STATE.md](CURRENT-STATE.md)). Ideas that are not built are listed only in section 12, "Deferred".
How to *use* the Factory is in the [User Guide & Prompt Playbook](USER-GUIDE.md).

---

## 1. Purpose and value

**What it is.** A local, offline "demo factory" for Informatica IDMC presales. You record a product journey once in
Navattic. The Factory turns that recording into a faithful, editable **Reference Demo**, and from the reference into any
number of **customer demos**. Each customer demo is personalized for one customer, audience and story. Every demo is
a single `demo.html` file that runs in a browser with no network, no login and no live system.

**Why it matters.**
- **Real product, not a mock-up.** Demos show the captured product UI: the original page structure, styles, icons and
  fonts. Nothing is redrawn or replaced by screenshots.
- **Capture once, reuse many times.** One recording supports many customer demos. The analysis of a recording is done
  once and reused.
- **Personalized in minutes, not days.** Customer research, a story for the audience, and coherent illustrative data
  (datasets, terms, people, values) are produced by AI. Deterministic code checks and builds them.
- **Safe to present anywhere.** Offline, no tracking, no calls to the recorded service, no customer data. All
  personalized content is fictional and labelled as illustrative.
- **You stay in control.** Every result opens in the Studio, where you can change steps, highlights, text and the look.
  AI refinement changes only what you ask for.

**Two kinds of demo.**

| | Reference Demo | Customer demo |
|---|---|---|
| Purpose | The full, faithful story of a recorded journey | One customer's story, audience and duration |
| Content | Original captured sample data | Personalized, illustrative data |
| Scope | Every recorded screen visit, in order | Whole beats may be omitted; nothing is reordered or invented |
| Lives in | `references/demos/<id>/` | `outputs/demos/<customer>/<demo>/` |
| Independence | Changing it never changes existing customer demos | Pinned to the reference revision it was built from |

Both kinds use one player and one Studio. Interactive product guides follow the same lifecycle with their own
**Guide References** (`references/guides/<id>/`, 5.9), made from separate guide recordings.

---

## 2. The big picture

```
  YOU (natural language, in Claude Code)
     │
     ▼
 ┌──────────────────────────────── Claude Code (AI) ───────────────────────────────┐
 │  skills: new-recording · customer-demo · refine-demo · demo-library               │
 │  AI work: story & narration · knowledge · customer research · personalization      │
 │           · reference selection · composition plans · refinement                   │
 └───────▲───────────────────────▲──────────────┬───────────────────────────────────┘
         │ MCP (optional, local)  │              │
 ┌───────┴──────────────────┐     │              │
 │ Informatica Knowledge    │     │              │
 │ Engine (tools/           │     │              │
 │ informatica-kb/): search │     │              │
 │ official product docs    │     │              │
 └──────────────────────────┘     │              │
                 │ compact briefs / packs        │ JSON decisions (story, content map, refinement)
                 │ (never raw HAR bodies)        ▼
 ┌──────────────────────────── Deterministic Factory (Node.js) ─────────────────────┐
 │  factory.js  ── one command over all tools                                         │
 │  import · evidence · validate & generate · personalize · build · check · cache     │
 └───────────────┬──────────────────────────────────────────────────────────────────┘
                 ▼
   demo.html (present)  +  studio.html (edit)        one folder per demo, offline
```

**The key idea: AI for meaning, code for bulk and safety.** The AI never reads raw recordings. Deterministic code
turns recordings into compact, structured evidence ("what is on each screen, with stable ids"). The AI makes the
judgement calls: the story, what each step explains, the customer world. It writes them as small JSON files. Code then
validates every decision against the evidence, refuses anything that would invent screens or break navigation, and
builds the demo. This keeps the output faithful, repeatable and cheap, because large data never passes through the
model.

---

## 3. The journey of a demo (pipeline)

```
 Navattic recording (HAR / ZIP / folder of HARs)  [+ optional context/ documents]
   or: Navattic editor URL ─► ⓪ CAPTURE ASSISTANT (optional, capture-assistant/) ─► validated HAR
        │  inbox/demos/
        ▼
 ① CAPTURE / IMPORT        import-har.js            → recordings/demos/<id>/          (captures, assets, original flow)
        ▼
 ② EVIDENCE                evidence/extract.js         → screen evidence (visible components, ids, transitions)
        ▼
 ③ REFERENCE AUTHORING     AI (fresh context)        → story.json + knowledge.json
        ▼
 ④ VALIDATE & GENERATE     demos/generate.js        → references/demos/<id>/demo.html + studio.html
        │
        ├──► ⑤ STUDIO editing (studio.html)  ──►  edits/<id>.edits.json  ──► rebuild
        ├──► ⑥ AI REFINEMENT (brief → refinement.json → apply = new edits revision)
        ▼
 ⑦ CUSTOMER DEMO
     discovery → research → reference selection (→ composition plan, if approved)
     → pack (customize.js) → AI: customer-story.json + content-map.json
     → build: validate · personalize captures · check content · demo.html + studio.html + report.md
        ▼
 ⑧ VALIDATE                build --check · build report · factory.js check · your visual review
```

---

## 4. Components and how they work together

| Layer | Component (`factory/`) | What it does, in plain terms |
|---|---|---|
| Entry point | `factory.js`, `paths.js` | One command for everything (status, inbox, import, reference, context, refine, customer, look, rebuild, check, knowledge, tidy, guide, capture). `paths.js` is the only place that defines the workspace layout (section 9); every tool uses it. Finds demos by any unique part of their name and finds the local Chromium. |
| Capture Assistant (optional) | `capture/navattic/assistant.js`, `factory.js capture` | Turns an authorized Navattic flow URL into one validated HAR in `inbox/demos/` (or `inbox/guides/`) (5.0). Independent of the importer, the Knowledge Engine, authoring and the player. |
| Capture | `import-har.js`, `recover-assets.js`, `asset-library/`, `capture/nesting.js` | Reads the Navattic HAR. Rebuilds every captured screen as a self-contained page with its own images, fonts and icons. Removes live links and scripts. Fixes text-encoding damage. Fills icons missing from the recording from a shared library. |
| Rendering and packaging | `capture/render.js`, `capture/reach.js`, `platform/pack.js` | Opens captured screens in an offline browser to measure what is visible. Results are cached by content (`.cache/render/`), so unchanged screens are never measured twice. `reach.js` is the one visibility and reach model shared by the player, the Studio and evidence extraction (5.4a). `pack.js` stores the stylesheets and assets that screens share once per deliverable (section 7). |
| Reference intelligence | `evidence/extract.js`, `demos/generate.js`, `evidence/docs.js`, `evidence/lookup.js` | Evidence extraction; validation and generation of references; optional document text extraction; shared narration warnings. |
| AI instructions | `standards/demos/AUTHORING.md`, `standards/demos/NARRATION.md`, `standards/demos/REFINING.md`, `standards/demos/CUSTOMER-DEMO.md`, `standards/demos/PERSONALIZATION.md` | The standards the AI follows: how to write a reference, a narration, a refinement, a customer story and a content map. |
| Customer intelligence | `demos/customize.js`, `content/text.js`, `demos/discover.js` | Reference library, pack for the AI, validation of the customer story, scoped personalization of captured text and images, content checks. |
| Player | `build-demo.js`, `player/`, `themes/` (keynote, gallery, storyline) | The presentation runtime inside every `demo.html`: tooltips, modals, highlights, beacons, chapters, keyboard shortcuts, focus zoom, dimming, automatic target scrolling. |
| Studio | `build-studio.js`, `studio/` | The editor inside every `studio.html`. It uses the same player for the canvas and Preview, and saves edits as a separate file. |
| Validation | `check.js` + rules inside generate/customize | Technical checks of stories, navigation, personalization and the built demo. |
| Product documentation (optional) | `tools/informatica-kb/` (independent project), `standards/shared/PRODUCT-DOCS.md` | Official Informatica documentation over a local MCP server, plus the product knowledge standard (local docs, web, reasoning; 5.3a–5.3b). |
| Schemas | `schema/` | JSON Schemas of the captures, flow, story and knowledge files. |

**Separation that keeps things safe.**
- **Captures are never modified.** Personalization writes new copies inside the customer demo.
- **Edits are a separate layer.** Studio changes live in `edits/<id>.edits.json` and are applied over the original
  flow at build time. Every replaced revision is kept in `edits/history/`.
- **Each demo folder is self-contained.** A customer demo copies the screens it needs and records which reference
  revision it was built from (`pin.json`). Rebuilding a reference never changes a customer demo.

---

## 5. Capabilities

### 5.0 Capture Assistant (optional): from a Navattic URL to the inbox
- **Three ways in:**
  1. A HAR you exported yourself goes into `inbox/demos/` (a guide recording into `inbox/guides/`).
  2. `factory.js capture "<editor URL>" --id <name> --guide|--demo` captures a flow into `inbox/guides/<name>.har` or `inbox/demos/<name>.har`. One of the two flags is required (no default): the purpose is decided by INTENT.md 1a from the conversation, asked once when unclear, together with a missing authorization statement.
  3. Adding `--reference` then imports it and prepares the reference. The rest of the reference workflow is unchanged.
- **Method:**
  - It opens the flow's editor page once, read-only, and reads the two responses the editor loads (the flow and the
    captures inventory). No clicks, edits, saves or publishes.
  - Screen snapshots and every referenced asset (fonts, sprites, images, also those referenced only by stylesheets)
    come from Navattic's public CDN without cookies, paced, with retries. No asset is left out because of its size:
    deliverables share assets (section 7).
  - It writes the HAR itself from fully read responses. DevTools and Playwright's HAR recorder drop bodies.
- **Authentication:**
  - You log in yourself in a normal, non-automated browser window (`capture login`), so Google sign-in works.
  - The Factory never sees or stores credentials. An expired session stops the run, and the automated window never
    shows a login page.
  - The session lives in `~/.demo-factory/navattic-profile` (Windows: `%USERPROFILE%\.demo-factory\navattic-profile`),
    outside every project (mode 700 on macOS). Its cookies are encrypted like a normal Chrome profile: with the macOS
    Keychain, or on Windows with DPAPI for your Windows account. Playwright's mock keychain, which would use a fixed key,
    is switched off. The profile is never copied between computers; log in again on each one.
  - Recommended: sign out of Google in that profile after logging in to Navattic.
- **Sanitized and validated before the inbox.** The HAR is checked in a private temporary folder:
  - it holds only Navattic flow, screen and asset entries, with no cookies, headers or credential fields, and no
    e-mail addresses in API data;
  - the flow has steps, and every screen snapshot is present;
  - a trial import with the Factory importer succeeds.

  Only then is the HAR placed in the inbox (written beside the target, then renamed). On any failure nothing is placed,
  and an existing inbox file or recording is never overwritten.
- **Provenance:** the HAR's `log.comment` records the tool version, the time, the steps, the screens and any missing
  assets.

### 5.1 Capture (import)
- **Source:** Navattic HAR exports (one HAR, a ZIP, or a folder of HARs such as view + edit exports). Navattic is a capture
  source only. No Navattic player code is used.
- **Each screen:** the original DOM, styles, fonts, images and SVG icons, embedded in the screen. Shadow DOM and complex
  SVG are kept. Links, forms and scripts are neutralised, and a strict content-security policy blocks every network
  request.
- **Repairs:**
  - text-encoding damage in icon fonts;
  - icons referenced from sprites that are not in the recording (taken from the shared asset library, which grows
    with each import);
  - elements the HTML parser would mis-nest.
- **Missing assets:** assets the browser had cached and therefore never recorded are reported. A cache-disabled
  supplementary HAR can supply them (`recover-assets.js harvest --har`).
- **Kind:** the inbox subfolder decides: `inbox/demos/` → `recordings/demos/<id>/`, `inbox/guides/` → `recordings/guides/<id>/`. A file outside the inbox needs `--demo` or `--guide` (Claude asks when unclear). Ids are unique across both kinds. Only demo recordings get a Reference Demo (`factory.js reference` refuses a guide recording).
- **Safety:** the original file moves to `recordings/<kind>/<id>/original/` only after the import is verified.
- **Original storage:** HARs there are stored losslessly compressed (`<name>.har.gz`, gzip level 9, about 7× smaller).
  The plain HAR is removed only after the archive decompresses to identical bytes; permissions and dates are kept.
  The importer and `recover-assets.js harvest` read `.har.gz` transparently, with the name and fingerprint of the
  uncompressed HAR, so a re-import matches the first import. Importing from another recording's `original/` copies
  the file. ZIP recordings are already compressed and stay as they are. Older uncompressed originals, and plain HARs set aside in `archive/`: `tidy --apply`
  (or `tidy --apply --originals`). Measured 2026-12-07: 8 original HARs 663 → 96 MB.

### 5.2 Reference generation
- **Evidence** (`extract.js`): every screen is rendered offline at its recorded size. Evidence lists what a viewer
  actually sees: sections, headings, tables, charts, tabs, buttons, values. Each item has a stable capture id. For
  every recorded screen change, it also lists the candidate elements the presenter clicked.
  - Controls that are off-screen in the captured state but reachable by scrolling a panel or the page are listed as
    `(scroll area)`, up to 60 per screen; they can be click targets (the player scrolls them into view). An inner
    label of a control already listed is left out.
  - `hidden` means genuinely not reachable on that screen: not rendered, clipped by a container without scrolling,
    outside every scroll range, or in a panel covered by a dialog.
  - Evidence from extractor version 2 onwards includes this. Existing references keep the evidence they were
    authored from; new evidence is produced only when a reference is extracted again (`factory.js reference <id>`).
- **AI authoring:** a *fresh* AI context, which has not seen other demos, reads only the evidence plus AUTHORING.md and
  NARRATION.md. It writes `story.json` (chapters, steps, titles, narration, what each step explains, where to click
  next) and `knowledge.json` (products, scenario, capabilities, value, screen purposes).
- **Validation** (`generate.js`): rejects a story that drops, reorders or invents screen visits, explains something not
  on the screen, or places a click target without evidence. Accepted stories become `references/demos/<id>/` with
  `demo.html` and `studio.html`.
- **Narration standard:** "Show the product, explain the capability, communicate the value. Don't narrate the screen."
  It gives warnings only, plus a duration estimate per step.

### 5.3 Knowledge enrichment (optional supporting context)
Documents such as a demo script, readiness guide or product documentation (PDF, Word, RTF, HTML, text, Markdown) can be
added in a `context/` folder next to the HARs, or later with `factory.js context`.
- Their text is extracted once and cached, with the first available local tool (`factory/evidence/docs.js`):
  - PDF: pdftotext, then PyMuPDF, then pypdfium2 from the Knowledge Engine's environment (the Windows default);
  - DOCX, ODT, HTML: macOS `textutil`, else a built-in reader (the document XML through the system tar);
  - DOC, RTF, RTFD, webarchive: macOS `textutil` only (on Windows, save them as DOCX or PDF).
- The AI uses them for terminology, messaging and value. The recorded screens remain the source of truth.
- Where a document and the screens disagree, the screens win, and the difference is noted in `context-notes.md`.

### 5.3a Product knowledge: how the AI combines its sources
The AI combines several sources to understand and explain the product. The standard is
`factory/standards/shared/PRODUCT-DOCS.md`. It works by judgement, not by quota: there is no search per step or chapter.

| Source | Role in the Factory |
|---|---|
| **Recorded evidence** (screens, elements, navigation) | **Source of truth** for what the demo shows and where the presenter clicks. Never overridden |
| Supporting context of a recording (`context/`) | the intended story, messaging and terminology of that journey |
| **Local Knowledge Engine** (section 5.3b) | **preferred** for official product facts: what a feature is and does, names, how it works, options. Offline, fast, versioned |
| **Web research** | fully available for product *and* customer intelligence: newer releases, release notes, product pages, industry use cases, regulations, customer facts |
| AI reasoning | connects capabilities to business value, chooses what matters for the audience, structures the story |

**Rules:**
- Prefer authoritative sources, i.e. official Informatica sources for product facts.
- Consider product versions, and prefer the release closest to the recording.
- Make no unsupported claims.
- Sources explain what the screens show. They never add screens, steps, elements, navigation, figures or integrations.
- Narration carries no citations.
- **What it gives:** business audiences get capabilities explained precisely in plain words, and technical audiences
  get how they work.
- **Reuse:** guides (F1): shared, cited product concepts per product in `references/knowledge/<product>/concepts.json`
  (section 7a), read by every guide brief, world, validation and composition. Demos: findings and their sources (`file
  p.N` and chunk id, or URL and date) in `product-docs.md`, in a reference's `_internal/intelligence/` or a customer
  demo's `_internal/customer/`. Later work reads them before looking anything up again. Customer facts stay in
  `customers/<slug>/customer.json`.

### 5.3b The Knowledge Engine: two independent projects
The official documentation is prepared by a **separate Knowledge Base (KB) project**. The Demo Factory only
**consumes** the result: it never handles PDFs, never indexes, and never edits the index.

```
 KNOWLEDGE BASE PROJECT (separate folder, its own Claude Code)          DEMO FACTORY (this project)
 ─────────────────────────────────────────────────────────────          ─────────────────────────────────────────────
 documents/<collection>/*.pdf     official Informatica guides
        │  rag index            incremental sync: extract, chunk, embed
        ▼
 index/docrag.sqlite            search index (text + vectors)
        │  rag export [--index-only] --archive
        ▼
 dist/informatica-kb.tar.gz           runtime bundle (first install,     ──copy──►  knowledge-updates/
 dist/index-update-g<N>-<ts>.tar.gz   engine or model change)                         │  factory.js knowledge
                                      index update (each refresh)                     │  (verify → install/apply → verify
                                                                                       │   → archive the package)
                                                                                       ▼
                                                                    tools/informatica-kb/   engine + model + index
                                                                       │  rag-mcp (local stdio server, offline)
                                                                       ▼
                                                                    MCP server "informatica-docs"
                                                                       │  search_docs · read_chunk · list_documents
                                                                       ▼
                                                                    Claude Code session + authoring subagents
                                                                       │  PRODUCT-DOCS.md: judgement, reuse, no citations
                                                                       ▼
                                                                    product-docs.md (findings) → story, narration,
                                                                    knowledge, customer demos, composition plans
```

| Responsibility | KB project | Demo Factory |
|---|---|---|
| Choosing and storing documents (PDFs) | ✔ | — |
| Indexing, chunking, embedding, retrieval quality (evaluation) | ✔ | — |
| Exporting packages (runtime bundle, index updates) | ✔ | — |
| Receiving packages (`knowledge-updates/`) | — | ✔ |
| Installing and updating, with verification and rollback | the engine's own commands (`rag verify`, `apply-update`, `rollback`) | runs them through `factory.js knowledge` |
| Serving knowledge (MCP server) | engine code from the bundle | registered in `.mcp.json` |
| Using knowledge in demos | — | AI workflows, per PRODUCT-DOCS.md |

**Package types**

| Package | When the KB project ships it | Size | What the Factory does |
|---|---|---|---|
| **Runtime bundle** `informatica-kb.tar.gz` | first install; engine code, embedding model or index schema changed | ≈37 MB (67 MB unpacked) | installs into `tools/informatica-kb/` and keeps the previous runtime in `archive/`; then `uv sync --frozen` and `rag verify` |
| **Index update** `index-update-g<N>-<ts>[.tar.gz]` | documents added, updated or removed (the normal case) | ≈33 MB | `rag apply-update` → `rag verify` |

**Safety of updates.**
- **Checks before installing:** the engine refuses a package whose checksum or size doesn't match its manifest, whose
  index schema or embedding model doesn't match the installed engine, whose database fails integrity checks, or which
  is older than the installed index.
- **Atomic swap:** the new index replaces the old one in one step. The previous index is kept for `rag rollback`.
- **Running sessions:** MCP servers pick up the new index on their next query, with no restart.
- **On rejection:** the package stays in `knowledge-updates/` and the installed knowledge is unchanged.
- **Existing demos:** they never change because the knowledge changed.

**Setup requirements**
- `uv` (installed here: 0.13).
- Internet **once**, for the first `uv sync`. It downloads Python 3.12 and four packages: onnxruntime, tokenizers,
  numpy and pypdfium2.
- Approving the `informatica-docs` MCP server once per user in Claude Code.
- About 210 MB in `tools/informatica-kb/`, including its Python environment.
- After that, everything runs offline. The engine has been tested on macOS arm64 and on Windows x64 (2026-12-08,
  `win_amd64` wheels from `uv.lock`, MCP verified in the main session and in a subagent; docs/history/MIGRATION-windows-2026-12-08.md).
- On Windows, quit Claude Code before installing a runtime bundle: its MCP server keeps the engine's files open.

**Installed now:** engine 0.2.0, index generation 2 (2026-12-06), 57 guides, 7,824 pages, 9,474 passages:
- MDM: Customer, Product, Supplier and Reference 360, Multidomain;
- Data Governance and Catalog (11 guides);
- Data Marketplace (8);
- Data Integration and Ingestion (22);
- Common Services (11, including the IDMC glossary).

Retrieval measured at export: hit@5 0.92. A search takes about 1 s, including the model load, and costs about 1.5–2.5k
tokens. The tool definitions cost about 0.5k tokens per session.

### 5.4 Studio (visual editor)
`studio.html` opens any reference or customer demo. You can:
- add, duplicate, delete, reorder and drag steps and chapters;
- change a step's screen with a thumbnail picker;
- choose the explained element and the click targets (beacons, outlines, beacon position);
- edit titles and narration;
- set dimming, type (tooltip, modal, invisible) and the default look (theme, accent, light or dark mode).

**Save** writes the edits file. **Build demo** writes `demo.html` with the same code the command line uses. Appearance
files carry a look from one demo to another.

### 5.4a Automatic target scrolling (player and Studio)
When a step starts, the player brings its targets into view, much as a viewer would scroll to them:
- **Order:** the main target first (the explained element, or the click target of a step without one), then the click
  targets. A click target is not revealed if that would push the main target out of view, so scroll movements never
  compete.
- **Which container moves:** the scrollable panels around the target, innermost first (lists, dropdowns, tables,
  panels, dialogs), vertically and horizontally, each only as far as needed with a small margin. The page itself
  moves only when the panels cannot show the target. Sticky or fixed product bars are kept clear of the target.
- **Never unnecessary:** a target already in view causes no movement. Re-rendering the same step (Studio edits, a
  theme change) doesn't scroll again, so a presenter's manual scrolling is kept. Scrolling or pressing during the
  movement stops it.
- **Smooth, then placed:** the movement is animated (about 0.3–0.55 s; instant with the system's "reduce motion"
  setting). The highlight and beacon follow it, and the tooltip appears once it has settled. Focus zoom moves to the
  target after the scroll.
- **Correct visibility:** what is "in view" follows the browser's real clipping rules, e.g. a dropdown positioned
  outside a clipped toolbar is visible although the toolbar clips its other content.
- **Fallback:** the direction pill (↑/↓ step number) appears only when a target cannot be revealed. Clicking it tries
  again.
- **Only what a viewer could scroll:** containers with `overflow: hidden` are masks (carousels, collapsed content) and
  are never scrolled, and the captured HTML is never changed.
- **Studio:** the canvas and Preview use the same player, so selecting a step reveals its targets the same way, and
  "Show on screen" on a target card reveals that element. The Studio's own panels never move.

### 5.5 AI refinement
After Studio edits, the AI writes or rewrites the titles, narration, chapter names and (only when asked) highlights of
the steps in scope.
- **Brief:** the code prepares a brief with the whole storyline, the steps in scope, the selected elements and pointers
  to the full screen evidence.
- **Apply:** the AI's `refinement.json` is applied as a new edits revision. Changes outside the scope are refused, and
  manual edits are preserved.

### 5.6 Customer personalization
1. **Discovery:** only the missing inputs (audience, duration, style, persona) are asked, in one question set.
2. **Research:** reliable public sources, with facts kept apart from illustrative assumptions. The research is saved in
   `customers/<slug>/customer.json` and reused by that customer's demos.
3. **Pack:** the code gives the AI everything it needs in one file. It holds the reference storyline, the knowledge,
   every visible text and where it recurs, content below the fold, entered values, data images and hidden names.
4. **Authoring:** the AI writes `customer-story.json` (chapters and steps for the audience, an intro and a summary, a
   persona if chosen) and `content-map.json`, the scoped replacements. Data changes; product UI stays. Menus, field
   labels, the configured model and Informatica names are kept.
5. **Build:**
   - validates the story and navigation;
   - personalizes the captured text, entered values, e-mail addresses and optional data images;
   - re-measures the personalized screens;
   - checks that every mapped name was found and no reference name remains in narration or on screens;
   - writes `demo.html`, `studio.html` and `report.md`.

Audience controls depth (executive, business or steward, technical, mixed). Duration is reached by choosing steps, not
by shortening text. With an unknown audience and duration, every reference step is kept.

### 5.6a Reference Library (G3.1a)
Two concepts, kept apart: the **Task Catalog** is the recording-level discovery of available tasks
(`recordings/guides/<id>/_internal/catalog/`; discovery material, never playable), and the **Reference Library** is the
unified, searchable collection of validated Demo References and Guide References. A task enters the library only through
a validated Guide Reference (the library keeps the task as provenance).
- `factory.js library [--brief] [--demos|--guides] ["<words>"]` (`factory/library/library.js`): derived on every call from the
  reference folders, never stored, so it cannot drift after a refinement, rebuild or re-import. Per entry: kind, title,
  steps (the current storyline), products and capabilities (from the reference knowledge), revision, state, provenance and
  who depends on it.
- State: **validated** (built, and current), **needs build** (files changed since the last validated build), **not built**,
  **no knowledge**. A Guide Reference's content revision (story, guide, knowledge, maps, evidence) is stamped in its
  `source.json` `validated` field by every successful `guide build` (not `--check`). Demo References use their edits revision.
- Upstream changes (a changed Task Catalog, a missing recording) are shown as information on the entry.
- Today a Guide Reference still needs its recording to rebuild, so the recording is an active dependency
  (`dependents()` reports it); self-contained guides and dependency protection are G3.1b.
- **Library metadata (AI, G3.1c):** `_internal/library.json` per reference (revision, summary, canonical product names,
  capabilities, `also_known_as` synonyms and acronyms), written once by an Opus subagent without touching the reference's own
  files, and valid while its `basis` (a hash of the reference's title, scenario, products and capabilities) is unchanged, so a rebuild,
  a text refinement or a new revision reuses it with no AI call; a semantic change makes it stale (the entry falls back to the knowledge, and the
  build, generation or refinement prints the hint). The AI writes the file without `basis` and `revision` from the one-line skeleton `library meta` prints (`schema_name: "library-meta"`, summary, products, capabilities, also_known_as); `library meta --apply` validates and stamps it.
  Superseded guides are hidden from the default listing (`--superseded` shows them) and stay in place with their dependents. Discovery by meaning is the AI reading `library --brief` / `--json`; the keyword search stays simple (every word
  must occur; no search engine, database or model router). `library meta [--check]`, `library uses <path>`.
- **Sample Content Intelligence (`factory/standards/shared/SAMPLE-CONTENT.md`):** "Preserve the product. Improve the content." Four dimensions
  (clean, consistent, contextual, enriched) over all visible business content, four classes (native labels, technical identifiers,
  configuration semantics, business sample values), decided by the AI in context. Guides (F1): the recording's business
  world (`references/worlds/<recording>/world.json`) is applied by every build of its references, never copied; customer
  worlds (`customers/<slug>/world.json`) carry a customer's translations across guides (section 7a). Demos may carry a
  baseline `_internal/content-map.json`, applied by the same engine before customer personalization (existing demos
  unchanged). Customer worlds in customer demos: future, not implemented.
- **Guide checks:** `factory.js check <guide id | folder> …` runs the whole technical and functional guide suite in one browser walk (section 8): runtime checks, the Coach's step and semantic checks and its interaction journey. Product-UI completion markers do not exist; the panel checkmarks do.
- **Guide recordings build no playback on import** (the guide pipeline never uses it); `rebuild <recording>` builds it on demand.
- **Automatic Guide References (new recordings only):** after `guide discover --apply`, `guide plan <recording>` classifies each
  task: covered, decided, candidate (possible duplicate) or ready (`factory/guides/auto.js`). `plan` also writes `catalog/plan.md`: one consolidated plan
  (objective, steps, prerequisites, reused subtasks, candidates or earlier versions with a recommended action, unassigned steps)
  that the user reviews at the **mandatory Task Discovery Review**. After feedback and `guide plan <rec> --confirm` (stamps the
  catalog revision in `decisions.json`), `guide new` runs and generation continues without per-reference approvals; a changed
  catalog needs a new confirmation. The AI judges candidates (TASKS.md); `guide decide <rec> <task> --skip|--keep-both|--replace <id>` records the
  decision durably in the Task Catalog (`catalog/decisions.json`, also for "no reference created"). `guide new` refuses a covered
  task and an undecided candidate. The AI may record `--keep-both`; skipping or replacing a possible duplicate is refused unless `--by user` (the user decided).
  `--replace` creates a new reference and marks the old one superseded; nothing is removed.
- **Safe refinement:** `guide refine <id> --request "…"` → AI edits work copies → `--apply --check` validates them and
  shows the warnings without promoting → `--apply` builds and validates a temporary
  copy, then archives the previous revision in `_internal/history/` and promotes; on failure nothing changes
  (`factory/guides/guide-refine.js`). Lightweight protection: there is no removal command; regenerating an existing Demo Reference stops while customer
  demos pin it (`--accept-dependents`), `import` and `guide new` never overwrite.
- `customer library` stays the detailed comparison view for reference selection (5.7); its approval workflow is unchanged.

### 5.7 Reference selection and approval (mandatory)
The library is read in two views, from the existing reference metadata (no new analysis):
- `customer library --brief`: a shortlist of every eligible reference: title, length, products and capabilities with
  their depth (storyline steps; one or two steps are a glimpse, not a journey). About a third of the full view.
- `customer library --only <id>,<id>`: the full entries of the candidates: scenario, personas, chapters,
  personalizable content, edits revision, versions of the same recording.

The AI compares the suitable references concisely: storyline and journey, capability coverage and depth, unique versus
overlapping content, audience and duration fit, and limitations. It then recommends one reference, or a composition
(5.8), with the reason, and asks you once. You can choose another reference or ask for a composition. It asks even
when only one reference fits or you named one; it says plainly when no recording covers the request.

Your answer is recorded in `request.json` as `selection` (approved references in order, each with its edits revision).
**Enforcement:** `customer pack` refuses without an approved selection, with references other than the approved ones
(or in another order), or when a reference has a newer edits revision than the approved one; then the AI shows what
changed and asks again. `customer build` checks the pinned references and revisions against the selection. Demos made
before this rule have no selection; they still build, but packing them again needs an approval.

### 5.8 Cross-reference composition
When no single reference covers a request, the AI recommends a composition with a **composition plan** (approving it
is also the reference selection: one question):
- the references and why each one;
- the capabilities included and excluded;
- the storyline and bridges;
- the limitations.

Nothing is built until **you approve it**. After approval:
- One sequential segment comes from each reference, and only the relevant beats are selected.
- A new modal "bridge" opens every product switch. Bridges tell the business story and never claim an integration
  or a click the screens don't show.
- One persona, terminology and content map run across all screens.
- All screens of the chosen references are copied, so the Studio keeps full flexibility. The references stay unchanged.

The build warns about orphaned lead-ins (a kept step whose click led into an omitted beat) and about repeated
explanations.

### 5.9 Interactive product guides (G1 runtime, G1.5 Guide References and layout, G2 guide intelligence: accepted 2026-12-07; G3 task discovery and catalog: accepted 2026-12-07)
A guide teaches one task on recorded screens; the learner clicks the highlighted control to continue. Architecture:
[GUIDE-ARCHITECTURE-PROPOSAL.md](GUIDE-ARCHITECTURE-PROPOSAL.md) (approved) and
[GUIDE-REFERENCES-AND-LAYOUT-PLAN.md](GUIDE-REFERENCES-AND-LAYOUT-PLAN.md) (approved). G1 delivers the runtime and the build path.
- **Guide Reference: build once, validate once, reuse many times.**
  - A Guide Reference (`references/guides/<id>/`) is a validated guide: the approved workflow, learning steps,
    educational content, anchors and sample configuration (its content map).
  - Its `guide.html` plays directly, so general product guides need no separate output copy.
  - It is made from a guide recording (`recordings/guides/<id>/`). Its `source.json` pins the recording's step range
    and the evidence fingerprint, so its evidence and AI authoring are not repeated.
  - Today: two Guide References. `cdgc-create-business-term` was regenerated by the G2 guide intelligence (the accepted G1
    version is kept in `archive/2026-12-07/g2-before/`). `cdgc-create-domain` was created from the task catalog (G3, accepted).
  - A guide made from a catalog task also pins `catalog: { recording, revision, task, steps }` (see *Task discovery and
    catalog* below). Guides without a pin (the first one) are unaffected.
  - Planned, not available: personalized guides in `outputs/guides/<customer>/<guide>/` pinned to a Guide Reference
    the way customer demos pin references.
- **Task discovery and catalog (G3)**: one catalog per guide recording, in `recordings/guides/<id>/_internal/catalog/`
  (discovery material: never playable, never selectable as a guide). Discovery runs once per recording; any number of
  guides then select a task, so nobody writes a step range by hand.
  - `factory/guides/tasks.js` (deterministic, evidence only: no rendering, no product-specific strings):
    - Reads the recording's whole-recording evidence (`catalog/evidence/`, extractor v2, blind). It is reused through the
      extractor's own fingerprint check, so repeated runs render nothing.
    - Prints a one-line-per-step **outline** and the generic **boundary signals**: returns to the start screen, URL-family
      changes, dialogs opening and closing, tab changes on one object, and persistent header text that appears and then
      disappears.
    - `--steps a-b` prints the evidence of those steps only. The AI reads it only where a boundary, action or
      completion state is uncertain.
  - `factory/standards/guides/TASKS.md` is the AI standard. The AI writes `catalog.json` (id, title, goal, steps, requires,
    prerequisites, completion state and the texts it shows, declared overlaps, shared subtasks with their occurrences, and
    `unassigned` ranges with a reason).
  - `guide discover <recording> --apply` validates the catalog:
    - ranges are in bounds and ordered;
    - the completion step is the task's last step, and the screen shows the stated texts;
    - no progress marker that appeared during the task is still active on it;
    - subtasks lie inside their tasks;
    - overlaps are declared;
    - every step is in a task or `unassigned`;
    - no private data appears in the catalog text.

    It then stamps the recording fingerprint and a content **revision**, and writes the readable `catalog.md`.
  - **Private data is replaced before the AI sees it.**
    - Everything `tasks.js` prints has the recording's `catalog/private-map.json` applied (e-mails are masked).
    - `guide discover <recording> --private-check` checks every screen (person columns such as owner, steward and created/modified by, the header user menu,
      avatar initials, e-mail addresses, and mapped values still visible after the map). Since the GLC closure, a person-shaped button or text is also checked
      when the label above it or to its left names a person role (stakeholder, owner, created by …; list siblings are not labels), and every
      mapped or found full name yields its initials, user-name and short forms, flagged wherever they appear. It reports uncovered values
      **masked** and otherwise only counts and locations. Product labels such as Log Out, tabs or headers are never mapped as people.
    - `--fix` adds synthetic replacements without printing them. Nothing else is printed until the map covers them. It reuses a replacement only
      from recordings of the same tenant (the dominant captured host, compared in memory, never printed or stored); other tenants get their own.
    - The discovery outline also prints **product hints** (header and service labels, page-title segments, URL path areas, the existing
      product concepts); the catalog and world authors set the product from them and ask only when ambiguous (TASKS.md).
    - `guide new` copies the map into the guide, so the guide's screens, evidence and brief are sanitized as in G2.
  - **Selection in natural language.** `guide tasks ["<words>"]` ranks the tasks and shared subtasks of every catalog by
    words. `guide new --task "<words or id>" [--id x] [--from <recording>]` resolves the task. If several tasks fit, it
    lists them and writes nothing.
  - `guide new` requires the recording's business world, then writes `source.json` (recording, the catalog's step range,
    maps, and the **catalog pin**), the private map, an empty `content-map.json` (task values only; the world applies
    automatically) and the reference's own recorded source (`recording.json`, `screens/`; F1). The author adds task values
    by `GUIDING.md` 5.
  - **Stale-source protection.** Every `guide brief` and `guide build` of a pinned guide checks the pin and stops, with
    the difference, when:
    - the catalog is stale against its recording;
    - the task is gone;
    - the task's steps moved.

    Only `--update-source` accepts a moved task (the story and guide must then match the new range), and a stale
    catalog is never accepted: run `guide discover` again. A new catalog revision with the same task is a notice only.
    Nothing is rebuilt silently, and `references/guides/cdgc-create-business-term` (no pin) is never touched.
  - `status` lists the task catalogs (fresh or stale) and the guides made from each task.
  - Not part of G3: removal and re-import protection of recordings used by guides, and a guide spanning several tasks (G5).
- **Two content layers:**
  - `story.json` is the faithful sequence: one step per recorded visit, validated by the unchanged reference generator.
  - `guide.json` (schema 2) is the learner layer. Per step it gives a role (intro, action, review, transition, done), the click target (default: the suggested meaningful control), a focus region, learning text and the internal reasons (`incidental`, `inferred`, `why`, `refs`); `content_choices` record each sample value (recorded → chosen, kind text/option/setting, step, dependencies). It also holds the groups (one learning objective, several consecutive actions, each on its own recorded state) and the task (goal, duration, prerequisites, outcome, next steps).
- **Guide intelligence (G2)**: deterministic code finds the facts, the AI writes the meaning, deterministic code validates.
  - `factory/evidence/anchors.js` (generic, reusable; demos may adopt it later with approval) measures on a rendered
    screen what a recorded interaction element really is: its meaningful control (the list item rather than its inner
    text, the visible check box rather than its hidden input), the field row (label + control), the open list and its
    options, the enclosing components, the selected elements and the titled sections (review regions).
  - `factory/guides/guide.js` slices the task's screens in two stages: **source** (private maps only: the pinned
    evidence the AI reads, with the recorded values) and **learner** (all maps, also the sample values). It derives
    per-visit **signals** (recorded interaction, suggested target and region, entered values, dialogs and navigation,
    loading states, selections without a recorded click, group candidates) and writes the **authoring brief**
    (`factory.js guide brief <id>` → `_internal/authoring/brief.md`, `signals.json`).
  - `factory/standards/guides/GUIDING.md` is the AI standard: learner steps by objective, transitions, inferred actions, groups
    across screen states, targets and regions, guide voice, learning content, sample content and supported option
    choices (KB, web and reasoning; NARRATION.md and PRODUCT-DOCS.md apply).
  - Signals also flag **preselected choices**: an option shown selected before a confirming click (Create, Select,
    OK). The default is not assumed to be right, and GUIDING.md asks for an explicit learner selection. The build
    warns when none is made, and also when learning content names terms that the step's screen does not show.
  - Signals also flag a **settled state**: a visit without a recorded interaction that shows the value entered on the
    previous visit, with that visit's recorded control still on screen (matched by kind, label and box, because
    capture ids are renumbered per capture; `common.js` `twinOn`). A typed value has no click, so the recording
    attached the next click to the screen captured before the value appears. The learner action for that click is
    shown on the settled visit (its default target), never hidden as a transition (GUIDING.md 1.3).
  - Validation (in the build): every recorded interaction maps to exactly one learner action on its visit or its
    settled visit (or is incidental with a reason; the last screen's interaction leads out of the task and is optional); every entered value appears in an
    instruction; **stale screen state:** a later step shown on a screen captured before an entered value appears, with
    the field visible in the same dialog state, is an error when the next visit is its settled state, a warning
    otherwise; inferred actions need a visible target and a visible effect; no redundant steps; groups are
    consecutive, one chapter, ≤ 6 actions, with an objective; content choices agree with the instruction, the open
    list (an option must be offered there and be the click target), dependent fields and the result screen, and the
    recorded value no longer shows; targets are visible, reachable and precise (≤ 25% of the screen); learner text
    limits, no internal references or private data. The report `_internal/report.md` lists the coverage, inferred
    actions, choices and learner steps.
  - **Instructor voice and configuration (GUIDING.md 5a):** guides teach the product and its business concepts, and never mention
    the recording or the authoring process (the build rejects such learner text). The author distinguishes native or standard
    items (documented, or the product's fixed UI), organization-defined (custom) items and sample data. Business terms such as
    data owner and data steward stay in titles and summaries. The instruction names the on-screen label, and an
    organization-defined item is explained once, naturally, where the learner meets it. No permissions or behaviour are
    invented, and an uncertain item is not classified. The build warns when a bold label that looks custom (`cus`, `custom`)
    has no explanation in its step or group.
- **Build** (`factory/guides/build-guide.js`, `factory.js guide build <id>`):
  1. Slices the task's step range of the recording in temporary folders (source and learner screens).
  2. Applies the guide's maps through the customer personalization engine: private data (also in hidden `data-*` attributes), then the sample values.
  3. Reuses the pinned evidence (source screens) when the extractor's fingerprint still matches. A changed recording or private map **stops** the build until `--update-source`. A sample-value change needs no new evidence or authoring.
  4. Validates both layers (above). The targets are measured on the learner screens with the shared offline renderer.
  5. Writes one offline `guide.html` containing only the task's screens, and the report.
  - Derived screens are cached in `.cache/guide-screens/`, and the anchor measurements in the shared render cache, so a rebuild takes about 10 s (about 2 minutes uncached).
- **Shared player, no second engine:**
  - The guide uses the same player, packing, frames and keyboard handling as demos.
  - Guides plug in through opt-in extension points (`DemoPlayer.host()`): their own overlay, product clicks, a prepared screen change with crossfade, the preload moment, and a kept zoom view. Demo templates never call them.
- **Coach Guide Template:**
  - `factory/runtime/themes/coach/` is a template of the *guide* family (`theme.json`). Demos don't embed it, and guides embed only it.
  - The guide runtime `factory/runtime/player/guide-runtime.js` provides the approved behaviour (docs/project/DECISIONS.md D-G1):
    - one continuous smart cursor (holds, waits for the target, glides on an arc with a trail, presses, pulses; reduced motion respected);
    - rest points that never cover the label;
    - scrolling through the shared reach model (`capture/reach.js`, inlined into guides as `GUIDE_REACH`). It covers
      nested scroll containers and layout-only regions (no box of their own). The step's region (the target with its
      context) is placed in a **comfortable zone**: no scrolling while it sits at least about 18% of the container
      height (40–160 px) from the edges and sticky bars; otherwise its centre moves to the container's centre, as far
      as the scroll limits allow (opt-in `reveal(el, touched, m, { comfort: true })`; demos keep the least-distance
      default). The click target is then made visible if needed, the target's visibility is verified after scrolling, and the cursor rests only on the target's visible
      part. When the target is not visible, the cursor steps away instead of being clamped to the edge;
    - prepared, crossfaded screen changes, and smooth same-screen scrolling;
    - transitions skipped;
    - click-to-advance, with a wrong click re-guiding;
    - prepared screens and keys ← → Enter Space PageUp PageDown.
  - The Coach template (`shell.html`, `theme.css`, `theme.js`; approved C2.2 design, docs/project/DECISIONS.md D-G2) is one unified
    presentation for single-task Guide References and composed guides (a single-task guide is one task):
    - **Header:** the current task (number and title; the guide title on full-page moments and in single-task guides),
      the chapter navigation of the active task (full titles when they fit, otherwise numbers plus the current title),
      one compact progress ring with the only step counter, and the controls: focus zoom, hide/show panel, fullscreen,
      appearance, more (restart, keyboard shortcuts).
    - **Step view:** a narrow learning panel on the left and the live captured screen on the right, in its captured
      aspect ratio. Hiding the panel (H) enlarges the screen and shows a floating instruction bar with Back and Next.
    - **Learning panel:** the step title; for grouped actions a segmented progress and "Action n of m"; one card with
      "Do this now" (or a neutral "Check on the screen" for review steps), the action title and the instruction; a small
      "or →" hint; "Also in this step" (completed and upcoming actions, neutral markers, no strikethrough); one
      **Learning Insights** flow (paragraphs, bold subheadings such as Understanding options, Best practices and
      Important considerations, bullet lists, options as term and description, tips as a quiet callout with an icon).
      Instructions are rendered from structured data (C2.3, `step.ui`): the build classifies every bold label of an
      instruction from the evidence (the target control's labels, or the review section; the guide's sample values),
      so the control to click or check is highlighted, a sample value written into an older instruction is a neutral
      chip, and other native labels stay plain. A step's `example` (guide.json) is shown as **Example** under the
      instruction and in the floating bar. Guides built before C2.3 fall back to the earlier wording rule. A group's context (`groups[].learn`) stays across its actions. Content is shown only when present.
    - **Full-page moments:** the opening (title, lead, "About n min · n tasks · n steps", Start learning, a "Before you
      start" dialog without layout shift, the learning path capped at 5 items with the rest in Contents, and the live
      first screen in a tilted preview with a cursor gliding to the first target); a transition card before every later
      task of a composed guide (task progress, what the previous task achieved, the next task's purpose and chapters);
      the completion (what was achieved per task, tiles for more than 4 tasks, next steps, restart).
    - **Contents drawer** (C or the header): tasks, chapters and the current chapter's steps, progress, expand all, a
      filter from 6 tasks, restart; scalable to 20+ tasks.
    - **Appearance:** Light, Dark or System; six preset accents or a custom colour, with computed contrast for text,
      filled controls and indicators. Order: `guide.json` default, then the learner's last choice (remembered in the
      browser), then the URL (`?mode=`, `?accent=`).
    - **Keys:** ← → Enter (runtime), C contents, Z focus zoom, H panel, F fullscreen, R restart, ? shortcuts, Escape closes.
    - Viewport-safe tooltips; no resizable panel, compact mode or copy buttons (removed by the C2.2 design).
    - The player keeps the live stage in its own layer over `#stage-slot`, so popovers, the drawer, the dialog and the
      floating bar live in a top layer (`#co-top`). On the opening and task cards the slot lies over the preview
      placeholder and the stage is tilted with CSS; on narrow windows (≤ 960 px) the preview is hidden.

### 5.9a Guide composition (C1 request, selection and coverage: accepted 2026-12-08; C2 composed build and C2.1 guide intelligence: accepted 2026-12-08)
Plan: [GUIDE-COMPOSITION-PLAN.md](GUIDE-COMPOSITION-PLAN.md).
- **What it is:** a standalone interactive guide made from one or several existing Guide References, generic or for a
  customer.
- **Independence:** this is the interactive-guide generation path, independent of the Presales Demo business logic.
  - It shares only generic infrastructure: `paths.js`, the Reference Library (`library.js`), and later rendering, the
    player core and packing.
  - Its own code: `factory/guides/compose.js` and the AI standard `factory/standards/guides/COMPOSITION.md`. It reuses the guide
    code (`guides/tasks.js` catalogs, `guides/guide.js` sources and evidence).
  - It neither calls nor extends `factory/customer/`.
- **Discovery is task-oriented:** the tasks or a learning objective are required, a customer and instructions are
  optional, and there are no audience or duration questions.
- **`guide compose list`** is the composition view of every Guide Reference:
  - its task goal, chapters and learner steps, learner prerequisites and outcome;
  - its catalog task. An unpinned guide is matched by its step range;
  - the catalog relations between tasks (`requires`, "(Tn)" prerequisites), resolved to Guide References when one
    exists;
  - the catalog tasks that have no Guide Reference.
- **The plan:** `<output>/_internal/compose/request.json` (`guide-request` v1), written by the AI.
  - It holds the user's words, the objective, the optional customer and instructions, and each requested task with its
    coverage (`covered`, `partial`, `missing`, with notes).
  - It also holds the prerequisites (offered Guide References with `include`, and learner prerequisites), the
    sequence, an optional shared context, and the approval.
- **`guide compose check`** validates the plan and writes nothing:
  - the folder: `outputs/guides/general/<guide>/` or `outputs/guides/<customer>/<guide>/`;
  - the references are validated and not superseded;
  - the coverage notes, and that the sequence holds exactly the requested and included references;
  - catalog order and unoffered prerequisites (warnings), and recordings joined without captured navigation (note);
  - one unchanged reference means direct use;
  - an approval matches the sequence and the current revisions.

  It prints the plan for the single approval.
- **`guide compose pack`** handles an approved plan:
  - It verifies each reference: validated revision, and its sources reproduce the pinned evidence on this computer
    (`guides/guide.js` screens and evidence, read-only). A reference that fails is refused, and nothing is pinned.
  - It writes `pins.json` (reference, revision, evidence and recording fingerprints, steps, task) and `pack.md`.
  - `pack.md` holds the request, the coverage, and per task the goal, outcome, prerequisites, chapters and learner steps,
    content choices, sample world and knowledge sources. It also lists what crosses tasks: the recordings, values already
    shared, and the rule that no relationship is claimed unless the screens hold it.
- **C2.1 learning-journey selection (evidence-based, product-neutral):** `guide compose list` adds each reference's
  start and end application (the first part of the recorded page title of its first and last screen) and three
  kinds of relation:
  - catalog `requires` and "(Tn)" prerequisites;
  - **entry**: a reference that starts in one application and ends in the one another task starts in;
  - **mentioned**: a learner prerequisite that names another reference's title words, product name aside.

  `check` makes a catalog or entry reference that is neither in the sequence nor listed with
  `include: false`, a `reason` (`covered`, `unnecessary`, `excluded`) and `why` an error. It warns when such a reference
  comes later. A mentioned relation is a note for the AI to judge.
- **C2.1 writing standard:** `factory/standards/shared/WRITING.md`, used by GUIDING.md and COMPOSITION.md.
  - `factory/content/writing.js` checks it: Title Case, sentence case, product repetition; restated titles are listed.
  - Guide References: `guides/guide.js` validate adds warnings for task, chapter, step and group titles. Existing
    references keep validating, and their revisions don't change.
  - Composed guides: composition schema 2 adds `tasks` (title and one title per chapter). The build refuses a title
    that isn't Title Case. Since C2.3 titles may be rephrased (WRITING.md "Intelligent rephrasing"): the build lists each
    restated title ("original" → "new") for review and warns about titles over about 6 words. It warns when the
    introduction leaves out a task or a non-access prerequisite matches a task of the guide.
  - The Coach shows these titles. The template is not changed.
- **C2.3 educational intelligence** (shared by Guide References and every composed guide, generic or customer; the
  Presales Demo path is not involved):
  - Standards: GUIDING.md 3 (granularity around learning objectives), 4 (titles, bold only for native UI labels),
    **4a instruction versus example**, and the learning insights rules (implementation knowledge: why, options, best
    practices, considerations; no filler; not every step); WRITING.md "Intelligent rephrasing"; COMPOSITION.md titles.
  - Content model: optional `example` per learner action in guide.json (string or list; schema stays 2). The validator
    accepts entered values and content choices in the instruction **or** the example, rejects an example on a
    non-action, in bold or over 160 characters, and warns once when instructions still write sample values into the
    instruction.
  - The build derives `step.ui` (target labels, value labels, examples) for the Coach; composed guides carry it over
    unchanged. Existing guide content keeps validating; the warning shows what a refinement would improve.
  - **Capability, not scenario** (round 2): sample content stays in instructions, examples and insights. The summaries
    (goal, outcome, 2–4 consolidated achievements, prerequisites, next steps, opening and completion; composed
    introduction, transitions and completion) are concise and capability-oriented (WRITING.md "Summaries",
    `writing.js` `sampleHits`, `sentenceCount`, `MAKING`). References get warnings; composed text gets errors.
  - **Evidence interpretation** (`guides/guide.js` signals): a value is "Entered" only when its field was on the screen
    before the action (or the action is on it), the value changed and the input is rendered visibly afterwards.
    Restored searches, prefilled forms and hidden inputs are screen state. An `example` must be the action's own input or
    choice on the screens (error); a content choice linked to a step that doesn't enter or choose it warns; display-only
    content is `"kind": "display"` without a step.
  - **Guide titles** name the collective learning objective (WRITING.md "Guide titles"); a title that strings task
    titles together warns.
- **Dependencies:** `library uses` lists guide outputs whose `pins.json` pins a reference. The existing replace guard
  therefore protects pinned Guide References too.
- **Unchanged single references are used directly** (D-G3). A composed `guide.html` embeds the screens it needs, so it
  is standalone. G3.1b stays deferred, and the outputs stay compatible with future Reference Bundles.
- **C2 composed build:** `guide compose build <dir> [--check]` (`factory/guides/build-composed.js`).
  - **Inputs:** the approved plan, `pins.json`, and the AI's connecting text `composition.json` (COMPOSITION.md 6: title,
    optional product, introduction lead and consolidated prerequisites, one transition per later task, completion title,
    lead and next steps). Word and count limits are checked.
  - **References are unchanged:** each must still have its pinned revision. Each is then validated by `prepare()` from
    `build-guide.js`, the same code as its own build: pinned evidence, the faithful story, and the learner layer
    (coverage, targets, content choices). This runs read-only. Any failure stops the build, and nothing is written.
  - **Merge (deterministic):** the flows and chapters are joined end to end. Every reference's learner steps, groups,
    recorded interactions, learning content and sample values are kept unchanged, and only the screens the tasks use are
    embedded. Each reference's own opening and completion are replaced:
    - the guide introduction stands on task 1's opening screen;
    - a task card stands on each later task's opening screen;
    - one completion summary stands on the last task's final screen.
  - **Coach (multi-task):** active only when `GUIDE.tasks` is present; single guides build identical guide data.
    - The header shows the tasks on the cards and the current task's chapters during its steps.
    - The task card shows the previous task's achievements, the transition, and the next task's own opening text.
    - The completion lists every task's achievements.
    - The runtime treats the task card (kind `task`) like the introduction and completion.
  - **Output:** `<dir>/guide.html` (shared player, Coach, guide runtime; offline) and `_internal/compose/build.json`
    (references, revisions, evidence, counts).
  - **Independence:** it uses only guide code and shared infrastructure (pack, reach, player assembly). Nothing in the
    Presales Demo workflow is called or changed.

### 5.9b Guide business context and personalization (C3, accepted 2026-12-09)
- **Purpose:** one coherent business story across a guide's tasks, generic or for a customer. The sample content on
  the screens and in the learning text belongs to one organization, one set of assets and one vocabulary. The product,
  its configuration, the recorded interactions and the approved educational content are unchanged.
- **Code:** `factory/guides/context.js` (guide path only), used by `guide compose pack|context|build`. Standard:
  `factory/standards/guides/COMPOSITION.md` 7.
- **Data:** `<output>/_internal/context/context.json` (`guide-context` v1, written by AI) holds:
  - the scenario (organization, unit, summary, fictional personas);
  - assets with stable ids (`type:name`), whose `values` map each baseline sample value of the references (or a
    recorded value they kept) to its context value, and whose `binds` name the baseline asset ids they stand for;
  - optional rewrites (`text[]`: example, learn, or a short scenario `note`), task framing (`tasks[].lead`), `keep`,
    `sources` and `limits`.
- **Derivation (deterministic, in memory; references are never written):** for each reference, `derive()` produces:
  - an **overlay content map** applied after the reference's own maps, on the learner screens only. Each entry uses the
    scope and match of its baseline entry, and typed prefixes follow the value they are typed into. The source screens
    and the pinned evidence are unchanged.
  - a **derived story and learner layer:** whole-word substitution of the sample values in instructions, examples,
    learning content and content choices, then the explicit rewrites. A changed option choice states that its list and
    dialogs are unchanged.
- **Validation:**
  - `prepare(dir, { check: true, overlay })` (build-guide.js) re-runs **every check of the reference** on the
    personalized screens: content choices on the result screens, examples, option lists (the evidence's labels read
    through the maps), native labels never mapped, private data (now including examples).
  - The trusted stamp includes the overlay key. A context-only change re-validates with evidence and signals reused.
  - Guide-level checks:
    - `check`: schema, ids, one identity per value, lengths, notes and leads;
    - `bindCheck`: every baseline value of a bound asset id has a context value;
    - `screenCheck`: no rebound value is left on the screens, and every displayed baseline or kept recorded business
      value is bound, kept, or in the `base` world;
    - `textCheck`: no rebound or foreign value is left in the learner text.

    Customer guides: errors. Generic guides: warnings for unbound values.
- **When a context is used:**
  - A customer guide requires one.
  - A generic guide from one coherent recording world needs none (decision 1, no AI work).
  - A generic guide from several recording worlds may keep one world as `base` and rebind the rest. The build warns
    when it has no context.
- **Inputs for the AI:** `_internal/context/context-pack.md` (written by `pack`, rewritten by `guide compose context`):
  the values each task actually shows (filtered on its cached learner screens), the content choices, examples, learning
  steps, kept recorded values, shared asset ids and existing contexts of the same owner. It contains no evidence and no
  screens (about 11 KB for three tasks).
- **Customer research:** `customers/<slug>/customer.json` (customer-context v1), shared with demos and reused across
  guides. The pack offers a refresh after about 90 days.
- **Outputs:** `guide.html`, plus `_internal/context/report.md` (scenario, assets per task, substitutions, rewrites,
  values kept, limits, checks) and a `context` summary in `build.json`.
- **Fast context tier and per-screen keys (C3 efficiency, 2026-12-09):** the composed build runs the context-level
  checks (schema, identities, business content, typed lengths, private-data resemblance, derived learner text, task
  leads) first and stops on their errors; `--check --fast` stops after them (under a second) for authoring iterations,
  and a full `--check` or build always continues with the complete screen validation. Learner screens are cached per
  screen (`finalScreenKey` in `factory/guides/guide.js`): the key holds the screen bytes, the derivation version, the text
  engine's source and only the map entries that can reach that screen (scoped to it, or unscoped and occurring in the
  decoded screen or in a map's replacement output; private maps in full). Occurrence is memoized per screen. The source
  stage keeps its whole-map key (pinned evidence). Measured: a one-value change 11 s instead of about 140 s; outputs
  byte-identical to the previous engine.
- **Business content quality (C3 refinement):** generated business values follow `factory/standards/shared/BUSINESS-CONTENT.md`
  (shared, product-neutral): written from the asset type, the field a value fills, the asset's `purpose` (required per
  asset) and the organization, never from the shape of the recorded or baseline value. `factory/content/business-content.js`
  classifies the field a value fills (from the content choices, or its shape) and lints it: category phrases ("Data
  quality rules for …"), restated names and policy descriptions without a requirement are errors; thin descriptions and
  generic comments warnings. Values kept from a `base` world are linted too. The pack labels every value with its field
  and a length budget (names close to baseline; descriptions about 180 characters). Presales Demos do not use it yet
  (W4 evaluation).
- **Scenario continuity (GLC closure, 2026-12-09):** tasks that naturally build on each other are joined into one
  scenario even when they were recorded separately, using the same value bindings (no new identity system):
  - **Entity plan:** optional `parent` and `relates` on context assets (existing asset ids, no loops), e.g. domain →
    subdomain → term, policy relates term. What each task creates and selects is derived from its content choices.
  - **Per-task scope:** `assets[].task_values: {"<reference>": {baseline: value}}` binds a value in that task only (it
    comes first in that task's map); one identity per value holds per task. Task-scoped values never enter the customer
    world (`worldValues` records global values only). `binds[].reference` now limits its bind rule to that task.
  - **Pack:** per task a "Continuity" line (creates, selects, current binding) and collision hints (the other names of
    each type on its screens); a "Scenario continuity" section (plan first, bind, safe-merge rules, stay independent when
    unsafe); with an existing context, the entity plan and only the new or changed tasks in full (`--all`: every task).
  - **Checks (context tier, also in `--check --fast`):** duplicate display (two baseline strings shown in one task under
    one name of one type: error, using the cached per-screen text); plan links (a task's chosen parent or related asset
    differs from the plan: error); text claims of a link no plan or earlier task backs (warning); a value that fills
    slots of different widths warns and suggests `task_values`.
  - **Validation key per task:** a task's derived key holds only the map entries that can occur in it, so a value added
    for another task does not re-validate it.
  - Safe to join: same asset type and hierarchy role, no duplicate name on that task's screens, no contradicting shown
    counts, children, dates, status or owner, the name fits the tightest slot; native, predefined and `SR_cus_` values
    stay as recorded. Otherwise the task stays independent and `limits` says so.
- **Extensibility:** stable asset ids and the shared customer profile are the basis for a future shared customer
  world (Demo-to-Guide, Presales Deep Dive). Nothing is shared with demos yet. Keying the customer world by asset and
  world identity (instead of source strings), cross-world isolation and relation data in recording worlds are Phase 2.

### 5.9c Guide lifecycle: shared intake, output refinement and management (GLC, accepted 2026-12-09 including its closure cycle)
- **Shared intake** (`factory/standards/shared/INTENT.md`, both deliverables): read what the request says, never redirect it to
  another deliverable silently, discover references by meaning over the ranked library, ask at most once for genuinely
  missing essentials, one editable plan approved once, separate deliverables proposed when capabilities do not form one
  journey. Guides ask only for tasks or an objective (customer vs generic is an editable assumption; business area
  optional; duration estimated). Demos keep their own discovery (CUSTOMER-DEMO.md 1). The business logic of both paths
  stays independent.
- **Discovery** (`library.js`, shared): ranked by the share of the request's word stems in title, id, goal, products,
  capabilities, summary and also-known-as (inflections and generic words aside), plus recorded tasks without a Guide
  Reference (`candidates`, from the Task Catalogs). The AI then selects by meaning.
- **Plan** (`guides/compose.js`): optional `business_area`, `assumptions`, `separate`; `audience`, `experience`,
  `duration` refused; candidates for missing tasks; a product-coherence note or warning (names compared without vendor
  and deployment words); the changes since the approved plan (added, removed, order, revision) when a guide is updated;
  incremental re-pinning (unchanged references keep their pins).
- **Output-owned artifacts and task edits** (`guides/outputs.js`): request, pins, composition, context and
  `_internal/tasks/<reference-id>/` (story.json and/or guide.json for this output only, tied to the pinned revision).
  The composed build validates each task with the existing prepare overlay: task edits, then the guide context derived on
  top (`context.derive(c, ref, edits)`); a task edit for another revision is refused until re-based. References and
  shared customer worlds never change.
- **Revisions and rollback:** every successful composed build records the artifacts that produced it in
  `_internal/history/rNNN/` (deduplicated). `guide output rollback --to rNNN` restores and rebuilds with full validation;
  a failed rebuild leaves everything unchanged.
- **Refinement of outputs:** `guide output refine` prepares work copies (composition, context, tasks in scope) and a
  targeted brief; `--apply --check` swaps the work files in, runs the full composed check and always restores them (an
  interrupted swap is restored by the next command); `--apply` promotes only after a validated build. Task selection and
  order are plan updates (approval), not refinements.
- **Management:** `guide outputs ["<words>"]` and `guide output show|history`: state (validated, changed since the
  last build, not built), revision, customer, context, references pinned vs current (changed, superseded), task edits,
  pending refinement.
- **Re-basing a task edit:** after a plan update accepts a new reference revision, `guide output refine --task <id>`
  carries the edit over; an edit whose only change is its new `base_revision` is applied (it was refused as "nothing to
  apply" before the GLC closure).
- **Archive and restore:** `guide output archive <dir>` moves the whole output to `archive/<date>/outputs/guides/<owner>/<guide>`
  (refused while a refinement is pending; a name clash gets a suffix, nothing is overwritten; `_internal/archived.json`
  records the origin). `guide output restore <archived dir>` moves it back when the original path is free. Discovery and
  `library uses` scan `outputs/`, so an archived output disappears from both; references and customer worlds are not
  touched. An archive folder packed by `tidy --compact` is expanded first (`tidy --expand`).
- **Recording intake (INTENT.md 1a):** a recording's purpose (guide or demo) is decided from the conversation, asked
  once when unclear together with a missing capture authorization; the product comes from the evidence (product hints).

---

## 6. Intelligence layers

| Layer | Produced by | Reused by |
|---|---|---|
| Screen evidence (what is visible, ids, transitions) | code, once per recording (fingerprinted) | reference authoring, refinement, customer packs |
| Reference knowledge (products, scenario, capabilities, value, screen purposes) | AI, at reference generation | library and selection, customer packs, refinement briefs |
| Supporting context (document text, notes) | code + AI | reference authoring and refinement |
| Product knowledge (local Knowledge Engine via MCP, web research, reasoning) | the independent KB project, web sources and the AI; retained per product for guides (`concepts.json`) and per demo in `product-docs.md` | reference authoring, refinement, customer demos, composition plans, presales questions |
| Customer research (facts and assumptions) | AI, per customer (refresh after about 90 days) | every demo for that customer |
| Customer story and content map | AI, per customer demo | that demo's builds, Studio and refinement |
| Standards (narration, personalization, authoring, refining) | documents in `factory/` | every AI step, for consistency |

---

## 7. Knowledge reuse, performance and caching

- **Analyse once.** Evidence is fingerprinted. Unchanged recordings are not re-analysed, and a story written for other
  evidence is refused.
  - The fingerprint is the same on macOS and Windows: `evidence_fingerprint` reads the gzip header's
    operating-system byte as 19 (macOS). That keeps every existing pin valid.
  - New evidence also stores `content_fingerprint`, measured on the decompressed screens, so it doesn't depend on how a
    screen was compressed (OS, zlib version, compression level).
  - Evidence is reused when either fingerprint matches. Any change to a screen's content changes both fingerprints.
  - **Guide References (F1)** are identified by content alone (`extract.js --content-id`): the same screens give the
    same pin whatever their storage form (recorded previews or packed skeletons) or compression.
- **Shared rendering with a cache.** Each captured screen is opened once for all measurements. Results are stored under
  a key made of the content, the measurement code and the browser, so they never go stale. `.cache/` holds derived
  data only and can always be cleared (`tidy --clear-cache`).
- **Shared assets in deliverables** (`platform/pack.js`).
  - **The problem:** each captured screen embeds its stylesheets, fonts, icons and images. Screens of one product
    repeat them, so `demo.html` and `studio.html` carried them once per screen. In Unity Retail, 224 MB of style
    blocks held only 5.7 MB of distinct content, and 155 MB of embedded assets only 2 MB.
  - **The fix:** each embedded asset (512 characters or more), also inside stylesheets, and then each repeated
    `<style>` block is stored once per file. The player and the Studio put them back when a screen loads.
  - **Fidelity is unchanged.** Every rebuilt screen is byte-identical to the captured one. The build verifies this
    for every screen, and the captures on disk are never changed.
  - **Still single files.** Deliverables stay standalone and fully offline, and no asset is left out because of its
    size.
  - **Cache.** Packed screens are cached by content in `.cache/pack/`, so a rebuild with unchanged screens takes
    under a second.
  - **Results (2026-12-07):**

    | | Before | After |
    |---|---|---|
    | Unity Retail `demo.html` | 183.4 MB | 26.5 MB |
    | Unity Retail captured with every asset (Capture Assistant, incl. a 9.6 MB stylesheet image) | would be over 190 MB | 36.1 MB |
    | All 13 demos, `demo.html` | 461 MB | 94 MB |
    | All 13 demos, `studio.html` | 581 MB | 119 MB |
    | Rebuild of all demos | | 21 s first time, about 7 s when unchanged |
    | Unity build | 0.6 s, 2.0 GB memory | 3–8 s first time (0.4 s unchanged), at most 1.3 GB |
    | Unity playback, first screen | 0.8 s | 0.26 s |
    | Unity screen change (median / worst) | 216 ms / 10 s (a preload race, now fixed) | 91 ms / 0.15 s |
- **Fast checks.** `customer build --check` validates a story and content map in about 0.3 s without rendering.
- **Compact AI inputs.**
  - Refinement briefs copy the full screen evidence only when highlights may change; otherwise they point to it.
  - Customer packs drop labels already listed through their parts.
  - The AI can still read the full evidence whenever it needs to.
- **Measured** (composed Al Rajhi demo, 52 screens, 78 steps):

  | Run | Before M08 | Now |
  |---|---|---|
  | Customer build | 221 s | 61 s first time, about 9 s when unchanged or story-only |
  | Customer pack | 67 s | 31 s first time, about 2 s again |
  | Refinement brief (24 steps) | 217 KB | 58 KB |

---
- **Run telemetry (W1, `factory/platform/metrics.js`).** Every `factory.js` command appends one line to `.metrics/runs.jsonl`
  (local workspace data, not versioned, not removed by `tidy --clear-cache`): command, target, duration, exit code, and the
  phases and counters of the scripts it ran (guide build: source screens, evidence, learner screens, reference
  generator, signals, validate, assemble; composed build: reference validation, assemble; compose pack: reference
  verification; render cache: cached and rendered; check: steps, settle timeouts, issues, reused; memo: hits and misses per
  kind). **Subagent usage is recorded automatically** (W1 E4): the project hook in `.claude/settings.json` runs
  `node factory/platform/metrics.js hook` when a subagent stops (Claude Code `SubagentStop`); it reads that subagent's own
  transcript and records its model, type, description, requests, tool uses, duration, all tokens processed (input, cache
  writes and reads, output, summed over its requests) and the size of its last request. A subagent that stops again
  (resumed) is recorded again cumulatively; the summary counts its last line. `factory.js metrics note --agent <label>
  --tokens N --seconds S` remains for sessions without the hook. `factory.js metrics [--since YYYY-MM-DD] [--last N]`
  summarizes time per command, failures, the same check repeated on one target (including the subagents' own
  iterations), cache reuse, the slowest phases and AI usage. Main-session tokens are not available to the Factory (the
  session's own `/usage` and `/context` views show them). ccusage (a third-party CLI over the same local transcripts) was
  evaluated and is not used: it adds a dependency, fetches prices and sends telemetry unless configured otherwise, and
  its per-subagent attribution is not documented; the hook gives the per-task view the Factory needs.
- **Incremental validation (W1 E3, `factory/platform/memo.js`).** Results are stored content-addressed in `.cache/memo/<kind>/`
  (derived data; `tidy --clear-cache` removes them, the next run recomputes). Every key includes the **engine
  fingerprint**, a hash of all Factory code and JSON (`factory/**/*.js|json`), so any code change invalidates every result;
  inputs are identified by their bytes, never by dates alone. What is reused:
  - **Trusted validation stamp** (guide build): when the guide's own files, its evidence, the recording's screens and
    catalog and the engine are unchanged since validation passed, `--check`, `build`, a refinement apply and a composed
    build reuse that validation (the output says "Validation reused"). Only passes are stamped; any edit validates again.
  - **Evidence and signals** (guide build): the evidence extraction and the evidence signals are reused when the
    recording's screens are unchanged (the pinned evidence fingerprint must still match), so a content edit validates in
    seconds instead of re-extracting.
  - **Screen identity** (render cache): a learner screen's rendered results are found by the hash of its file, without
    decompressing and hashing the page again; its visible strings are memoized the same way.
  - **Browser check stamp**: `factory.js check` reuses a passing result when the built files (demo.html and studio.html,
    or guide.html; they are self-contained), the window size, the focus setting, the browser and the engine are unchanged;
    it starts no browser when every target is reused. `--force` walks every target again. Failures are never stored.
  - Tests: `npm test` (built-in `node:test`, under 1 s) proves the invalidation rules: a changed input or a changed Factory
    file gives a new key.

### 7a. Factory Foundation (F1): storage, reference independence, business worlds, cache, archives
- **Packed screen store (`factory/platform/store.js`).** The storage form of captured screens, reusing the deliverable
  packer (`platform/pack.js`): each screen is a small skeleton plus content-addressed parts (stylesheets, fonts, embedded
  images), lossless (every screen expands byte-identically; verified on save). The 433 recorded screens of the eight
  recordings: 4.66 GB as previews, 105 MB as stores. `readCapture`, `pack()` and the evidence extractor expand
  skeletons transparently, so every consumer sees the recorded HTML. Skeleton preview files resolve their parts through
  `_internal/parts.json`.
- **Reference independence.** A Guide Reference holds its recorded source: `_internal/recording.json` (the recording's
  flow and capture manifest sliced to its steps, and a snapshot of its catalog task) and `_internal/screens/` (packed
  store). Builds, checks, composition and the library read only these; the recording is read to create them (`guide new`)
  or with `--update-source`. The catalog pin is checked while the recording's catalog is available.
- **Personalization on skeletons.** Guide screens are personalized and cached as skeletons (KB instead of MB per screen;
  personalization never reads stylesheets or embedded images). Equivalence with personalizing the full HTML was
  verified on all 158 screens of the 7 references (identical output and replacement counts). Each screen compiles only
  the map entries that can occur on it (the same occurrence test as its cache key).
- **Business worlds (single sources of truth, `factory/content/world.js`).**
  - `references/worlds/<recording>/world.json`: every business value of a recording, mapped to one general world or
    kept with a class; asset identities, concept types and fields; tell-tale `terms`. Applied by every build of the
    recording's references (world ⊕ the reference's own task values; no copies). `world.js --recording <id>` prints the
    recording folder and the template world of the same tenant, then lists the business strings not yet covered: values
    the recording shows typed into a field are listed with that field and their steps even where they also appear as
    breadcrumbs or headings (marked `ENTERED`; a value shown before it was typed or found again as a result is marked
    `LIKELY DEPENDENCY`), while the concepts' native labels, technical identifiers and selected options stay out.
    `--check` validates schema, identities, technical-name form, consistency with the other worlds of the product,
    coverage, and that no typed business value (name, description, alias, examples) or kept business value names the
    world's own or another same-product world's organization (phrase and compact forms).
  - `customers/<slug>/world.json`: a customer's translations of general-world values, offered as "known" to the next
    guide's context and extended (never changed) by every validated customer guide; differences are reported.
- **Product concepts (`factory/knowledge/concepts.js`).** `references/knowledge/<product>/concepts.json`: product
  understanding retained from the Knowledge Base, cited and stamped with the index generation it was checked against;
  used by world preparation, reference briefs, validation (native labels) and composition. The Knowledge Engine stays
  independent (only its installed manifest is read).
- **Shared cache manager (`factory/platform/cache.js`).** `.cache/` holds derived data only (guide-screens, pack, render, memo);
  the Factory works after deleting it. `factory.js cache` reports each type; budgets (MB, defaults guide-screens 1000,
  pack 600, render 250, memo 150: about 10–20× the F1 measurement of 53/48/11/6 MB) can be raised in `.cache-settings.json`; after every command the least recently used
  files of a type over budget are removed, never files used since the oldest running Factory command started.
  `factory.js cache --evict | --clear [type…]`.
- **Recording archive (`factory/platform/archive.js`).** `factory.js recording archive <id> [--demo]` packs a processed
  recording into `archive/recordings/<kind>/<id>/` (screen stores, gzip, a sha256 manifest), verifies every file by
  reconstruction, and only then removes the heavy active files (metadata and catalog stay). `recording restore` writes
  them back (verified); `recording verify` checks an archive; `recording list` shows the states. Task Discovery
  evidence (`guide discover`, `tasks.js --steps`) of an archived recording reads its screens from the archive's screen
  store, read-only, without restoring them. Set-aside folders in
  `archive/<date>/` are packed the same way with `tidy --compact` (`tidy --expand <folder>.packed` restores one).
- **Personalization rules (F1, `content/text.js`).** Whole-word matching puts a boundary only where a value starts or
  ends with a letter or digit (a value ending in punctuation matches in run-together text). An exact value also follows
  when the product shows it truncated (its first 24+ characters, optionally with an ellipsis; the displayed length is
  kept) and behind the product's action labels ("Close <asset>", "Remove <asset>"). A technical name (UPPER_SNAKE or an
  all-caps identifier) follows as a token of a technical string such as a catalog path, after whole values and words.
  Checks use the same rules (`T.bounded`, `T.truncOf`). Engine tests use fixed fixtures (`factory/test/fixtures/`),
  never regenerable test assets.
- **Rendering.** The shared renderer loads pages in a small parallel pool (`FACTORY_RENDER_JOBS`, default half the CPUs,
  at most 6); a composed build validates tasks without a trusted stamp in parallel child processes first
  (`FACTORY_TASK_JOBS`, default 4) and then reuses their stamps.

## 8. Validation (what is checked, and what isn't)

| When | Check | What it catches |
|---|---|---|
| Import | import report | missing or unresolved assets, live URLs blanked |
| Reference generation | `generate.js` rejections and warnings | dropped, reordered or invented screens; targets not on screen; click targets without evidence; narration guideline warnings |
| Customer pack | reference selection (`request.json` `selection`) | generation without your approval; references or edits revisions other than the approved ones |
| Customer authoring | `customer build --check` (under 1 s) | story, navigation, composition and content-map rules; orphan and repetition warnings |
| Customer build | `report.md` | names not found, reference names that remain, industry terms kept, images, entered values, product controls touched |
| Refinement apply | scope enforcement | changes outside the requested steps |
| Knowledge update | `factory.js knowledge` (`rag verify` / `apply-update`) | checksums, schema and model compatibility, database integrity; a rejected package changes nothing |
| Guide build | `guide build <id> --check` (no browser when the render cache is current; incremental, section 7) | coverage, targets, groups, content choices, learner text, examples, titles; data-level semantic rules: one highlighted control per instruction, examples without bold, no raw `**` in the instruction or learning content |
| Any built demo or guide | `factory.js check <name|path> …` (read-only; several targets in parallel) | **demos:** screens that don't load, script errors, network requests, tooltips outside the window, highlights covered by sticky bars or clipped; after automatic scrolling: targets still out of view (direction pill), click targets not in view, a pill shown although the target is visible (visibility-model error). **Guides (single and composed):** one walk over every learner step with the runtime checks (no entrance animation replaying, no scroll reset between screens of a page, nothing over the product on completion), the Guide Template's step checks (panel and semantic rendering: examples in the card and the floating bar, at most one highlight, no raw bold) and its interaction journey (keys, drawer, appearance and persistence, URL options, task and completion pages, narrow widths). **Both:** every wait uses the deliverable's settle signal, and a step that does not settle in time is a failure. A passing result is reused while the built page, the browser and the Factory code are unchanged (`--force` re-runs) |
| Always | **your visual review** | story quality, visual quality, acceptance. Automated checks never replace it |

**Principle "fix once, detect next time":** when a reusable technical issue is fixed, the existing checks are extended
to detect it in future demos where practical (PRINCIPLES.md 7).

### 8a. Validation tiers (W1, by the scope of a change)
Validate what a change can affect; never weaken a check to save time (PRINCIPLES.md 8).

| Change | Run during development | Not needed |
|---|---|---|
| Guide or composition content (story, guide.json, learner text, composition text, content map, guide context) | `guide build <id> --check` / `guide refine <id> --apply --check` / `guide compose build <dir> --check` (guide context iterations: `--check --fast` first) (no browser; includes the data-level semantic checks) | the browser suite: the runtime, template and screens did not change |
| Guide runtime, player, Guide Template (Coach) or check code | `check <guide> <guide> …` on representative guides (one single, one composed), in parallel | regenerating any content |
| Validator code (`guides/guide.js`, `common.js`, `writing.js`, generator rules) | `guide build <id> --check` on every Guide Reference (a new rule starts as a warning; an error only after this sweep) | the browser suite unless rendering changed |
| Demo player or demo build | rebuild one representative demo into a temporary folder + `check` | rebuilding every demo |
| Factory engine code (`memo.js`, caching, stamps) | `npm test` | the browser suite |
| Milestone acceptance | `check` on the representative guides and demos (a rebuild of one Presales demo first), `metrics` for the timing, then **your visual review** | — |

**How the browser check waits (settle signals).** The player exposes `DemoPlayer.busy` (a screen loading or fading, targets
scrolling into view, the view zooming, the late re-placement of the overlay) and the guide runtime
`GuideRuntime.active.settled` (the step rendered, the cursor at rest, the player idle). `check` waits for the signal plus
no running animation in the page (the runtime's cursor layer and the decorative selectors a template declares in its
`check.js` excepted), with an 8 s limit; a timeout is reported as an issue, never passed. Deliverables built before the
signals existed are checked with the earlier fixed waits (the output says so; a rebuild makes the check faster).

**Template checks.** A Guide Template may ship `factory/runtime/themes/<template>/check.js` with `step()` (in-page checks on each
settled learner step), `journey(t)` (its interaction scenario) and `decor` (selectors not waited for). It is a test file
only; the build never embeds it. The Coach has one.

### 8b. AI efficiency (W1 E4: smaller briefs, the same standards)
The content standards and the Knowledge Engine strategy are unchanged; the AI reads less to apply them.
- **One reusable authoring agent:** `.claude/agents/factory-author.md` (Opus; inherits the project's tools, including the
  Knowledge Engine and web research). The skills start every authoring subagent as `factory-author` with a short task
  message naming the standard, the brief, the files to write and the check to iterate; the agent's own instructions hold
  the common method (read selectively, iterate the `--check`, no browser checks, report reusable causes). It contains no
  Demo- or Guide-specific intelligence: that stays in the standards.
- **Selective evidence:** `factory.js evidence <guide id|reference|path> [--visits a-b] [--find "words"]`
  (`factory/evidence/excerpt.js`) prints only the recorded sequence, transitions and screen items of the given visits, or the
  lines that contain the words; without options, the outline (sequence and transitions). Same format for Demo and Guide
  References. Example (cdgc-create-policy, 210 KB evidence): visits 25–28 → 29 KB; `--find "add relationships"` → 7 KB.
- **Targeted refinement brief:** `guide refine <id> --request "…" --steps first..last | a,b` writes a `request.md` with
  the index of all steps and, for the named steps, their current story and guide entries, current warnings and the
  evidence command for their visits (example: 5 steps → 7 KB, instead of reading story.json, guide.json and the
  evidence, ≈ 250 KB). GUIDING.md "Refinement" says which sections a local edit needs.
- **Fast iterations:** an unchanged-screens `--check` takes seconds (section 7), so an author's iteration loop costs
  little wall-clock time.
- **Measuring:** token savings are measured on the next real authoring task with the automatic hook data (no content is
  regenerated for benchmarking).
- **Measured in the GLC test (2026-12-09, hook data):** 94–96 % of a subagent's tokens are cache re-reads of its growing
  context (new input ≈ 0; output 18–35k; 25–35 requests; each agent starts at about 43k context). The wall clock is
  dominated by Opus output (a few long writes of 4–12k tokens) and by the cold full check at the end; knowledge retrieval
  took seconds and no browser was used. Cost drivers are therefore requests × context size and output length, not the
  MCP or the validators. Changes from it: authors get paths and the template world instead of searching
  (`world.js --recording` prints them), read each file once and only the sections of new or changed tasks
  (changed-tasks-only context pack), research a customer only for missing facts, and do not edit unnamed shared files;
  `library meta` prints the field skeleton; the engine fingerprint excludes `factory/test/`, so test edits no longer
  invalidate stamps (a build after an identical passing check now reuses it: r003 of the Ministry of Sport guide built
  in 7 s); a task's validation key holds only the bindings that can occur in it.

---

## 9. Project structure

Lifecycle folders, each split into `demos/` and `guides/` (demo and guide recordings differ in purpose and content and
are never shared). The layout is defined once in `factory/platform/paths.js`.
```
inbox/demos/                       waiting demo recordings and exported Studio files (files directly in inbox/ are not processed)
inbox/guides/                      waiting guide recordings
recordings/demos/<id>/             imported demo recording: original/ (the HAR as .har.gz, or the ZIP), playback demo.html + studio.html, _internal/
recordings/guides/<id>/            imported guide recording, same shape (its task catalog: _internal/catalog/, discovery material)
references/demos/<id>/             Reference Demo (the customer library): demo.html, studio.html, edits/, _internal/intelligence/
references/guides/<id>/            Guide Reference: guide.html (playable), _internal/ (source.json pins the recording range and
                                   evidence; story, guide, knowledge, maps, cached evidence, generated flow); no screen copies
outputs/demos/<customer>/<demo>/   customer demo: demo.html, studio.html, edits/, _internal/customer/ (request, pin, pack,
                                   customer-story, content-map, report)
outputs/guides/                    customer-personalized guides (not available yet)
customers/<slug>/                  public research per customer (customer.json), shared by demos and guides
knowledge-updates/           incoming Knowledge Engine packages (runtime bundle, index updates); archived once installed
tools/informatica-kb/        the installed Knowledge Engine (independent project: engine, model, index); never edited by hand
archive/<date>/              anything set aside; never deleted automatically
factory/                     the engine (section 4) and the AI standards
docs/                        this guide, the User Guide, CURRENT-STATE and the design documents
.claude/skills/              the four natural-language workflows
.mcp.json                    registers the optional informatica-docs MCP server
.cache/                      derived render results and guide screens (safe to delete)
package.json                 the only Node dependency: Playwright, pinned (npm ci); node_modules/ is local
.gitignore, .gitattributes   Git holds the Factory only; workspace data stays out; files stay byte-exact (no CRLF)
```
`factory/platform/os.js` holds the few macOS and Windows differences (system tar, Chromium location, browser quit hint);
everything else is plain Node.js. Moving to another computer: docs/history/MIGRATION-windows-2026-12-08.md.
`_internal/` folders hold technical content. You don't need to open them, except for a customer demo's `report.md`.

---

## 10. Design principles (summary of [PRINCIPLES.md](PRINCIPLES.md))
1. **Original UI fidelity.** Captured DOM, never redrawn screens or screenshots.
2. **Capture once, reuse many times.** References and customer demos are independent.
3. **The user owns the story.** Every automatic choice can be inspected and overridden.
4. **Local-first and offline.** No live service calls; private data stays private.
5. **Deterministic code for bulk, AI for meaning.** The simplest working implementation.
6. **Test incrementally.** Visual acceptance by the user is the final gate.
7. **Fix once, detect next time.**

---

## 11. Current limitations (implemented system)
- **Incremental validation (W1):** trusted validation stamps cover the guide path (single, refinement, composed); Demo
  Reference generation is not stamped (customer builds keep their own M08 caching). Any Factory code change invalidates
  every stored result (safe, but the next run is cold). `.cache/memo` keeps old entries until `tidy --clear-cache`.
  AI usage is recorded per subagent; main-session tokens are not.
- **Knowledge Engine:**
  - Coverage is limited to the installed guides. Some topics are thin or absent, e.g. no dedicated Cloud Data Quality
    or business glossary guide. The AI then uses web sources and the screens.
  - The index is English only. Page numbers are physical PDF pages.
  - Index updates are about 33 MB each, and archived packages accumulate in `archive/`.
  - Each Claude Code session starts its own server process.
  - The engine is tested on macOS arm64 only; Windows is prepared but not yet accepted. A fully air-gapped first
    install would need a pre-filled uv cache.
  - The index-update path is implemented, but no update package has been applied yet.
  - Existing references and demos were not enriched with it. That happens only when you ask for a specific one.
- **Recording sources:** only Navattic HAR recordings. English only (Arabic and RTL are out of scope).
- **Capture Assistant:**
  - Playwright's Chromium on macOS (accepted) or Windows (prepared, not yet tested). It captures one flow per run
    (the URL's `flow_id`).
  - It depends on Navattic's current editor responses and CDN layout, so a Navattic change can stop it. It then says
    so, and manual HAR export still works.
  - It needs your own login, again when the session expires.
- **Missing assets:** assets the browser cached during recording can be missing (blank icons). They need a cache-disabled
  supplementary HAR. Two early recordings (ref-poc, ref-advanced) were not re-imported with the later asset fixes.
- **Studio:**
  - It does not edit captured product text, values or images; personalization does that through the content map.
  - Direct file saving works in Chrome and Edge. Safari and Firefox use Export.
  - Edits kept only in a browser are invisible to the Factory.
- **AI steps run in the Claude Code conversation:** guided by skills, but not one-click.
- **Personalization limits:**
  - Charts and pictures that are images keep their captured content, unless a data image is switched to the product's
    empty state.
  - Product UI, field labels and the configured model stay as recorded, by design.
  - Industry-specific leftovers are reported, not forced.
- **Composition:** one sequential segment per reference (no interleaving). It needs your approval every time.
- **Reference approval:** the code verifies the recorded `selection` (references, order, edits revisions), not the
  conversation itself; the AI must record it only after your answer. Demos made before the rule have no selection:
  they build, but packing them again needs an approval. `executive-trusted-financing-data` needs a re-pack (its
  reference's captures changed after pinning) before `customer build` runs again.
- **Original recordings:** ZIP recordings stay as captured (already compressed). Other tools need a decompressed copy
  of a `.har.gz` (`gunzip -k`). Compression keeps one archive copy; backups remain your choice.
- **Duplicate recordings:** the Factory does not detect them. Re-importing under a new id creates a second reference.
- **Player fixes:** demos built before a player fix adopt it only when they are rebuilt.
- **Legacy paths inside built files (G1.5):** deliverables built before the layout change keep informational old
  folder names inside their HTML (a customer demo's embedded reference path; the Studio's "save into …/edits/" hint)
  until their next rebuild. Nothing reads them: pins, edits and Studio browser storage use the stored files, ids and
  fingerprints. When the Studio asks for the edits folder, choose the demo's folder at its new place.
- **Automatic scrolling:**
  - When the explained element and a click target are too far apart to fit in one panel, the explained element wins
    and the click target stays out of view. The check reports it, and the Studio can adjust the targets.
  - Containers with `overflow: hidden`, virtualised lists (rows created only when scrolled) and content inside
    nested iframes are not scrolled.
  - Evidence treats a control as reachable by geometry. A control that a fixed bar would still cover at the end of
    the page counts as reachable, and the check reports it when a step uses it.
- **Checks:** automated checks are technical. Story and visual quality need your review. Chromium auto-detection covers
  Playwright's macOS and Windows installs; elsewhere set `CHROME`. `factory.js check` takes demo names, Guide Reference
  ids and folders (composed guides). It walks animated playback, so a large guide takes one to three minutes; run several
  targets together (`--jobs`). Main-session AI tokens are not recorded by the telemetry.
- **Platforms:** macOS is the accepted platform. Native Windows support is implemented (`factory/platform/os.js`,
  docs/history/MIGRATION-windows-2026-12-08.md) and is accepted only after the migration acceptance tests and your visual review on Windows.
  On Windows, DOC, RTF, RTFD and webarchive supporting documents are not read (save them as DOCX or PDF).

---

## 12. Deferred (not implemented; each needs approval)
- **Next milestone:** M07.2 (real-world workflow testing).
- **M08 backlog:**
  - parallel rendering;
  - a two-stage composition pack;
  - reusing a customer's personalized world across demos;
  - personalization caching;
  - branding and advanced guide features.
- **Studio backlog** ([DEMO-STUDIO.md](DEMO-STUDIO.md)):
  - editing captured content;
  - pacing and autoplay, intro screen;
  - advanced step and flow settings;
  - multi-select;
  - copying steps between demos.
- **Composition:** interleaved segments across references.
- **Interactive guides** (task discovery, composition C1–C3, reference independence F1 and the guide lifecycle GLC
  are implemented: 5.9–5.9c, 7a):
  - Known limitations accepted with G2: option choices cannot be verified offline against fields the product would
    show; long grouped action lists scroll in the action area.
  - Anchor Intelligence and Comfortable Scroll Positioning are used by guides only. Evaluating them for demos belongs to
    the Presales Demo reassessment (ROADMAP.md Phase 3);
  - Studio guide mode (G4): deferred indefinitely (D-S1); guide outputs are refined in natural language (5.9c);
  - removal of a guide output or reference as a command (today: by hand, with `library uses` / `guide outputs` first);
  - one customer context shared by guides and demos (Demo-to-Guide); guide contexts are designed for it (5.9b);
  - distributable Reference Bundles (packaging and distribution are outside the active roadmap).
  - Future considerations only (no folders, no code): combined demos with guides, learning paths.
  - Guide enhancement backlog (Presales Deep Dive, Learning Paths, Knowledge Assessment): [ROADMAP.md](ROADMAP.md).
- **Planned recording:** a real Product 360 banking recording.

---

*Maintenance: update this guide whenever a capability, the architecture, a workflow or a command changes (CLAUDE.md).*
