# Architecture — approved direction; implementation proposed

Type: record

This file records the original architectural direction and the decisions that stayed open. What is implemented today (layers, workspace, ids, contracts) is in [SOLUTION-GUIDE.md](../architecture/SOLUTION-GUIDE.md) section 3 (record, kept verbatim; superseded by that guide).

```
Authorized sources -> source adapter -> normalized capture library + flow hints
                                     -> asset resolver + import report
                                     -> reference intelligence -> approved reference
                                     -> customer intelligence -> independent customer demo
             normalized demo document -> universal player/editor -> standalone HTML
```

**Approved:** new clean project, capture-based state rendering, source-independent domain format, separate capture/flow/presentation, two demo types and one player/editor, offline local output. **Proposed:** language/framework, module/file shapes, compression, storage and cache strategy; Claude should validate and choose the smallest maintainable solution. A small deterministic CLI plus browser runtime is sufficient; do not introduce a server or database without a demonstrated need. The renderer and asset resolution are independent from the editor/shell. No rrweb continuous replay; no old engine migration. The POC runtime is useful technical evidence but not production source to copy wholesale.

## Canonical logical model (not a mandated JSON schema)
| Entity | Fields / invariants |
|---|---|
| Source | adapter/version, source fingerprint, ordered import manifest, original artifact provenance; no cookies/token retention |
| Asset | stable hash, media type, original and normalized reference, bytes, provenance, product/version compatibility, validation status |
| Capture | stable local id, source key/version, original title/url (metadata only), viewport/DPR, normalized DOM/HTML and state, node identity map, asset refs, optional thumbnail |
| Reference | id/version, immutable source snapshot(s), ordered flow, approved edits, knowledge, coverage ledger and settings |
| Flow | id, title, ordered step IDs, optional chapters, entry/end semantics, presentation settings |
| Step | stable id, capture id, title/body, type, optional explanation anchor, ordered elements, transition/pacing, scroll/backdrop settings, content overrides and completion flag |
| Element | id, type, target (capture-scoped ID/selector and bounding-box fallback), appearance, dim/focus, action(s), optional tooltip text |
| Action | explicit local intent (next, previous, go-to-step, start-flow if supported, finish); target by stable ID, not positional index; reject unsupported/external navigation |
| Customer demo | independent frozen reference revision/capture dependency closure, customer context snapshot, local content and flow edits, own settings, provenance |
| Knowledge | grounded semantic content inventory, hierarchy/relationships, story beats, audience considerations, target refs, confidence, schema version and source fingerprint |
| Edit package | demo identity and revision, schema version, edits or portable document, validation outcome, unique export id |

One capture can back many steps. Capture IDs and element IDs must be scoped; same URL is not identical state. A customer demo may store a pinned immutable snapshot or content-addressed references with retention, rather than duplicate all source bytes; choose simple approach and prove reproducibility after reference edits. Approved source content is not silently mutated. Renderer generates offline HTML with embedded assets and document; exported file contains editable data, not just current transient UI. Validate against schema at import and export. Avoid raw capture content inserted into executable HTML without escaping; sanitize scripts, inline event handlers, URLs, forms, meta redirects, nested frames and unsafe CSS/network references. Use browser isolation and restrictive CSP compatible with the local file. Do not promise arbitrary simulation.

## Playback design
Use a prepared state cache, one visible frame and bounded hidden preloading (double buffering is the accepted POC approach). A same-capture step updates only overlays/patches as appropriate; revert prior scoped edits and avoid stale scroll. On new capture, wait for font/image/layout readiness or bounded timeout; atomically swap with no visible blank or forced fade; stale async navigation cannot win. Preserve original viewport and use a documented default fit strategy matching accepted full-page feel. Back/jump are manual by default; cancel pending auto timers. Editor shares renderer but disables accidental auto progress. Verify safe interaction in iframe including shadow roots and coordinate mapping with scale/zoom/scroll. Keep reusable renderer independent of final design.

## Open architectural decisions
Final technology, canonical schema, exact scaling policy for mixed aspect ratios, source authorization/format stability, capture-only sequencing, multiple-flow semantics, asset matching confidence, full editor persistence/versioning and delivery file size/performance (English only; Arabic/RTL out of scope). Do not resolve all by adding abstractions prematurely; report tradeoffs, propose and gain approval.
