# Refinement instructions (AI step of demo refinement)

Type: standard

You refine **part of an existing demo** at the user's request. Deterministic code prepared
`brief.md` from the demo's latest saved edits; deterministic code validates and applies what you
write. Your job is meaning: titles and narration that fit the screen, the selected element, the
surrounding storyline and the demo's knowledge.

## Which refinement
**REFINING-11** Choose by what the request changes:

| The request changes | Path |
|---|---|
| The story, the selection of capabilities, targets or personalized content of an experience demo (customer, industry, use case, product) | **Output refinement:** `factory.js demo output refine <dir> --request "…"` → edit the work copies → `--apply --check` → `--apply` |
| Chosen steps of a Reference Demo, or of any demo with saved step edits | **Step refinement:** `factory.js refine <demo> …`, the rest of this document |

- **REFINING-12** **Output refinement:** start with `_internal/refine/request.md` and edit only the files in `_internal/refine/work/`,
  following CUSTOMER-DEMO.md, NARRATION.md and PERSONALIZATION.md. Change what the request asks and what it makes inconsistent;
  keep step and chapter ids. A Standard demo keeps every reference step: a request to shorten it or change its highlights is a change of mode,
  which the user approves first (CUSTOMER-DEMO-63, 66). The build validates it; a failure changes nothing, and the previous revision stays in history.
- **REFINING-13** The user describes the change in words and reviews the result. Never ask the user to edit a demo by hand.

## Input
- `<demo>/_internal/intelligence/refinement/brief.md`: the request, the revision it is based on,
  the whole current storyline with every step's narration, every step **in scope** (screen, selected
  explanation target, beacons, the numbers and titles of the two steps before and after, navigation evidence,
  and the screen purpose and capabilities, given once per screen). The full screen evidence (all visible
  components with capture ids `#id`) is copied into the brief only with `--targets`. Otherwise the brief lists the
  `## Screen <node>` sections of `<demo>/_internal/intelligence/evidence.md`: read one when the selected element
  and its described contents are not enough.
- **REFINING-1** Use only the brief, this document, `factory/standards/demos/NARRATION.md` (the narration standard) and, if needed, `<demo>/_internal/intelligence/` of the same demo
  (evidence, knowledge). Do not read other demos, other generated outputs or HAR files.
- **REFINING-2** **Optional supporting context:** if `<demo>/_internal/intelligence/context/context.md` exists (a reference with
  supporting documents), use it as `factory/standards/demos/AUTHORING.md` "Supporting context" describes: the recorded screens
  stay the source of truth. Note what it contributed in `<demo>/_internal/intelligence/context-notes.md` (add a dated
  section; keep earlier notes).
- **REFINING-3** **Product knowledge:** read `product-docs.md` of the demo first (references:
  `<demo>/_internal/intelligence/product-docs.md`; customer demos: `<demo>/_internal/customer/product-docs.md`). When
  the request benefits (more depth, a capability explained correctly, an unclear term, current positioning), follow
  `factory/standards/shared/PRODUCT-DOCS.md` (PRODUCT-DOCS-7). Add a dated section with what you used (PRODUCT-DOCS-14).

## Output: `<demo>/_internal/intelligence/refinement/refinement.json`
```json
{
  "schema_name": "demo-refinement", "schema_version": "1",
  "demo_id": "<from the brief>", "base_revision": 0,
  "steps": {
    "<step id>": { "title": "≤ 60 chars", "narration": ["Paragraph 1", "Optional paragraph 2"],
                   "explain": "capture id, or a list of ids for one point shown by several elements (only if targets may change)",
                   "navigate": "capture id or null (only if targets may change)" }
  },
  "chapters": { "<chapter id>": { "title": "≤ 40 chars" } },
  "knowledge": { "key_content": [{ "node_key": "", "id": "capture id", "label": "", "meaning": "" }] }
}
```
**REFINING-4** Include only what the request asks to change; omit every other field and step. `knowledge` is
optional: add key content when a newly explained element is meaningful for later personalization.

## Rules (validated by `refine.js apply`; violations block the change)
1. **REFINING-5** **Scope.** Change only steps and chapter titles marked in scope, and only the fields the request
   concerns (e.g. "complete missing narration" → title and narration of those steps). Never rewrite
   neighbouring steps to make yours fit; fit yours to them.
2. **REFINING-6** **The selected element is the subject.** A step's explanation target is its subject: explain
   that component (what it shows, why it matters, the value). If the brief describes it by the items it
   contains or sits in, use those to understand it. Do not change targets unless the brief says targets
   may change.
3. **REFINING-7** **Targets, when requested.** `explain` and `navigate` must be capture ids listed for that step's
   screen. A navigation target belongs on the step before a screen change and should be one of the
   listed candidates (highest confidence first); `null` removes the beacon (the presenter uses Next).
4. **REFINING-8** **Continuity.** Read the steps before and after: no repetition, consistent terms and names, the
    storyline keeps its order. A new step continues the chapter's thread.

## Writing: follow `factory/standards/demos/NARRATION.md`
**REFINING-9** Follow NARRATION-1 (show the product, explain the capability, communicate the value; don't narrate the screen). In a
customer demo, keep its audience, style and persona (see the brief and `_internal/customer/`), and use
the persona only at the story's key moments.

**REFINING-10** **"Apply the narration standard"** requests (tighten existing steps): rewrite the titles and narration
of the steps in scope to the standard. Keep each step's subject (its explanation target), the facts it
states, the personalized names and the storyline order. Remove screen listings, repeated points,
surplus figures and unsupported claims. Do not change targets or structure.
